/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Cart Manager  (loom-cart.js)
 * Version 2.0
 *
 * Delegates entirely to LoomStore.cart.
 * Keeps the same public API so cart.html / product.html / checkout.html
 * don't need any changes.
 *
 * Load order (in every HTML <head>):
 *   loom-cache.js → loom-api.js → loom-store.js → loom-auth.js
 *   → loom-cart.js → loom-wishlist.js
 * ═══════════════════════════════════════════════════════════════════════════
 */

const LoomCart = (() => {
  'use strict';

  function store() {
    if (!window.LoomStore) throw new Error('[LoomCart] LoomStore not loaded');
    return LoomStore.cart;
  }

  /* ── Core CRUD (auto-detects auth state) ── */
  async function add(item)               { return store().add(item); }
  async function getCart()               { return store().get(); }
  async function remove(idOrIndex)       { return store().remove(idOrIndex); }
  async function update(idOrIndex, qty)  { return store().update(idOrIndex, qty); }
  async function clear()                 { return store().clear(); }

  /* ── Guest helpers (legacy) ── */
  function getGuestCart()      { return store().getGuestCart(); }
  function getGuestCartCount() { return store().getGuestCartCount(); }
  function getGuestCartTotal() { return store().getGuestCartTotal(); }

  /* ── Merge on login (called by older code — LoomStore handles it internally now) ── */
  async function mergeGuestCart() {
    if (window.LoomStore) return LoomStore.mergeOnLogin();
  }

  /* ── Badge update ── */
  function updateCartBadge() {
    if (window.LoomStore) LoomStore.syncBadges();
  }

  /* ── Attach "Add to Cart" buttons ── */
  function attachAddToCartButtons(container = document) {
    store().attachAddToCartButtons(container);
  }

  /* ── Init ── */
  function init() {
    updateCartBadge();
    attachAddToCartButtons();
    window.addEventListener('loom:auth:login',   updateCartBadge);
    window.addEventListener('loom:auth:logout',  updateCartBadge);
    window.addEventListener('loom:cart:updated', updateCartBadge);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    add, getCart, remove, update, clear,
    getGuestCart, getGuestCartCount, getGuestCartTotal,
    mergeGuestCart, updateCartBadge, attachAddToCartButtons, init,
  };
})();

window.LoomCart = LoomCart;