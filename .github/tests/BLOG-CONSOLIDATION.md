# Consolidation des articles — 14 décembre 2026

Contenus relus intégralement dans le dépôt `Tradity-hunivers/Jeanmaire`, au commit `52be4d7057aeea36120e87dc52f96a3dbb7ed7bf`. Les destinations répondent au sujet réel de chaque article. Aucune page locale nouvelle n’a été créée.

| URL source | Destination 301 | Décision fondée sur le contenu |
|---|---|---|
| `/content/blog/jeanmaire-couvreur` | `/a-propos` | Identification de l’artisan, assurance et fonctionnement : la présentation de l’entreprise est la destination appropriée. Aucun chantier propre documenté. |
| `/content/blog/jeanmaire-couverture` | `/` | Présentation globale de Jeanmaire, prestations et coordonnées : intention marque déjà couverte par l’accueil. |
| `/content/blog/jeanmaire-couverture-et-fils` | `/a-propos` | Présentation supposée de l’entreprise et transmission familiale sans source. L’identité réelle est présentée sur À propos ; cette histoire non vérifiée n’est pas migrée. |
| `/content/blog/jeanmaire-couvreur-bois-le-roi` | `/` | Présentation du couvreur local, familles de travaux et prise de contact : même intention que l’accueil local. |
| `/content/blog/entreprise-jeanmaire-couvreur-bois-le-roi` | `/a-propos` | Identité, fonctionnement et attestations. Les horaires 8–18h et contrats d’entretien évoqués ne sont pas prouvés et ne sont pas migrés. |
| `/content/blog/couvreur-seine-et-marne` | `/couverture` | Pose, rénovation, réparation, devis et déroulement du chantier : le service Couverture répond au besoin ; aucun cas local départemental exclusif. |
| `/content/blog/entreprise-couverture-bois-le-roi` | `/couverture` | Prestations de toiture, critères de devis et déroulé du chantier : même besoin que Couverture, sans preuve de chantier unique. |
| `/content/blog/zinguerie-77-seine-et-marne` | `/zinguerie` | Gouttières, descentes, chéneaux, solins, réparation et devis : correspond directement au service Zinguerie. |

Chaque source reçoit trois règles explicites : URL sans extension, `.html` et barre finale, soit 24 redirections 301 sans chaîne. Les alias `/blog`, `/blog/` et `/blog.html` pointent directement vers `/content/blog/`.

Les huit fichiers d’articles restent dans le dépôt pour faciliter un retour arrière. La documentation Cloudflare Pages confirme que les règles `_redirects` s’appliquent même lorsqu’un fichier correspond à la requête ; les redirections s’exécutent avant les en-têtes. Aucun `noindex` n’a été ajouté aux articles. Ce comportement doit être vérifié par des requêtes HTTP après déploiement, et les règles doivent rester en place.

Source technique : https://developers.cloudflare.com/pages/configuration/redirects/ (consultée le 14/12/2026). Un éventuel routage Pages Functions doit conserver le même comportement ; aucun n’est introduit ici.

Les huit cartes sont retirées de l’index du blog ; six articles thématiques restent présentés. L’index est décrit comme `CollectionPage` avec un `ItemList`, sans fausse image ni balisage `BlogPosting` de la liste. Les liens HTML ciblant les huit sources sont remplacés par leurs destinations. Le sitemap ne contient plus ces huit URL, ni les dix anciens articles qui faisaient déjà l’objet de 301 dans `_redirects`.

Aucun chantier unique, résultat client, photo légendée localement ou preuve exclusive n’a été trouvé dans les articles consolidés. Les conseils génériques ne justifient pas de dupliquer les pages de services. Les affirmations familiales, horaires, contrats d’entretien et promesses non prouvées ne sont pas migrés.

Validation locale :

```sh
python .github/tests/blog-consolidation.test.py
```

Le contrôle couvre les 24 variantes, les 3 alias, l’absence de boucles et de chaînes sur ces destinations, le sitemap, les 6 cartes et l’absence de liens internes vers les sources consolidées dans tous les HTML disponibles. Il ne prouve pas l’état du déploiement ou l’indexation Google.

Après déploiement : vérifier le statut 301 et le champ `Location` des 24 variantes, puis le statut 200 et la canonical des 4 destinations ; contrôler ensuite le sitemap et le traitement des redirections dans Search Console.
