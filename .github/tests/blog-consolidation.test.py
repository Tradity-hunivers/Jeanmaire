"""Validate the blog consolidation without network access or production writes."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
import json
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
DOMAIN = 'https://toiture-jeanmaire.fr'
MAPPING = {
    'jeanmaire-couvreur': '/a-propos',
    'jeanmaire-couverture': '/',
    'jeanmaire-couverture-et-fils': '/a-propos',
    'jeanmaire-couvreur-bois-le-roi': '/',
    'entreprise-jeanmaire-couvreur-bois-le-roi': '/a-propos',
    'couvreur-seine-et-marne': '/couverture',
    'entreprise-couverture-bois-le-roi': '/couverture',
    'zinguerie-77-seine-et-marne': '/zinguerie',
}
redirects = {}
for line in (ROOT / '_redirects').read_text().splitlines():
    if not line.strip() or line.lstrip().startswith('#'):
        continue
    source, target, status = line.split()
    assert source not in redirects, f'Duplicate redirect: {source}'
    redirects[source] = (target, status)

removed_paths = set()
for slug, target in MAPPING.items():
    destination_file = 'index.html' if target == '/' else target.lstrip('/') + '.html'
    assert (ROOT / destination_file).is_file(), f'Missing destination {target}'
    assert target not in redirects, f'Redirect chain to {target}'
    for suffix in ('', '.html', '/'):
        source = '/content/blog/' + slug + suffix
        removed_paths.add(source)
        assert redirects.get(source) == (target, '301'), f'Wrong redirect: {source}'
for source in ('/blog', '/blog/', '/blog.html'):
    assert redirects.get(source) == ('/content/blog/', '301'), f'Blog alias: {source}'
for source in redirects:
    visited = set()
    current = source
    while current in redirects:
        assert current not in visited, f'Redirect cycle: {source}'
        visited.add(current)
        current = redirects[current][0]

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []
    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag == 'a' and data.get('href'):
            self.hrefs.append(data['href'])

scanned = 0
for file in ROOT.rglob('*.html'):
    parser = Links()
    parser.feed(file.read_text())
    for href in parser.hrefs:
        url = urlparse(urljoin(DOMAIN + '/' + str(file.relative_to(ROOT)), href))
        assert not (url.hostname == 'toiture-jeanmaire.fr' and url.path in removed_paths), f'Obsolete internal link: {file}: {href}'
    scanned += 1
sitemap = ET.parse(ROOT / 'sitemap.xml')
urls = [e.text for e in sitemap.findall('{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
assert len(urls) == len(set(urls)), 'Duplicate sitemap URL'
assert DOMAIN + '/content/blog/' in urls
for url in urls:
    assert urlparse(url).path not in redirects, f'Redirect source in sitemap: {url}'
listing = (ROOT / 'content/blog/index.html').read_text()
assert len(re.findall(r'<a class="bidx-card"', listing)) == 6
blocks = re.findall(r'<script[^>]*type=[\'"]application/ld\+json[\'"][^>]*>(.*?)</script>', listing, re.S)
assert len(blocks) == 1
nodes = json.loads(blocks[0])['@graph']
assert any(n.get('@type') == 'CollectionPage' for n in nodes)
assert not any(n.get('@type') == 'BlogPosting' for n in nodes)
items = next(n for n in nodes if n.get('@type') == 'ItemList')
assert items['numberOfItems'] == len(items['itemListElement']) == 6
assert all(urlparse(n['url']).path not in removed_paths for n in items['itemListElement'])
assert 'src=""' not in listing, 'Empty image in blog index'
print(f'PASS: 24 article variants, 3 blog aliases, no loops/chains, clean sitemap and 6-card listing, internal links across {scanned} HTML files.')
