/* ==========================================================================
   AURELIA — SINGLE SOURCE OF TRUTH
   Prices are formatted with currency/locale; every contact detail, link and
   WhatsApp order setting is defined here once and consumed across the site.
   Change a value here and it updates across the whole site.
   ========================================================================== */

(function () {
  "use strict";

  /* The restaurant WhatsApp number is stored ONCE here.
     Digits only, country code first, no plus and no spaces. */
  var WHATSAPP_NUMBER = "923329226843";

  /* Set this to the deployed site's public https URL so WhatsApp can fetch
     dish images. Leave blank while developing and the site uses its own
     http(s) origin (localhost works for local checks; a public URL is needed
     for image previews inside WhatsApp). */
  var WEBSITE_BASE_URL = "";

  var ORDER_NUMBER_PREFIX = "AUR";
  var CURRENCY = "Rs.";

  var encoded = function (value) { return encodeURIComponent(String(value)); };

  function displayNumber(digits) {
    var raw = String(digits || "").replace(/\D/g, "");
    if (raw.length < 10) return "+" + raw;
    return "+" + raw.slice(0, raw.length - 10) + " " + raw.slice(-10, -7) + " " + raw.slice(-7);
  }

  var whatsappDisplay = displayNumber(WHATSAPP_NUMBER);
  var whatsappMessage = "Hello! I'd like to make an enquiry.";
  var runtimeBaseUrl = window.location && /^https?:$/.test(window.location.protocol)
    ? window.location.origin
    : "";
  var siteBaseUrl = String(WEBSITE_BASE_URL || runtimeBaseUrl).replace(/\/+$/, "");

  var contact = {
    phone: whatsappDisplay,
    whatsapp: WHATSAPP_NUMBER,
    whatsappDisplay: whatsappDisplay,
    whatsappMessage: whatsappMessage,
    email: "shehlaahmadxai18@gmail.com",
    emailSubject: "Enquiry from the AURELIA website",
    emailBody: "Hello AURELIA,\n\nI'd like to make an enquiry.\n\nThank you.",
    address: "old haji camp"
  };

  /* Exposed for any script that wants the single configured number directly. */
  window.WHATSAPP_NUMBER = WHATSAPP_NUMBER;

  window.AURELIA_CONFIG = {
    /* Currency is displayed as Rs. across the whole site. */
    CURRENCY: CURRENCY,
    currency: "PKR",
    currencySymbol: CURRENCY,
    locale: "en-PK",

    restaurantName: "AURELIA",

    /* Absolute image links in WhatsApp are built from this value.
       The default follows the current site origin, so it works on localhost
       and any deployed domain without a second edit. Set it explicitly if the
       public site is served behind a different hostname. */
    websiteBaseUrl: siteBaseUrl,
    siteBaseUrl: siteBaseUrl,
    orderNumberPrefix: ORDER_NUMBER_PREFIX,

    /* Mirrors site_settings.delivery_fee and create_order(). No tax, no
       free-delivery threshold: the browser estimate must match the RPC. */
    deliveryFee: 150,
    freeDeliveryAbove: 0,
    taxRate: 0,

    whatsappNumber: WHATSAPP_NUMBER,
    whatsappDisplay: whatsappDisplay,

    contact: contact,

    // Derived links — kept in the same file so templates never hard-code URLs.
    urls: {
      phone: "tel:" + contact.phone.replace(/[^\d+]/g, ""),
      whatsapp: "https://wa.me/" + WHATSAPP_NUMBER,
      whatsappEnquiry: "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encoded(whatsappMessage),
      email: "mailto:" + contact.email + "?subject=" + encoded(contact.emailSubject) + "&body=" + encoded(contact.emailBody),
      maps: "https://www.google.com/maps/search/?api=1&query=" + encoded(contact.address),
      mapsEmbed: "https://www.google.com/maps?q=" + encoded(contact.address) + "&output=embed"
    },

    // Kept for the existing opening-hours table on contact.html.
    hours: [
      { day: "Monday", open: "12:30", close: "22:30" },
      { day: "Tuesday", open: "12:30", close: "22:30" },
      { day: "Wednesday", open: "12:30", close: "22:30" },
      { day: "Thursday", open: "12:30", close: "22:30" },
      { day: "Friday", open: "12:30", close: "23:00" },
      { day: "Saturday", open: "12:00", close: "23:00" },
      { day: "Sunday", open: "12:00", close: "22:00" }
    ]
  };
})();
