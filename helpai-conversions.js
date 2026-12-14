/* Help AI — conversions et attribution, uniquement après accord aux cookies.
 * Les formulaires émettent helpai:lead après HTTP OK + { success: true } de Web3Forms.
 * Initialisation Consent Mode v2 du head conservée (mode avancé).
 * Pas de conversion au clic Envoyer, à l'affichage initial d'un message ni sur /merci.
 * Les paramètres d'événement ne contiennent aucune donnée saisie dans un formulaire.
 */
(function () {
  'use strict';
  if (window.__helpaiConversions) return;
  window.__helpaiConversions = true;
  var KEY = 'helpai_origine';
  var origin = null;
  var forms = Object.create(null);

  function allowed() {
    try { return localStorage.getItem('cookie_consent') === 'accepted'; }
    catch (error) { return false; }
  }
  function send(name, params) {
    if (!allowed() || typeof window.gtag !== 'function') return;
    window.gtag('event', name, params);
  }
  function channel(value) {
    if (value.gclid || value.gbraid || value.wbraid || /cpc|ppc|paid/i.test(value.utm_medium || '')) return 'google_ads';
    if (/gbp|fiche/i.test((value.utm_campaign || '') + ' ' + (value.utm_content || ''))) return 'fiche_google';
    if (value.utm_source) return 'campagne';
    var host = '';
    try { host = new URL(value.referrer).hostname; } catch (error) { /* visite directe */ }
    if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)$/.test(host)) return 'ia';
    if (/(^|\.)(google|bing|qwant|duckduckgo|ecosia|yahoo)\./.test(host)) return 'recherche_naturelle';
    if (/(^|\.)(facebook|instagram|linkedin|tiktok)\./.test(host)) return 'reseaux_sociaux';
    return host ? 'site_referent' : 'direct';
  }
  function capture() {
    if (!allowed()) {
      origin = null;
      try { sessionStorage.removeItem(KEY); } catch (error) {}
      return {};
    }
    if (origin) return origin;
    try {
      var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        origin = {};
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'referrer', 'landing'].forEach(function (key) {
          if (typeof saved[key] === 'string') origin[key] = saved[key].slice(0, 300);
        });
        origin.canal = channel(origin);
      }
    } catch (error) { /* stockage indisponible */ }
    if (!origin) {
      origin = {};
      var params = new URLSearchParams(location.search);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'gclid', 'gbraid', 'wbraid'].forEach(function (key) {
        var value = params.get(key);
        if (value) origin[key] = value.slice(0, 300);
      });
      try {
        var referrer = new URL(document.referrer);
        if (referrer.hostname !== location.hostname) origin.referrer = referrer.origin + referrer.pathname;
      } catch (error) { /* pas de referrer */ }
      origin.landing = location.pathname.slice(0, 200);
      origin.canal = channel(origin);
      try { sessionStorage.setItem(KEY, JSON.stringify(origin)); } catch (error) { /* mémoire de page uniquement */ }
    }
    return origin;
  }
  window.helpaiOrigine = function () {
    var result = {};
    var value = capture();
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'referrer', 'landing', 'canal'].forEach(function (key) {
      if (typeof value[key] === 'string') result[key] = value[key];
    });
    return result;
  };
  window.addEventListener('helpai:consent', function () {
    capture();
  });
  capture();

  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a[href^="tel:"]') : null;
    if (!link || !allowed()) return;
    send('clic_telephone', { link_url: link.getAttribute('href'), page_path: location.pathname });

  }, true);

  window.addEventListener('helpai:lead', function (event) {
    var formId = event.detail && event.detail.form_id;
    if (!allowed() || !/^(devisForm|contactForm|serviceDevis)$/.test(formId || '') || forms[formId]) return;
    forms[formId] = true;
    send('generate_lead', { form_id: formId, page_path: location.pathname, methode: 'confirme', canal: capture().canal || 'direct' });
  });
})();
