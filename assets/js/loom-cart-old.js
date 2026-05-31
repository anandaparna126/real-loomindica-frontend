/**
 * Loom Indica — Cart Manager
 * Guest cart (localStorage) + Server cart (API) with merge on login
 */

const LoomCart = (() => {
  const GUEST_CART_KEY = 'loom_guest_cart';

  // ─── GUEST CART (localStorage) ─────────────────────────────────────────────
  function getGuestCart() {
    try { return JSON.parse(localStorage.getItem(GUEST_CART_KEY)) || []; }
    catch { return []; }
  }

  function saveGuestCart(items) {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    dispatchCartUpdate();
  }

  function addToGuestCart(item) {
    // item: { product_id, name, slug, price, image, size, color, quantity, variant_id }
    const cart = getGuestCart();
    const existIdx = cart.findIndex(
      i => i.product_id === item.product_id && i.size === item.size && i.color === item.color
    );
    if (existIdx >= 0) {
      cart[existIdx].quantity += item.quantity || 1;
    } else {
      cart.push({ ...item, quantity: item.quantity || 1 });
    }
    saveGuestCart(cart);
    return cart;
  }

  function updateGuestCartItem(index, quantity) {
    const cart = getGuestCart();
    if (quantity <= 0) { cart.splice(index, 1); }
    else { cart[index].quantity = quantity; }
    saveGuestCart(cart);
    return cart;
  }

  function removeFromGuestCart(index) {
    const cart = getGuestCart();
    cart.splice(index, 1);
    saveGuestCart(cart);
    return cart;
  }

  function clearGuestCart() {
    localStorage.removeItem(GUEST_CART_KEY);
    dispatchCartUpdate();
  }

  function getGuestCartCount() {
    return getGuestCart().reduce((sum, i) => sum + i.quantity, 0);
  }

  function getGuestCartTotal() {
    return getGuestCart().reduce((sum, i) => sum + (i.price * i.quantity), 0);
  }

  // ─── SERVER CART (API — logged in) ─────────────────────────────────────────
  async function getServerCart() {
    const data = await LoomAPI.Cart.get();
    return data || { items: [], total: 0, coupon: null };
  }

  async function addToServerCart(item) {
    return await LoomAPI.Cart.add({
      product_id: item.product_id,
      variant_id: item.variant_id || null,
      quantity:   item.quantity || 1,
      size:       item.size || null,
      color:      item.color || null,
    });
  }

  async function removeFromServerCart(itemId) {
    return await LoomAPI.Cart.remove(itemId);
  }

  async function updateServerCartItem(itemId, quantity) {
    return await LoomAPI.Cart.update(itemId, { quantity });
  }

  // ─── MERGE: Guest Cart → Server on Login ───────────────────────────────────
  async function mergeGuestCart() {
    const guestItems = getGuestCart();
    if (!guestItems.length) return;
    try {
      for (const item of guestItems) {
        await addToServerCart(item);
      }
      clearGuestCart();
      LoomUtils.showToast('Your cart has been saved!', 'info');
    } catch (e) {
      console.error('[LoomCart] Merge failed:', e);
    }
  }

  // ─── UNIFIED API (auto-detects auth state) ─────────────────────────────────
  async function add(item) {
    if (LoomAuth.isLoggedIn()) {
      await addToServerCart(item);
      LoomCache.remove('cart');
    } else {
      addToGuestCart(item);
    }
    updateCartBadge();
    LoomUtils.showToast(`"${item.name}" added to cart!`, 'success');
  }

  async function getCart() {
    if (LoomAuth.isLoggedIn()) {
      return LoomCache.fetchWithCache('cart', getServerCart, 60 * 1000);
    }
    return { items: getGuestCart(), total: getGuestCartTotal(), coupon: null };
  }

  async function remove(itemIdOrIndex) {
    if (LoomAuth.isLoggedIn()) {
      await removeFromServerCart(itemIdOrIndex);
      LoomCache.remove('cart');
    } else {
      removeFromGuestCart(itemIdOrIndex);
    }
    updateCartBadge();
  }

  async function update(itemIdOrIndex, quantity) {
    if (LoomAuth.isLoggedIn()) {
      await updateServerCartItem(itemIdOrIndex, quantity);
      LoomCache.remove('cart');
    } else {
      updateGuestCartItem(itemIdOrIndex, quantity);
    }
    updateCartBadge();
  }

  async function clear() {
    if (LoomAuth.isLoggedIn()) {
      await LoomAPI.Cart.clear();
      LoomCache.remove('cart');
    } else {
      clearGuestCart();
    }
    updateCartBadge();
  }

  // ─── CART COUNT BADGE ──────────────────────────────────────────────────────
  async function updateCartBadge() {
    let count = 0;
    if (LoomAuth.isLoggedIn()) {
      const cart = LoomCache.get('cart');
      count = cart ? (cart.items || []).reduce((s, i) => s + i.quantity, 0) : 0;
    } else {
      count = getGuestCartCount();
    }
    document.querySelectorAll('.loom-cart-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? '' : 'none';
    });
  }

  // ─── ADD TO CART BUTTON HANDLER ────────────────────────────────────────────
  function attachAddToCartButtons(container = document) {
    container.querySelectorAll('.loom-add-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.preventDefault();
        const productId = btn.dataset.id;
        if (!productId) return;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
        try {
          // Minimal info for guest cart — product page fills all details
          const item = {
            product_id: productId,
            name: btn.closest('.product-box')?.querySelector('.product-name')?.textContent || 'Product',
            price: parseFloat(btn.closest('.product-box')?.querySelector('.price')?.dataset.raw || 0),
            image: btn.closest('.product-box')?.querySelector('img')?.src || '',
            quantity: 1,
          };
          await add(item);
        } catch (e) {
          LoomUtils.showToast('Failed to add to cart. Try again.', 'error');
        } finally {
          btn.disabled = false;
          btn.innerHTML = 'Add to Cart <i class="isax isax-shopping-cart"></i>';
        }
      });
    });
  }

  function dispatchCartUpdate() {
    window.dispatchEvent(new CustomEvent('loom:cart:updated'));
  }

  // ─── INIT ──────────────────────────────────────────────────────────────────
  function init() {
    updateCartBadge();
    attachAddToCartButtons();
    window.addEventListener('loom:auth:login',  () => updateCartBadge());
    window.addEventListener('loom:auth:logout', () => updateCartBadge());
    window.addEventListener('loom:cart:updated',() => updateCartBadge());
  }

  return {
    add, getCart, remove, update, clear,
    getGuestCart, getGuestCartCount, getGuestCartTotal,
    mergeGuestCart, updateCartBadge, attachAddToCartButtons, init,
  };
})();

window.LoomCart = LoomCart;
document.addEventListener('DOMContentLoaded', () => LoomCart.init());
