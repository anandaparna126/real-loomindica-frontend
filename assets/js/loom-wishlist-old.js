/**
 * Loom Indica — Wishlist Manager
 * Guest wishlist (localStorage) + Server wishlist (API)
 */

const LoomWishlist = (() => {
  const GUEST_KEY = 'loom_guest_wishlist';

  // ─── GUEST WISHLIST ─────────────────────────────────────────────────────────
  function getGuestWishlist()    { try { return JSON.parse(localStorage.getItem(GUEST_KEY)) || []; } catch { return []; } }
  function saveGuestWishlist(ids){ localStorage.setItem(GUEST_KEY, JSON.stringify(ids)); }
  function isInGuestWishlist(id) { return getGuestWishlist().includes(String(id)); }

  function toggleGuestWishlist(id) {
    const list = getGuestWishlist();
    const idx = list.indexOf(String(id));
    if (idx >= 0) { list.splice(idx, 1); }
    else          { list.push(String(id)); }
    saveGuestWishlist(list);
    return idx < 0; // true = added
  }

  // ─── SERVER WISHLIST ────────────────────────────────────────────────────────
  async function getServerWishlist() {
    return LoomCache.fetchWithCache('wishlist', () => LoomAPI.Wishlist.get(), LoomCache.TTL.featured);
  }

  // ─── UNIFIED TOGGLE ────────────────────────────────────────────────────────
  async function toggle(productId) {
    if (LoomAuth.isLoggedIn()) {
      const list = await getServerWishlist();
      const exists = (list?.items || []).some(i => String(i.product_id) === String(productId));
      if (exists) {
        await LoomAPI.Wishlist.remove(productId);
        LoomUtils.showToast('Removed from wishlist', 'info');
      } else {
        await LoomAPI.Wishlist.add(productId);
        LoomUtils.showToast('Added to wishlist!', 'success');
      }
      LoomCache.remove('wishlist');
      return !exists;
    } else {
      const added = toggleGuestWishlist(productId);
      LoomUtils.showToast(added ? 'Added to wishlist!' : 'Removed from wishlist', added ? 'success' : 'info');
      return added;
    }
  }

  async function isWishlisted(productId) {
    if (LoomAuth.isLoggedIn()) {
      const list = await getServerWishlist();
      return (list?.items || []).some(i => String(i.product_id) === String(productId));
    }
    return isInGuestWishlist(productId);
  }

  // ─── UI HELPERS ─────────────────────────────────────────────────────────────
  function attachWishlistButtons(container = document) {
    container.querySelectorAll('.loom-wishlist-btn').forEach(btn => {
      const id = btn.dataset.id;
      if (!id) return;
      // Set initial state
      isWishlisted(id).then(wished => {
        btn.classList.toggle('active', wished);
        const icon = btn.querySelector('i');
        if (icon) icon.className = wished ? 'ri-heart-fill' : 'isax isax-heart';
      });
      btn.addEventListener('click', async e => {
        e.preventDefault();
        const added = await toggle(id);
        btn.classList.toggle('active', added);
        const icon = btn.querySelector('i');
        if (icon) icon.className = added ? 'ri-heart-fill' : 'isax isax-heart';
        updateWishlistBadge();
      });
    });
  }

  async function updateWishlistBadge() {
    let count = 0;
    if (LoomAuth.isLoggedIn()) {
      const list = await getServerWishlist().catch(() => null);
      count = (list?.items || []).length;
    } else {
      count = getGuestWishlist().length;
    }
    document.querySelectorAll('.loom-wishlist-count').forEach(el => {
      el.textContent = count;
      el.style.display = count > 0 ? '' : 'none';
    });
  }

  function init() {
    updateWishlistBadge();
    attachWishlistButtons();
  }

  return { toggle, isWishlisted, attachWishlistButtons, updateWishlistBadge, init };
})();

window.LoomWishlist = LoomWishlist;
document.addEventListener('DOMContentLoaded', () => LoomWishlist.init());
