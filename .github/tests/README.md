# Jeanmaire — vérifications formulaires et consentement

**État de cette prévisualisation : copie au dashboard désactivée.** Le nouveau script livré contient une configuration agence vide et n’appelle pas `agency-lead-intake`. Web3Forms reste actif comme circuit principal. Avant toute fusion ou mise en production, décider explicitement de la configuration autorisée et vérifier le routage des devis. Cette branche de prévisualisation ne modifie pas le site de production sur `main`.

Les tests de la copie agence injectent uniquement un jeton factice dans la mémoire du test. Aucun identifiant réel n’est inclus dans le nouveau script ni dans les tests. Un scénario distinct vérifie que la configuration réellement livrée, vide, confirme Web3Forms sans aucun appel agence.

Le site reste statique et ne nécessite aucune dépendance Node en production.
Les tests utilisent Node 22+ et jsdom 27.3.0 installés **hors du dépôt** :

```sh
npm install --prefix /tmp/jeanmaire-test-deps jsdom@27.3.0
NODE_PATH=/tmp/jeanmaire-test-deps/node_modules node .github/tests/forms-consent-dom.cjs
```

Un autre répertoire de site peut être fourni comme premier argument. Les HTML doivent déjà contenir l’intégration des formulaires.

Les 27 contrôles isolent les dix formulaires réels, remplacent `fetch`, les temporisateurs et `gtag`, et ne chargent aucune ressource externe. Ils n’envoient aucun prospect ni événement Google.

Contrôles : validation et email facultatif des nouveaux formulaires, piège antispam, double clic, confirmation HTTP + JSON de Web3Forms avant succès et conversion, erreurs et délai d’attente, reprise manuelle, conservation des saisies après échec, absence de données saisies dans les événements GA/Ads, attribution après consentement, absence de conversion après refus, événements et scripts sans doublons, liens du bandeau mobile, suppression des anciens gestionnaires concurrents, ordre du Consent Mode v2 et identifiants Google conservés.

Transport conservé : un seul envoi Web3Forms décide du succès, après HTTP 2xx et `{ "success": true }`, comme dans le code précédent. Après configuration autorisée, une copie unique vers `agency-lead-intake` sera tentée avec les noms de champs existants. Dans cette prévisualisation, cette copie est désactivée. La copie utilise `keepalive` pour les charges inférieures à 60 Ko, a un délai maximal et n’est jamais relancée automatiquement. Aucune hypothèse n’est faite sur sa réponse JSON. Un échec ou délai de cette copie ne change pas la confirmation du transport principal. La conversion `generate_lead` signifie ici que Web3Forms a accepté la demande, pas que l’agence ou le client a reçu une notification.

Limites : cette suite ne certifie pas la livraison au tableau de bord, les notifications, le routage Web3Forms ni la délivrabilité email. Un essai réel du circuit reste à prévoir après validation de la mise en ligne. Sans JavaScript, l’action HTML Web3Forms existante est conservée ; ce secours ne passe pas par le circuit agence.

Le Consent Mode existant est conservé en mode avancé : cette suite ne prétend pas bloquer toute requête Google avant consentement. Elle vérifie que nos conversions et notre attribution additionnelles sont conditionnées au choix accepté. Les restrictions côté serveur, l’antispam serveur et le contrôle de l’origine restent hors de cette suite.


## Consolidation des articles

Exécuter `python .github/tests/blog-consolidation.test.py` depuis la racine du dépôt. Le tableau des destinations, les preuves tirées des contenus et le protocole de vérification HTTP figurent dans [BLOG-CONSOLIDATION.md](BLOG-CONSOLIDATION.md).
