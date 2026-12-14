/* No live backend or Google request: DOM fixtures, mocked fetch and timers.
 * Run: NODE_PATH=/path/to/jsdom/node_modules node .github/tests/forms-consent-dom.cjs [site-root]
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.resolve(process.argv[2] || process.cwd());
const pages = ['index.html', 'contact.html', 'reparation-fuite-toiture.html', 'couverture.html', 'ramonage.html', 'zinguerie.html', 'charpente.html', 'fenetres-toit.html', 'isolation.html', 'nettoyage.html'];
const scripts = ['helpai-conversions.js', 'js/conversions.js', 'js/lead-intake.js'];
const settle = () => new Promise(resolve => setImmediate(resolve));
let passed = 0;
function fixture(file = 'couverture.html', choice = 'accepted', configureAgency = true) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const formHtml = source.match(/<form\b[\s\S]*?<\/form>/i)?.[0];
  assert.ok(formHtml, `${file}: form exists`);
  assert.ok(!/\bnovalidate\b/i.test(formHtml), `${file}: native validation fallback`);
  assert.match(formHtml, /action="https:\/\/api\.web3forms\.com\/submit"/);
  const dom = new JSDOM('<!doctype html><html><head></head><body><section id="devis">'+formHtml+'</section><footer><a id="phone" href="tel:0939247951">Appeler</a></footer></body></html>', {
    url: 'https://jeanmaire.test/'+file+'?email=private%40example.invalid&utm_source=test-local&gclid=test-click', runScripts: 'outside-only'
  });
  const w = dom.window;
  Object.defineProperty(w.document, 'readyState', { value: 'complete' });
  if (choice !== null) w.localStorage.setItem('cookie_consent', choice);
  w.localStorage.setItem('jeanmaire_devis', '{"nom":"legacy personal data"}');
  const requests = [], events = [], leads = [], timers = new Map();
  let timerId = 0, mode = 'success', intakeMode = 'success', release;
  w.setTimeout = cb => { timers.set(++timerId, cb); return timerId; };
  w.clearTimeout = id => timers.delete(id);
  w.gtag = (...args) => events.push(args);
  w.addEventListener('helpai:lead', event => leads.push(event.detail));
  w.fetch = async (url, options) => {
    const intake = String(url).endsWith('/agency-lead-intake');
    requests.push({ url, options, body: intake ? JSON.parse(options.body) : Object.fromEntries(options.body.entries()), intake });
    if (intake) {
      if (intakeMode === 'network') throw new Error('intake network');
      if (intakeMode === 'http') return { ok: false, json: async () => ({ error: 'intake unavailable' }) };
      if (intakeMode === 'abort') return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('intake aborted'))));
      return { ok: true, json: async () => ({ unrelated: 'unknown backend response' }) };
    }
    if (mode === 'pending') return new Promise(resolve => { release = resolve; });
    if (mode === 'abort') return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('aborted'))));
    if (mode === 'network') throw new Error('network');
    if (mode === 'http') return { ok: false, json: async () => ({ success: true }) };
    if (mode === 'false') return { ok: true, json: async () => ({ success: false }) };
    if (mode === 'invalid-json') return { ok: true, json: async () => { throw new Error('invalid json'); } };
    if (mode === 'missing-success') return { ok: true, json: async () => ({ id: 'opaque' }) };
    return { ok: true, json: async () => ({ success: true }) };
  };
  function boot() { scripts.forEach(file => {
    let source = fs.readFileSync(path.join(root, file), 'utf8');
    // Le script livré ne contient aucune clé agence ; uniquement un jeton factice de test.
    if (file === 'js/lead-intake.js' && configureAgency) source = source.replace(/"secret":\s*""/, '"secret": "test-only-not-a-real-credential"');
    w.eval(source);
  }); }
  boot();
  const form = w.document.querySelector('form');
  function fill() {
    form.querySelectorAll('input:not([type=hidden]):not([name=botcheck]), textarea, select').forEach(field => {
      if (field.tagName === 'SELECT') field.value = Array.from(field.options).find(option => option.value)?.value || '';
      else if (field.type === 'checkbox') field.checked = field.required;
      else if (field.type === 'email') field.value = 'local-test@example.invalid';
      else if (field.type === 'tel') field.value = '0600000000';
      else if (field.name === 'ville') field.value = 'Bois-le-Roi';
      else if (field.tagName === 'TEXTAREA') field.value = 'Local DOM test only';
      else field.value = 'Synthetic Test';
    });
  }
  const submit = () => form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  return { w, form, requests, events, leads, timers, source, boot, fill, submit, close: () => w.close(), mode: value => { mode = value; }, intakeMode: value => { intakeMode = value; }, resolve: () => release({ ok: true, json: async () => ({ success: true }) }) };
}
async function test(name, fn) { await fn(); passed++; console.log('PASS '+name); }
(async () => {
  for (const file of pages) await test(`${file}: exactly one confirmed lead, native fallback and safe analytics`, async () => {
    const f = fixture(file); try {
      f.fill(); f.boot(); f.submit(); f.submit(); await settle();
      assert.equal(f.requests.length, 2);
      assert.equal(f.leads.length, 1);
      assert.equal(f.requests[0].options.method, 'POST');
      assert.equal(f.requests[0].url, 'https://api.web3forms.com/submit');
      assert.ok(f.requests[1].url.endsWith('/functions/v1/agency-lead-intake'));
      assert.equal(f.requests[1].options.keepalive, true);
      assert.equal(f.requests[1].body.client_slug, 'daniel-jeanmaire-bois-le-roi');
      assert.ok(f.requests[1].body.webhook_secret);
      assert.equal(f.requests[1].body.nom, 'Synthetic Test');
      assert.equal(f.requests[1].body.telephone, '0600000000');
      assert.equal(f.requests[1].body.metadata.url, 'https://jeanmaire.test/'+file);
      assert.equal(f.events.filter(event => event[1] === 'generate_lead').length, 1);
      assert.equal(f.events.filter(event => event[1] === 'conversion').length, 1);
      assert.equal(f.form.querySelector('.form-success').style.display, 'block');
      assert.equal(f.form.querySelector('button[type=submit]').disabled, true);
      assert.equal(f.w.localStorage.getItem('jeanmaire_devis'), null);
      assert.equal(f.w.document.querySelectorAll('#mobileCtaBar').length, 1);
      assert.equal(f.w.document.querySelector('.mcta-devis').getAttribute('href'), '#devis');
      const analytics = JSON.stringify(f.events);
      for (const personal of ['Synthetic Test', '0600000000', 'local-test@example.invalid', 'Local DOM test only', 'private@example.invalid']) assert.ok(!analytics.includes(personal));
      f.submit(); await settle(); assert.equal(f.requests.length, 2);
      assert.equal((f.source.match(/src="\/js\/lead-intake\.js"/g) || []).length, 1);
      assert.ok(!f.source.includes('var LEAD_URL='));
    } finally { f.close(); }
  });
  await test('Required fields, whitespace, invalid email, optional email and honeypot', async () => {
    for (const kind of ['empty', 'spaces', 'email', 'bot']) {
      const f = fixture(); try {
        f.fill();
        if (kind === 'empty') f.form.querySelector('[name=ville]').value = '';
        if (kind === 'spaces') f.form.querySelector('[name=nom]').value = '    ';
        if (kind === 'email') f.form.querySelector('[name=email]').value = 'not-an-email';
        if (kind === 'bot') f.form.querySelector('[name=botcheck]').checked = true;
        f.submit(); await settle(); assert.equal(f.requests.length, 0, kind); assert.equal(f.events.length, 0);
      } finally { f.close(); }
    }
    const f = fixture(); try { f.fill(); f.form.querySelector('[name=email]').value = ''; f.submit(); await settle(); assert.equal(f.leads.length, 1); } finally { f.close(); }
  });
  await test('Pending request blocks duplicate submits and conversions until confirmation', async () => {
    const f = fixture(); try {
      f.fill(); f.mode('pending'); f.submit(); f.submit(); await settle();
      assert.equal(f.requests.length, 1); assert.equal(f.events.length, 0); assert.equal(f.leads.length, 0);
      assert.equal(f.form.getAttribute('aria-busy'), 'true');
      f.resolve(); await settle(); assert.equal(f.requests.length, 2); assert.equal(f.leads.length, 1); assert.equal(f.timers.size, 0);
    } finally { f.close(); }
  });
  for (const failure of ['network', 'http', 'false', 'invalid-json', 'missing-success', 'abort']) await test(`${failure}: retain values, show error, no conversion, allow manual retry`, async () => {
    const f = fixture(); try {
      f.fill(); f.mode(failure); f.submit();
      if (failure === 'abort') for (const timer of f.timers.values()) timer();
      await settle();
      assert.equal(f.requests.length, 1); assert.equal(f.events.length, 0); assert.equal(f.leads.length, 0);
      assert.equal(f.form.querySelector('[name=nom]').value, 'Synthetic Test');
      assert.equal(f.form.querySelector('.form-error').hidden, false);
      assert.equal(f.form.querySelector('button[type=submit]').disabled, false);
      assert.equal(f.timers.size, 0);
      f.mode('success'); f.submit(); await settle(); assert.equal(f.requests.length, 3); assert.equal(f.leads.length, 1);
    } finally { f.close(); }
  });
  for (const failure of ['network', 'http', 'abort']) await test(`Agency copy ${failure}: no false public failure or extra send`, async () => {
    const f = fixture(); try {
      f.fill(); f.intakeMode(failure); f.submit(); await settle();
      if (failure === 'abort') { for (const timer of f.timers.values()) timer(); await settle(); }
      assert.equal(f.requests.length, 2);
      assert.equal(f.requests.filter(request => request.intake).length, 1);
      assert.equal(f.leads.length, 1);
      assert.equal(f.events.filter(event => event[1] === 'generate_lead').length, 1);
      assert.equal(f.form.querySelector('.form-success').style.display, 'block');
      assert.equal(f.form.querySelector('.form-error').hidden, true);
      assert.equal(f.form.querySelector('button[type=submit]').disabled, true);
      assert.equal(f.timers.size, 0);
      f.submit(); await settle(); assert.equal(f.requests.length, 2);
    } finally { f.close(); }
  });
  await test('Preview configuration empty: Web3Forms succeeds without an agency copy', async () => {
    const source = fs.readFileSync(path.join(root, 'js/lead-intake.js'), 'utf8');
    assert.match(source, /"secret":\s*""/);
    const f = fixture('couverture.html', 'accepted', false); try {
      f.fill(); f.submit(); await settle();
      assert.equal(f.requests.length, 1);
      assert.equal(f.requests[0].url, 'https://api.web3forms.com/submit');
      assert.equal(f.requests.filter(request => request.intake).length, 0);
      assert.equal(f.leads.length, 1);
      assert.equal(f.form.querySelector('.form-success').style.display, 'block');
      assert.equal(f.form.querySelector('.form-error').hidden, true);
      assert.equal(f.timers.size, 0);
    } finally { f.close(); }
  });
  for (const choice of [null, 'refused']) await test(`${choice || 'unset'} consent: lead succeeds without attribution or GA/Ads`, async () => {
    const f = fixture('couverture.html', choice); try {
      f.w.sessionStorage.setItem('helpai_origine', '{"gclid":"stale-id"}');
      f.fill(); f.submit(); await settle();
      assert.equal(f.leads.length, 1); assert.equal(f.events.length, 0);
      assert.equal(f.w.sessionStorage.getItem('helpai_origine'), null);
      assert.ok(!f.requests[1].body.metadata.gclid); assert.ok(!f.requests[1].body.utm_source);
      f.w.document.getElementById('phone').dispatchEvent(new f.w.MouseEvent('click', { bubbles: true }));
      assert.equal(f.events.length, 0);
    } finally { f.close(); }
  });
  await test('Consent acceptance/withdrawal updates attribution; public phone click counted once', async () => {
    const f = fixture('couverture.html', 'refused'); try {
      f.w.localStorage.setItem('cookie_consent', 'accepted');
      f.w.dispatchEvent(new f.w.CustomEvent('helpai:consent'));
      assert.equal(f.w.helpaiOrigine().gclid, 'test-click');
      f.boot(); f.w.document.getElementById('phone').dispatchEvent(new f.w.MouseEvent('click', { bubbles: true }));
      assert.equal(f.events.filter(event => event[1] === 'clic_telephone').length, 1);
      assert.equal(f.events.filter(event => event[1] === 'ads_conversion_Nous_contacter_1').length, 1);
      f.w.localStorage.setItem('cookie_consent', 'refused');
      f.w.dispatchEvent(new f.w.CustomEvent('helpai:consent'));
      assert.equal(f.w.sessionStorage.getItem('helpai_origine'), null);
      assert.equal(JSON.stringify(f.w.helpaiOrigine()), '{}');
    } finally { f.close(); }
  });
  await test('No legacy submit handlers remain, scripts unique and new forms visible without animation', async () => {
    assert.ok(!fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').includes('initFormPersist'));
    for (const file of pages) {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      assert.ok(!/Contact form submission via Web3Forms|var LEAD_URL=/.test(source), file);
      for (const script of ['/js/conversions.js', '/helpai-conversions.js']) assert.equal(source.split('src="'+script+'"').length - 1, 1, file+' '+script);
      if (source.includes('id="serviceDevis"')) {
        assert.match(source, /<section class="service-quote" id="devis"/);
        assert.ok(!source.match(/<section class="service-quote"[\s\S]*?<\/section>/)[0].includes('fade-up'));
      }
    }
    const cookies = fs.readFileSync(path.join(root, 'cookies.js'), 'utf8');
    assert.equal(cookies.split("new CustomEvent('helpai:consent'").length - 1, 1);
  });
  await test('Existing Consent Mode v2 precedes Google load and original measurement IDs remain', async () => {
    for (const file of pages) {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      const before = source.indexOf("gtag('consent','default'");
      const google = source.indexOf('googletagmanager.com/gtag/js');
      assert.ok(before >= 0 && google > before, file);
      const head = source.slice(before, google);
      for (const key of ['ad_storage', 'analytics_storage', 'ad_user_data', 'ad_personalization']) assert.match(head, new RegExp(key+":\\s*'denied'"), file+' '+key);
      assert.ok(source.includes('G-L951FMBRSY') && source.includes('AW-711090610'), file);
      assert.ok(source.includes('AW-711090610/o4wwCIH_spsdELLDidMC'), file+' phone config');
    }
    const ads = fs.readFileSync(path.join(root, 'js/conversions.js'), 'utf8');
    assert.ok(ads.includes('AW-711090610/mg4pCO_i_dEcELLDidMC'));
    assert.ok(ads.includes('ads_conversion_Nous_contacter_1'));
  });
  console.log(`All ${passed} mocked DOM checks passed. No live submission.`);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
