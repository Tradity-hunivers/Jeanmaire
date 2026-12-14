/* Jeanmaire Couverture — un seul gestionnaire de demande.
 * Web3Forms est le circuit principal existant, avec secours HTML sans JavaScript.
 * Succès/conversion après HTTP OK et { success: true } de Web3Forms seulement.
 * Une copie agence suit la confirmation du transport principal.
 * Sa réception et les notifications nécessitent une vérification métier distincte.
 */
(function () {
  'use strict';
  if (window.__jeanmaireLeadIntake) return;
  window.__jeanmaireLeadIntake = true;
  var CFG = {"endpoint": "https://wodlupbffooqtshgasml.supabase.co/functions/v1/agency-lead-intake", "slug": "daniel-jeanmaire-bois-le-roi", "secret": "b9766593-536c-4cd8-9893-b9dfd36b8cae"};
  function value(form, selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var field = form.querySelector(selectors[i]);
      if (field && typeof field.value === 'string' && field.value.trim()) return field.value.trim();
    }
    return '';
  }
  function payloadFor(form) {
    var city = value(form, ['[name="ville"]']);
    var message = value(form, ['[name="message"]']);
    var payload = {
      client_slug: CFG.slug, webhook_secret: CFG.secret, source: 'site',
      nom: value(form, ['[name="nom"]', '[name="name"]']),
      telephone: value(form, ['[name="tel"]', '[name="Téléphone"]', '[name="phone"]']),
      email: value(form, ['[name="email"]']),
      message: [city ? 'Commune : ' + city : '', message].filter(Boolean).join('\n'),
      metadata: { url: location.origin + location.pathname, ville: city,
        service: value(form, ['[name="service"]']) }
    };
    var origin = window.helpaiOrigine ? window.helpaiOrigine() : {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (key) {
      if (origin[key]) payload[key] = origin[key];
    });
    ['gclid', 'gbraid', 'wbraid', 'referrer', 'landing', 'canal'].forEach(function (key) {
      if (origin[key]) payload.metadata[key] = origin[key];
    });
    return payload;
  }
  function copyToAgency(payload) {
    // Le circuit principal reste utilisable si la configuration agence est absente.
    if (!CFG.secret) return;
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 15000);
    var body = JSON.stringify(payload);
    // Copie best effort du circuit existant : contrat de réponse non confirmé.
    // Aucun nouvel essai automatique et aucun message public fondé sur cette copie.
    return Promise.resolve().then(function () {
      return fetch(CFG.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: body, keepalive: new Blob([body]).size < 60000, signal: controller.signal
      });
    }).catch(function () {}).finally(function () { clearTimeout(timeout); });
  }
  function init() {
    try { localStorage.removeItem('jeanmaire_devis'); } catch (error) { /* stockage indisponible */ }
    document.querySelectorAll('#devisForm, #contactForm, #serviceDevis').forEach(function (form) {
      if (form.__jeanmaireLead) return;
      form.__jeanmaireLead = true;
      form.noValidate = true;
      var pending = false, sent = false;
      var success = form.querySelector('.form-success');
      var error = form.querySelector('.form-error');
      if (!error) {
        error = document.createElement('p');
        error.className = 'form-error';
        error.hidden = true;
        form.appendChild(error);
      }
      error.setAttribute('role', 'alert');
      error.setAttribute('tabindex', '-1');
      if (success) {
        success.setAttribute('role', 'status');
        success.setAttribute('tabindex', '-1');
      }
      function showError(text) {
        error.textContent = text;
        error.hidden = false;
        error.style.display = 'block';
        error.focus();
      }
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (pending || sent) return;
        error.hidden = true;
        error.style.display = 'none';
        form.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea').forEach(function (field) { field.value = field.value.trim(); });
        if (!form.checkValidity()) { form.reportValidity(); return; }
        var trap = form.querySelector('[name="botcheck"]');
        if (trap && (trap.type === 'checkbox' ? trap.checked : String(trap.value || '').trim())) {
          showError('La demande n’a pas pu être envoyée. Vous pouvez nous appeler au 09 39 24 79 51.');
          return;
        }
        var payload = payloadFor(form);
        if (!payload.nom || (!payload.telephone && !payload.email)) {
          showError('Indiquez votre nom et un moyen de vous recontacter.');
          return;
        }
        pending = true;
        form.setAttribute('aria-busy', 'true');
        var buttons = Array.from(form.querySelectorAll('button[type="submit"]')).map(function (button) {
          var saved = { element: button, html: button.innerHTML, disabled: button.disabled };
          button.disabled = true;
          button.textContent = 'Envoi en cours…';
          return saved;
        });
        var controller = new AbortController();
        var timeout = setTimeout(function () { controller.abort(); }, 15000);
        try {
          var response = await fetch(form.action, {
            method: 'POST', headers: { 'Accept': 'application/json' },
            body: new FormData(form), signal: controller.signal
          });
          if (!response.ok) throw new Error('form_http');
          var result = await response.json();
          if (!result || result.success !== true) throw new Error('form_not_confirmed');
          sent = true;
          copyToAgency(payload);
          form.reset();
          if (success) {
            success.hidden = false;
            success.style.display = 'block';
            success.focus();
          }
          window.dispatchEvent(new CustomEvent('helpai:lead', { detail: { form_id: form.id } }));
        } catch (errorSending) {
          // Une coupure peut survenir après réception ; ne jamais relancer automatiquement.
          showError('Nous n’avons pas pu confirmer l’envoi. Vos informations restent dans ce formulaire. Vous pouvez réessayer ou nous appeler au 09 39 24 79 51.');
        } finally {
          clearTimeout(timeout);
          pending = false;
          form.removeAttribute('aria-busy');
          buttons.forEach(function (saved) {
            saved.element.disabled = sent || saved.disabled;
            if (sent) saved.element.textContent = 'Demande envoyée';
            else saved.element.innerHTML = saved.html;
          });
        }
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
