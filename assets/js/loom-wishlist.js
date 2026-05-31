/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Wishlist Manager  (loom-wishlist.js)
 * Version 2.0
 *
 * Thin module that delegates to LoomStore.wishlist.
 * Provides:
 *  - guest localStorage wishlist (product IDs + cached product objects)
 *  - server wishlist (API) for logged-in users
 *  - toggle(), has(), getAll(), attachWishlistButtons()
 *  - badge sync (loom-wishlist-count elements)
 *
 * This file must be loaded AFTER loom-store.js.
 * ═══════════════════════════════════════════════════════════════════════════
 */

const LoomWishlist = (() => {
  'use strict';

  /* ── Expose toggle to any page ── */
  async function toggle(product) {
    if (!window.LoomStore) {
      console.error('[LoomWishlist] LoomStore not loaded');
      return false;
    }
    return LoomStore.wishlist.toggle(product);
  }

  async function has(productId) {
    if (!window.LoomStore) return false;
    return LoomStore.wishlist.has(productId);
  }

  async function getAll() {
    if (!window.LoomStore) return [];
    return LoomStore.wishlist.getAll();
  }

  function count() {
    return window.LoomStore ? LoomStore.wishlist.count() : 0;
  }

  function updateWishlistBadge() {
    if (window.LoomStore) LoomStore.syncBadges();
  }

  /* ── Attach wishlist heart buttons across the page ── */
  function attachWishlistButtons(container = document) {
    container.querySelectorAll('.loom-wishlist-btn, [data-wishlist-btn]').forEach(async btn => {
      if (btn.dataset.wlBound) return;
      btn.dataset.wlBound = '1';

      const productId = btn.dataset.id || btn.dataset.productId;
      if (!productId) return;

      // Set initial state
      const wishlisted = await has(productId).catch(() => false);
      _applyWishlistState(btn, wishlisted);

      btn.addEventListener('click', async e => {
        e.preventDefault();
        e.stopPropagation();
        try {
          const added = await toggle(productId);
          _applyWishlistState(btn, added);
        } catch (err) {
          console.error('[LoomWishlist] toggle error', err);
        }
      });
    });
  }

  function _applyWishlistState(btn, wishlisted) {
    btn.classList.toggle('active', wishlisted);
    const icon = btn.querySelector('i');
    if (icon) {
      icon.className = wishlisted ? 'ri-heart-fill' : 'ri-heart-line';
    }
    btn.setAttribute('title', wishlisted ? 'Remove from Wishlist' : 'Add to Wishlist');
    btn.setAttribute('aria-label', wishlisted ? 'Remove from Wishlist' : 'Add to Wishlist');
  }

  /* ── Legacy: individual add / remove ── */
  async function add(productOrId) {
    const already = await has(productOrId?.id ?? productOrId).catch(() => false);
    if (!already) await toggle(productOrId);
  }

  async function remove(productId) {
    const already = await has(productId).catch(() => false);
    if (already) await toggle(productId);
  }

  /* ── Init ── */
  function init() {
    updateWishlistBadge();
    attachWishlistButtons();

    window.addEventListener('loom:auth:login',       updateWishlistBadge);
    window.addEventListener('loom:auth:logout',      updateWishlistBadge);
    window.addEventListener('loom:wishlist:updated', updateWishlistBadge);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    toggle,
    has,
    isWishlisted: has,
    getAll,
    count,
    add,
    remove,
    updateWishlistBadge,
    attachWishlistButtons,
  };
})();

window.LoomWishlist = LoomWishlist;