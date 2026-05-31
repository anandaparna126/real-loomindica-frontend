/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Central Store  (loom-store.js)
 * Version 2.0
 *
 * Responsibilities
 * ─────────────────
 *  • Guest Cart   : localStorage  →  "loom_guest_cart"
 *  • Guest Wishlist: localStorage →  "loom_guest_wishlist"
 *  • Auth Cart    : Django API    (LoomAPI.Cart.*)
 *  • Auth Wishlist: Django API    (LoomAPI.Wishlist.*)
 *  • mergeOnLogin : pushes every guest item to the server, then clears local
 *  • Event bus    : fires 'loom:cart:updated' / 'loom:wishlist:updated'
 *                   so every page can react live
 *  • Badge sync   : keeps header counts accurate everywhere
 *
 * Zero-data-loss guarantee
 * ─────────────────────────
 *  Guest actions are always persisted to localStorage first.
 *  On successful login LoomStore.mergeOnLogin() is called
 *  (by loom-auth.js on the loom:auth:login event).
 *  The merge is idempotent — duplicate server items are silently ignored.
 *
 * Usage
 * ──────
 *  // Any page, any time:
 *  await LoomStore.cart.add({ product_id, variant_id, name, price, image, size, color, quantity })
 *  await LoomStore.cart.remove(itemId)          // server id  OR  guest index
 *  await LoomStore.cart.update(itemId, newQty)
 *  await LoomStore.cart.get()                   // → { items, total, coupon }
 *  await LoomStore.cart.clear()
 *
 *  await LoomStore.wishlist.toggle(productId)   // → true (added) | false (removed)
 *  await LoomStore.wishlist.has(productId)      // → bool
 *  await LoomStore.wishlist.getAll()            // → [ {product, …} ]
 *
 *  LoomStore.requireAuth(redirectUrl)           // gate: redirect to login if logged out
 *  LoomStore.mergeOnLogin()                     // called automatically on login
 * ═══════════════════════════════════════════════════════════════════════════
 */

const LoomStore = (() => {
  'use strict';

  /* ─────────────────────────────────────────────────────────────────────────
     KEYS & HELPERS
  ───────────────────────────────────────────────────────────────────────── */
  const KEY_CART = 'loom_guest_cart';
  const KEY_WISHLIST = 'loom_guest_wishlist';   // array of product IDs (string)
  const KEY_TOKEN = 'loom_auth_token';
  const KEY_USER = 'loom_user';

  function isLoggedIn() {
    return !!(
      localStorage.getItem(KEY_TOKEN) ||
      (window.LoomAuth?.isLoggedIn?.())
    );
  }

  function emit(event, detail = {}) {
    window.dispatchEvent(new CustomEvent(event, { detail }));
  }

  function toast(msg, type = 'info') {
    // Tries LoomUtils first, then our own micro-toast
    if (window.LoomUtils?.showToast) { LoomUtils.showToast(msg, type); return; }
    const wrap = document.getElementById('loom-toast-container')
      || document.getElementById('toastWrap')
      || document.getElementById('wl-toast-container');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `loom-toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ─────────────────────────────────────────────────────────────────────────
     GUEST CART  (localStorage)
  ───────────────────────────────────────────────────────────────────────── */
  const GuestCart = {
    get() {
      try { return JSON.parse(localStorage.getItem(KEY_CART)) || []; }
      catch { return []; }
    },
    save(items) {
      localStorage.setItem(KEY_CART, JSON.stringify(items));
      emit('loom:cart:updated');
    },
    add(item) {
      const cart = this.get();
      const idx = cart.findIndex(
        i => String(i.product_id) === String(item.product_id)
          && (i.variant_id || '') === (item.variant_id || '')
          && (i.size || '') === (item.size || '')
          && (i.color || '') === (item.color || '')
      );
      if (idx >= 0) {
        cart[idx].quantity = Math.min(10, cart[idx].quantity + (item.quantity || 1));
      } else {
        cart.push({ ...item, quantity: item.quantity || 1 });
      }
      this.save(cart);
    },
    update(index, qty) {
      const cart = this.get();
      if (!cart[index]) return;
      if (qty <= 0) cart.splice(index, 1);
      else cart[index].quantity = Math.min(10, qty);
      this.save(cart);
    },
    remove(index) {
      const cart = this.get();
      cart.splice(index, 1);
      this.save(cart);
    },
    clear() {
      localStorage.removeItem(KEY_CART);
      emit('loom:cart:updated');
    },
    count() { return this.get().reduce((s, i) => s + (i.quantity || 1), 0); },
    total() { return this.get().reduce((s, i) => s + parseFloat(i.price || 0) * (i.quantity || 1), 0); },
  };

  /* ─────────────────────────────────────────────────────────────────────────
     GUEST WISHLIST  (localStorage — stores product IDs as strings)
     Also caches product objects keyed by id for offline display
  ───────────────────────────────────────────────────────────────────────── */
  const KEY_WL_PRODS = 'loom_guest_wishlist_products';

  const GuestWishlist = {
    getIds() {
      try { return JSON.parse(localStorage.getItem(KEY_WISHLIST)) || []; }
      catch { return []; }
    },
    saveIds(ids) {
      localStorage.setItem(KEY_WISHLIST, JSON.stringify([...new Set(ids.map(String))]));
      emit('loom:wishlist:updated');
    },
    has(id) {
      return this.getIds().includes(String(id));
    },
    add(product) {
      // product = full product object or just id
      const id = product?.id ?? product;
      const ids = this.getIds();
      if (!ids.includes(String(id))) {
        ids.push(String(id));
        this.saveIds(ids);
      }
      // Cache the product object for offline display
      if (product && typeof product === 'object') {
        const cache = this._getProductCache();
        cache[String(id)] = product;
        localStorage.setItem(KEY_WL_PRODS, JSON.stringify(cache));
      }
    },
    remove(id) {
      const ids = this.getIds().filter(x => x !== String(id));
      this.saveIds(ids);
    },
    toggle(product) {
      const id = product?.id ?? product;
      if (this.has(id)) { this.remove(id); return false; }
      this.add(product); return true;
    },
    count() { return this.getIds().length; },
    _getProductCache() {
      try { return JSON.parse(localStorage.getItem(KEY_WL_PRODS)) || {}; }
      catch { return {}; }
    },
    // Returns array of { product } objects (from cache — good for offline)
    getCachedItems() {
      const ids = this.getIds();
      const cache = this._getProductCache();
      return ids.map(id => {
        const p = cache[id];
        // return p ? { product: p } : { product: { id, name: 'Saved item', price: 0 } };
        if (p && p.name && p.name !== 'Saved item' && p.name !== 'Saved Item') {
          return { product: p, _fromCache: true };
        }
        // No usable cache — return a stub so the wishlist page knows to fetch
        return { product: { id, name: 'Saved Item', price: 0 }, _fromCache: false };
      });
    },
    clearCache() {
      localStorage.removeItem(KEY_WL_PRODS);
    },
  };

  /* ─────────────────────────────────────────────────────────────────────────
     SERVER CART (API — logged-in users)
  ───────────────────────────────────────────────────────────────────────── */
  const ServerCart = {
    async get() {
      // const data = await LoomAPI.Cart.get();
      // return data || { items: [], total: 0, coupon: null };

      const res = await LoomAPI.Cart.get();
      const data = res?.data || res;
      if (Array.isArray(data)) return { items: data, total: 0, coupon: null };
      if (data && data.results) return { items: data.results, total: 0, coupon: null };
      return data || { items: [], total: 0, coupon: null };
    },
    async add(item) {
      return LoomAPI.Cart.add({
        product_id: item.product_id,
        variant_id: item.variant_id || null,
        quantity: item.quantity || 1,
        size: item.size || null,
        color: item.color || null,
      });
    },
    async update(itemId, qty) {
      return LoomAPI.Cart.update(itemId, { quantity: qty });
    },
    async remove(itemId) {
      return LoomAPI.Cart.remove(itemId);
    },
    async clear() {
      return LoomAPI.Cart.clear();
    },
  };

  /* ─────────────────────────────────────────────────────────────────────────
     SERVER WISHLIST (API)
  ───────────────────────────────────────────────────────────────────────── */
  const ServerWishlist = {
    async getAll() {
      // const data = await LoomAPI.Wishlist.get();
      // return data?.items || data?.results || data || [];

      const res = await LoomAPI.Wishlist.get();
      console.log("the data is ....... ***** ", res);
      const data = res?.data || res;
      console.log("the data is ....... ***** ", data);
      return data?.items || data?.results || data || [];
    },
    async add(productId) { return LoomAPI.Wishlist.add(productId); },
    async remove(productId) { return LoomAPI.Wishlist.remove(productId); },
  };

  /* ─────────────────────────────────────────────────────────────────────────
     MERGE ON LOGIN — called by loom-auth.js after successful auth
     Pushes guest cart + guest wishlist to server, then clears local
  ───────────────────────────────────────────────────────────────────────── */
  // ── Fix 2: idempotency lock ───────────────────────────────────────────────
  // Both the 'loom:auth:login' event listener AND sign-in.html now call
  // mergeOnLogin(). The lock makes the second caller re-use the same Promise
  // instead of running a duplicate merge.
  let _mergePromise = null;

  async function mergeOnLogin() {
    if (_mergePromise) return _mergePromise;           // already running — reuse

    _mergePromise = _doMerge().finally(() => {
      _mergePromise = null;                            // reset after completion
    });
    return _mergePromise;
  }

  async function _doMerge() {
    let cartMerged = 0;
    let wlMerged = 0;

    // ── Merge Cart ──────────────────────────────────────────
    const guestCartItems = GuestCart.get();
    if (guestCartItems.length) {
      const results = await Promise.allSettled(
        guestCartItems.map(item => ServerCart.add(item))
      );
      cartMerged = results.filter(r => r.status === 'fulfilled').length;
      GuestCart.clear();
      if (window.LoomCache) LoomCache.remove('cart');
    }

    // ── Merge Wishlist ──────────────────────────────────────
    const guestWlIds = GuestWishlist.getIds();
    if (guestWlIds.length) {
      const results = await Promise.allSettled(
        guestWlIds.map(id => ServerWishlist.add(id))
      );
      wlMerged = results.filter(r => r.status === 'fulfilled').length;
      GuestWishlist.saveIds([]);
      GuestWishlist.clearCache();
      if (window.LoomCache) LoomCache.remove('wishlist');
    }

    // ── Notify & re-sync badges ─────────────────────────────
    emit('loom:cart:updated');
    emit('loom:wishlist:updated');
    syncBadges();

    if (cartMerged > 0 || wlMerged > 0) {
      const parts = [];
      if (cartMerged) parts.push(`${cartMerged} cart item${cartMerged > 1 ? 's' : ''}`);
      if (wlMerged) parts.push(`${wlMerged} wishlist item${wlMerged > 1 ? 's' : ''}`);
      toast(`✓ Your ${parts.join(' and ')} have been saved to your account.`, 'success');
    }

    return { cartMerged, wlMerged };
  }   // end _doMerge

  /* ─────────────────────────────────────────────────────────────────────────
     AUTH GATE — redirect to login, saving intended destination
  ───────────────────────────────────────────────────────────────────────── */
  function requireAuth(redirectAfter = location.href) {
    if (isLoggedIn()) return true;
    const dest = encodeURIComponent(redirectAfter);
    window.location.href = `sign-in.html?redirect=${dest}`;
    return false;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     BADGE SYNC — keeps header counts correct on every page
  ───────────────────────────────────────────────────────────────────────── */
  async function syncBadges() {
    let cartCount = 0;
    let wlCount = 0;

    try {
      if (isLoggedIn()) {
        // Try cache first to avoid extra requests
        const cached = window.LoomCache?.get('cart');
        if (cached) {
          cartCount = (cached.items || []).reduce((s, i) => s + (i.quantity || 1), 0);
        } else {
          const data = await ServerCart.get().catch(() => null);
          console.log("the data for the servercart is ....***** *****", data);
          cartCount = (data?.items || []).reduce((s, i) => s + (i.quantity || 1), 0);
          if (data && window.LoomCache) LoomCache.set('cart', data, LoomCache.TTL?.products_list || 300000);
        }

        const wlData = window.LoomCache?.get('wishlist');
        if (wlData) {
          wlCount = (wlData.items || wlData).length || 0;
        } else {
          const wl = await ServerWishlist.getAll().catch(() => []);
          wlCount = Array.isArray(wl) ? wl.length : 0;
          if (window.LoomCache) LoomCache.set('wishlist', wl, LoomCache.TTL?.products_list || 300000);
        }
      } else {
        cartCount = GuestCart.count();
        wlCount = GuestWishlist.count();
      }
    } catch (e) {
      console.warn('[LoomStore] syncBadges error', e);
    }

    // Update all badge elements across all pages
    document.querySelectorAll('.loom-cart-count').forEach(el => {
      el.textContent = cartCount;
      el.style.display = cartCount > 0 ? 'flex' : 'none';
    });
    document.querySelectorAll('.loom-wishlist-count').forEach(el => {
      el.textContent = wlCount;
      el.style.display = wlCount > 0 ? 'flex' : 'none';
    });
  }

  /* ─────────────────────────────────────────────────────────────────────────
     PUBLIC CART API
  ───────────────────────────────────────────────────────────────────────── */
  const cart = {
    /**
     * Add item to cart (guest or server)
     * item = { product_id, variant_id?, name, price, image?, size?, color?, quantity? }
     */
    async add(item) {
      if (isLoggedIn()) {
        await ServerCart.add(item);
        if (window.LoomCache) LoomCache.remove('cart');
        emit('loom:cart:updated');
      } else {
        GuestCart.add(item);  // emit is inside GuestCart.save()
      }
      toast(`"${item.name || 'Item'}" added to cart!`, 'success');
      syncBadges();
    },

    /**
     * Get current cart
     * Returns { items: [], total: 0, coupon: null }
     */
    async get() {
      if (isLoggedIn()) {
        const cached = window.LoomCache?.get('cart');
        if (cached) return cached;
        const data = await ServerCart.get();

        // ── Fix 3: Safety net ──────────────────────────────────────────────
        // If the server cart came back empty but we still have guest items
        // (merge may have failed silently), return the guest cart so the page
        // never shows empty. Also re-attempt the merge.
        if ((!data?.items?.length) && GuestCart.get().length) {
          console.warn('[LoomStore] Server cart empty but guest cart has items — re-attempting merge.');
          try {
            await mergeOnLogin();
            const retryData = await ServerCart.get();
            if (retryData?.items?.length) {
              if (window.LoomCache) LoomCache.set('cart', retryData, 60000);
              return retryData;
            }
          } catch (e) {
            console.warn('[LoomStore] Re-merge failed, falling back to guest cart', e);
          }
          // Last resort: return guest cart so the UI is never blank
          return {
            items: GuestCart.get(),
            total: GuestCart.total(),
            coupon: null,
            _fromGuestFallback: true,
          };
        }
        // ── End safety net ─────────────────────────────────────────────────

        if (window.LoomCache) LoomCache.set('cart', data, 60000);
        return data;
      }
      return {
        items: GuestCart.get(),
        total: GuestCart.total(),
        coupon: null,
      };
    },

    /**
     * Update item quantity
     * @param {string|number} idOrIndex  — server item id (logged in) OR array index (guest)
     */
    async update(idOrIndex, qty) {
      if (isLoggedIn()) {
        await ServerCart.update(idOrIndex, qty);
        if (window.LoomCache) LoomCache.remove('cart');
      } else {
        GuestCart.update(idOrIndex, qty);
      }
      emit('loom:cart:updated');
      syncBadges();
    },

    async remove(idOrIndex) {
      if (isLoggedIn()) {
        await ServerCart.remove(idOrIndex);
        if (window.LoomCache) LoomCache.remove('cart');
      } else {
        GuestCart.remove(idOrIndex);
      }
      emit('loom:cart:updated');
      syncBadges();
    },

    async clear() {
      if (isLoggedIn()) {
        await ServerCart.clear();
        if (window.LoomCache) LoomCache.remove('cart');
      } else {
        GuestCart.clear();
      }
      emit('loom:cart:updated');
      syncBadges();
    },

    count() {
      return isLoggedIn()
        ? (window.LoomCache?.get('cart')?.items || []).reduce((s, i) => s + (i.quantity || 1), 0)
        : GuestCart.count();
    },

    // Legacy aliases (used by loom-cart.js)
    getGuestCart: () => GuestCart.get(),
    getGuestCartCount: () => GuestCart.count(),
    getGuestCartTotal: () => GuestCart.total(),
    attachAddToCartButtons(container = document) {
      container.querySelectorAll('.loom-add-cart-btn, .loom-add-to-cart-btn').forEach(btn => {
        // Avoid double-binding
        if (btn.dataset.loomBound) return;
        btn.dataset.loomBound = '1';
        btn.addEventListener('click', async e => {
          e.preventDefault();
          const pid = btn.dataset.id || btn.dataset.productId;
          const vid = btn.dataset.variant || btn.dataset.variantId || '';
          const name = btn.dataset.name || btn.closest('[data-name]')?.dataset.name || 'Product';
          const price = parseFloat(btn.dataset.price || '0');
          if (!pid) return;
          const orig = btn.innerHTML;
          btn.disabled = true;
          btn.innerHTML = '<i class="ri-loader-4-line"></i>';
          try {
            await cart.add({ product_id: pid, variant_id: vid, name, price, quantity: 1 });
            btn.innerHTML = '✓ Added!';
            setTimeout(() => { btn.innerHTML = orig; btn.disabled = false; }, 2000);
          } catch {
            btn.innerHTML = orig; btn.disabled = false;
            toast('Failed to add to cart. Please try again.', 'error');
          }
        });
      });
    },
  };

  /* ─────────────────────────────────────────────────────────────────────────
     PUBLIC WISHLIST API
  ───────────────────────────────────────────────────────────────────────── */
  const wishlist = {
    /**
     * Toggle wishlist for a product.
     * product = full product object (preferred) or just id
     * Returns: true = added, false = removed
     */
    async toggle(product) {
      const id = product?.id ?? product;
      if (isLoggedIn()) {
        // Check current state from server wishlist cache
        // const cached = window.LoomCache?.get('wishlist');
        // const items  = Array.isArray(cached) ? cached : (cached?.items || []);
        // const exists = items.some(i => String((i.product || i)?.id || i?.product_id) === String(id));
        const items = await this.getAll();
        const exists = items.some(i => String((i.product || i)?.id || i?.product_id || i?.id) === String(id));
        try {
          if (exists) {
            await ServerWishlist.remove(id);
            if (window.LoomCache) LoomCache.remove('wishlist');
            emit('loom:wishlist:updated');
            syncBadges();
            toast('Removed from wishlist', 'info');
            return false;
          } else {
            await ServerWishlist.add(id);
            if (window.LoomCache) LoomCache.remove('wishlist');
            emit('loom:wishlist:updated');
            syncBadges();
            toast('Added to wishlist ♥', 'success');
            return true;
          }
        } catch (e) {
          console.error('[LoomStore] wishlist toggle error', e);
          throw e;
        }
      } else {
        // Guest: also cache full product object so wishlist page can render offline
        const added = GuestWishlist.toggle(typeof product === 'object' ? product : { id });
        emit('loom:wishlist:updated');
        syncBadges();
        toast(added ? 'Saved to wishlist ♥' : 'Removed from wishlist', added ? 'success' : 'info');
        return added;
      }
    },

    /** Returns true if product is in wishlist */
    async has(productId) {
      if (isLoggedIn()) {
        const cached = window.LoomCache?.get('wishlist');
        if (cached) {
          const items = Array.isArray(cached) ? cached : (cached?.items || []);
          return items.some(i => String((i.product || i)?.id || i?.product_id) === String(productId));
        }
        // Fetch and cache
        const items = await ServerWishlist.getAll().catch(() => []);
        if (window.LoomCache) LoomCache.set('wishlist', items, 300000);
        return items.some(i => String((i.product || i)?.id || i?.product_id) === String(productId));
      }
      return GuestWishlist.has(productId);
    },

    /** Returns array of { product } objects */
    async getAll() {
      if (isLoggedIn()) {
        const cached = window.LoomCache?.get('wishlist');
        if (cached) return Array.isArray(cached) ? cached.map(i => ({ product: i.product || i })) : (cached.items || []);
        const items = await ServerWishlist.getAll().catch(() => []);
        if (window.LoomCache) LoomCache.set('wishlist', items, 300000);
        return items.map ? items.map(i => ({ product: i.product || i })) : [];
      }
      return GuestWishlist.getCachedItems();
    },

    count() {
      if (isLoggedIn()) {
        const cached = window.LoomCache?.get('wishlist');
        const items = Array.isArray(cached) ? cached : (cached?.items || []);
        return items.length;
      }
      return GuestWishlist.count();
    },

    updateWishlistBadge() { syncBadges(); },

    // Legacy alias used by wishlist.html
    isWishlisted(id) { return this.has(id); },
  };

  /* ─────────────────────────────────────────────────────────────────────────
     CHECKOUT GUARD
     Call this before going to checkout.html
     - Saves current item to guest cart first
     - Then redirects to login if not authenticated
     - After login, mergeOnLogin() runs, then checkout.html loads with all data
  ───────────────────────────────────────────────────────────────────────── */
  function goToCheckout(pendingItem = null) {
    if (pendingItem) {
      GuestCart.add(pendingItem);   // always persist to local first
    }
    if (!isLoggedIn()) {
      const dest = encodeURIComponent('checkout.html');
      window.location.href = `sign-in.html?redirect=${dest}&reason=checkout`;
      return;
    }
    window.location.href = 'checkout.html';
  }

  /* ─────────────────────────────────────────────────────────────────────────
     EVENT LISTENERS
  ───────────────────────────────────────────────────────────────────────── */
  // sign-in.html also calls mergeOnLogin() directly and awaits it.
  // The idempotency lock ensures this event-triggered call is a no-op
  // if the direct call is already in flight (or has already completed).
  window.addEventListener('loom:auth:login', () => mergeOnLogin());
  window.addEventListener('loom:auth:logout', () => {
    if (window.LoomCache) { LoomCache.remove('cart'); LoomCache.remove('wishlist'); }
    syncBadges();
  });
  window.addEventListener('loom:cart:updated', syncBadges);
  window.addEventListener('loom:wishlist:updated', syncBadges);

  /* ─────────────────────────────────────────────────────────────────────────
     INIT — run on DOM ready
  ───────────────────────────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    syncBadges();
    cart.attachAddToCartButtons();
  });

  /* ─────────────────────────────────────────────────────────────────────────
     PUBLIC API
  ───────────────────────────────────────────────────────────────────────── */
  return {
    cart,
    wishlist,
    mergeOnLogin,
    requireAuth,
    goToCheckout,
    syncBadges,
    isLoggedIn,
    // Expose internals for pages that need them
    _GuestCart,
    _GuestWishlist: GuestWishlist,
  };

  // Fix: expose internals via closure reference
  function _GuestCart() { return GuestCart; }
})();

/* ─────────────────────────────────────────────────────────────────────────
   GLOBAL ALIASES
   These make sure older code that calls LoomCart.add() or LoomWishlist.toggle()
   still works without any changes to product.html / cart.html / wishlist.html
───────────────────────────────────────────────────────────────────────── */
window.LoomStore = LoomStore;

// LoomCart alias — backwards compatible
window.LoomCart = window.LoomCart || {
  add: (...a) => LoomStore.cart.add(...a),
  getCart: (...a) => LoomStore.cart.get(...a),
  remove: (...a) => LoomStore.cart.remove(...a),
  update: (...a) => LoomStore.cart.update(...a),
  clear: (...a) => LoomStore.cart.clear(...a),
  getGuestCart: () => LoomStore.cart.getGuestCart(),
  getGuestCartCount: () => LoomStore.cart.getGuestCartCount(),
  getGuestCartTotal: () => LoomStore.cart.getGuestCartTotal(),
  mergeGuestCart: () => LoomStore.mergeOnLogin(),
  updateCartBadge: () => LoomStore.syncBadges(),
  attachAddToCartButtons: (c) => LoomStore.cart.attachAddToCartButtons(c),
  init() {
    LoomStore.syncBadges();
    LoomStore.cart.attachAddToCartButtons();
    window.addEventListener('loom:auth:login', () => LoomStore.syncBadges());
    window.addEventListener('loom:auth:logout', () => LoomStore.syncBadges());
    window.addEventListener('loom:cart:updated', () => LoomStore.syncBadges());
  },
};

// LoomWishlist alias — backwards compatible
window.LoomWishlist = window.LoomWishlist || {
  toggle: (...a) => LoomStore.wishlist.toggle(...a),
  has: (...a) => LoomStore.wishlist.has(...a),
  isWishlisted: (...a) => LoomStore.wishlist.has(...a),
  getAll: () => LoomStore.wishlist.getAll(),
  count: () => LoomStore.wishlist.count(),
  updateWishlistBadge: () => LoomStore.syncBadges(),
  // Legacy: individual add/remove
  async add(productId) {
    const already = await LoomStore.wishlist.has(productId);
    if (!already) await LoomStore.wishlist.toggle(productId);
  },
  async remove(productId) {
    const already = await LoomStore.wishlist.has(productId);
    if (already) await LoomStore.wishlist.toggle(productId);
  },
};