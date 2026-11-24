/* ==========================================================================
   AURELIA — SHARED CONTACT RENDERER
   Populates any element carrying data-contact="key" or
   data-contact-link="phone|whatsapp|email|maps" from js/config.js.
   Included on every public page so the footer and contact cards stay in sync.
   ========================================================================== */

(function () {
  "use strict";

  function render() {
    var config = window.AURELIA_CONFIG || {};
    var contact = config.contact || {};
    var urls = config.urls || {};

    var values = {
      phone: contact.phone,
      whatsapp: contact.whatsapp,
      whatsappDisplay: contact.whatsappDisplay,
      whatsappMessage: contact.whatsappMessage,
      email: contact.email,
      emailSubject: contact.emailSubject,
      emailBody: contact.emailBody,
      address: contact.address
    };

    document.querySelectorAll("[data-contact]").forEach(function (el) {
      var value = values[el.getAttribute("data-contact")];
      if (typeof value === "string") el.textContent = value;
    });

    /* Accessible names repeat the card's visible text so screen-reader users
       hear exactly what sighted users see (and axe's name/content check passes). */
    var defaultLabels = {
      phone: "Call us Speak to the team during opening hours. " + contact.phone,
      whatsapp: "WhatsApp Quick questions get a quick reply. " + (contact.whatsappDisplay || contact.phone),
      email: "Email For detailed requests and follow-ups. " + contact.email,
      maps: "Visit us " + contact.address + " Get directions"
    };

    document.querySelectorAll("[data-contact-link]").forEach(function (el) {
      var key = el.getAttribute("data-contact-link");
      var href = urls[key];
      if (!href) return;
      el.setAttribute("href", href);
      if (key === "whatsapp" || key === "maps") {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
      var label = el.getAttribute("data-contact-label") || defaultLabels[key];
      if (label) {
        label = label.replace(/\{([a-zA-Z]+)\}/g, function (match, token) {
          return typeof values[token] === "string" ? values[token] : match;
        });
        el.setAttribute("aria-label", label);
      }
    });

    document.querySelectorAll("[data-contact-address-block]").forEach(function (el) {
      var address = String(contact.address || "").trim();
      if (!address) return;
      el.textContent = "";
      address.split(/\r?\n/).forEach(function (line, index) {
        if (index) el.appendChild(document.createElement("br"));
        el.appendChild(document.createTextNode(line.trim()));
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
