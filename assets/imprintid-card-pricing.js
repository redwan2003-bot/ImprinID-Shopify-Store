(function () {
  "use strict";

  var endpoint = "/apps/imprintid-pricing/pricing";
  var selector = "[data-imprintid-card-pricing]";
  var cache = new Map();

  function money(cents) {
    var currency = "USD";
    if (window.Shopify && window.Shopify.currency && window.Shopify.currency.active) {
      currency = window.Shopify.currency.active;
    }
    try {
      return new Intl.NumberFormat(document.documentElement.lang || "en-US", {
        style: "currency",
        currency: currency,
      }).format(cents / 100);
    } catch (error) {
      return "$" + (cents / 100).toFixed(2);
    }
  }

  function priceSuffix(tier) {
    var code = tier && typeof tier.priceCode === "string" ? tier.priceCode.trim().toUpperCase() : "";
    return /[TR]$/.test(code) ? "(" + code + ")" : "";
  }

  function lowestTier(tiers) {
    if (!Array.isArray(tiers)) return null;
    return tiers.reduce(function (lowest, tier) {
      var cents = Number(tier && tier.netUnitPriceCents);
      if (!Number.isFinite(cents) || cents <= 0) cents = Number(tier && tier.listUnitPriceCents);
      if (!Number.isFinite(cents) || cents <= 0) return lowest;
      if (!lowest || cents < lowest.cents) return { cents: cents, tier: tier };
      return lowest;
    }, null);
  }

  function catalogForSku(sku) {
    if (cache.has(sku)) return cache.get(sku);
    var request = fetch(endpoint + "?sku=" + encodeURIComponent(sku), {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        if (!response.ok) throw new Error("Pricing catalog request failed");
        return response.json();
      })
      .then(function (payload) {
        var catalog = payload && payload.data ? payload.data : payload;
        var tier = lowestTier(catalog && catalog.quantityTiers);
        if (!tier) throw new Error("No quantity pricing tier");
        return "As low as " + money(tier.cents) + priceSuffix(tier.tier);
      });
    cache.set(sku, request);
    return request;
  }

  function hydrate(card) {
    var sku = card.getAttribute("data-sku");
    var price = card.querySelector("[data-imprintid-card-price]");
    if (!sku || !price) return;
    catalogForSku(sku)
      .then(function (label) {
        price.textContent = label;
        price.classList.add("imprintid-card-price--loaded");
      })
      .catch(function () {
        price.textContent = "Configure for pricing";
      });
  }

  function hydrateCards(root) {
    var cards = (root || document).querySelectorAll(selector);
    Array.prototype.forEach.call(cards, hydrate);
  }

  function start() {
    hydrateCards(document);
    document.addEventListener("shopify:section:load", function (event) {
      hydrateCards(event.target);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
