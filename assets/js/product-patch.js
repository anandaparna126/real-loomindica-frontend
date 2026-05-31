/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Product Page Patch  (product-patch.js)
 *
 * HOW TO USE
 * ──────────
 * In product.html, replace the existing addToCart() and toggleWishlist()
 * functions (lines ~2395–2479) with this file's content.
 *
 * Also ensure the script load order at the bottom of product.html is:
 *   <script src="../assets/js/loom-cache.js"></script>
 *   <script src="../assets/js/loom-utils.js"></script>
 *   <script src="../assets/js/loom-api.js"></script>
 *   <script src="../assets/js/loom-store.js"></script>   ← NEW
 *   <script src="../assets/js/loom-auth.js"></script>
 *   <script src="../assets/js/loom-cart.js"></script>
 *   <script src="../assets/js/loom-wishlist.js"></script>
 * ═══════════════════════════════════════════════════════════════════════════
 */

/* ══════════════════════════════════════════════════════════════════════════
   ADD TO CART  (replaces the original addToCart function in product.html)
══════════════════════════════════════════════════════════════════════════ */
async function addToCart(buyNow = false) {
  // currentProduct, selectedVariant, selectedSize, selectedColor
  // are all set by the existing initVariants() / renderProduct() code above
  if (!currentProduct) return;

  /* ── Validate: variant selection required? ── */
  const variants = currentProduct.variants || [];
  if (variants.length > 0 && !selectedVariant) {
    loomToast('Please select a variant before adding to cart.', 'error');
    document.querySelector('.pd-variants-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  /* ── Build the cart item payload ── */
  const priceEl   = document.getElementById('pd-price-el');
  const titleEl   = document.getElementById('pd-name');
  const imgEl     = document.querySelector('.pd-gallery-main img');

  const payload = {
    product_id: currentProduct.id,
    variant_id: selectedVariant?.id || null,
    name:       currentProduct.name || (titleEl ? titleEl.textContent : 'Product'),
    price:      selectedVariant
                  ? parseFloat(selectedVariant.sale_price || selectedVariant.price)
                  : parseFloat(priceEl?.textContent?.replace(/[^0-9.]/g, '') || currentProduct.price || 0),
    image:      selectedVariant?.image || currentProduct.thumbnail || currentProduct.images?.[0] || imgEl?.src || '',
    slug:       currentProduct.slug || '',
    size:       selectedSize  || '',
    color:      selectedColor || selectedVariant?.variant_name || '',
    quantity:   1,
    craft:      currentProduct.product_type || currentProduct.category || '',
  };

  /* ── Disable the clicked button ── */
  const btnId  = buyNow ? 'pd-btn-buy' : 'pd-btn-atc';
  const btn    = document.getElementById(btnId);
  const sticky = document.getElementById('sticky-atc-btn');
  const orig   = btn?.innerHTML;
  if (btn) { btn.innerHTML = '<i class="ri-loader-4-line"></i> Adding…'; btn.disabled = true; }

  try {
    if (buyNow) {
      /* ── BUY NOW flow ──────────────────────────────────────────────
         1. Always persist to guest cart first (zero data loss)
         2. If logged in  → also add to server cart → go checkout
         3. If logged out → item is in localStorage → go to login
                            with ?redirect=checkout.html
                            loom-auth.js will call mergeOnLogin() on
                            successful login, then redirect to checkout
      ─────────────────────────────────────────────────────────────── */
      if (window.LoomStore) {
        LoomStore.goToCheckout(payload);   // handles both auth + guest paths
      } else {
        // Fallback without LoomStore
        if (window.LoomCart) await LoomCart.add(payload);
        if (window.LoomAuth && !LoomAuth.isLoggedIn()) {
          LoomAuth.requireAuth('checkout.html');
        } else {
          window.location.href = 'checkout.html';
        }
      }
      return; // navigation will happen, don't restore button

    } else {
      /* ── ADD TO CART flow ──────────────────────────────────────────
         Works for both guest and logged-in users transparently.
         LoomStore.cart.add() writes to localStorage for guests
         and to the API for authenticated users.
      ─────────────────────────────────────────────────────────────── */
      if (window.LoomStore) {
        await LoomStore.cart.add(payload);
      } else if (window.LoomCart) {
        await LoomCart.add(payload);
      } else if (window.LoomAPI) {
        await LoomAPI.Cart.add(payload);
      }

      /* ── Visual feedback ── */
      if (btn) {
        btn.innerHTML = '<i class="ri-check-line"></i> Added to Cart!';
        btn.style.background = 'var(--loom-success, #2a9b55)';
        setTimeout(() => {
          btn.innerHTML = orig;
          btn.disabled  = false;
          btn.style.background = '';
        }, 2200);
      }

      /* ── Offer to go to cart ── */
      loomToast(
        `<span>"${payload.name}" added! <a href="cart.html" style="color:var(--loom-accent-light,#f0bf3a);font-weight:700;margin-left:8px">View Cart →</a></span>`,
        'success',
        4000
      );
    }

  } catch (err) {
    console.error('[Product] addToCart error', err);
    loomToast('Could not add to cart. Please try again.', 'error');
    if (btn) { btn.innerHTML = orig; btn.disabled = false; btn.style.background = ''; }
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   WISHLIST TOGGLE  (replaces the original toggleWishlist in product.html)
══════════════════════════════════════════════════════════════════════════ */
let isWishlisted = false;

async function toggleWishlist() {
  if (!currentProduct) return;
  const btn = document.getElementById('pd-btn-wishlist');

  try {
    let added;
    if (window.LoomStore) {
      // Pass the full product object so guest wishlist can cache it for offline display
      added = await LoomStore.wishlist.toggle(currentProduct);
    } else if (window.LoomWishlist) {
      added = await LoomWishlist.toggle(currentProduct.id);
    } else if (window.LoomAPI) {
      if (isWishlisted) {
        await LoomAPI.Wishlist.remove(currentProduct.id);
        added = false;
      } else {
        await LoomAPI.Wishlist.add(currentProduct.id);
        added = true;
      }
    }

    isWishlisted = added;
    if (btn) {
      btn.classList.toggle('active', added);
      btn.innerHTML = added ? '<i class="ri-heart-fill"></i>' : '<i class="ri-heart-line"></i>';
      btn.title = added ? 'Remove from Wishlist' : 'Add to Wishlist';
    }

    // No need to toast — LoomStore.wishlist.toggle() already toasts

  } catch (err) {
    console.error('[Product] wishlist toggle error', err);
    // If the error is auth-related, store was guest-added, just show info
    if (!window.LoomStore && window.LoomAuth && !LoomAuth.isLoggedIn()) {
      loomToast('Sign in to sync your wishlist across devices', 'info');
    }
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   INIT WISHLIST STATE  (called inside initProductPage after product loads)
   Replaces the block that was inline in initProductPage()
══════════════════════════════════════════════════════════════════════════ */
async function initWishlistState(productId) {
  const btn = document.getElementById('pd-btn-wishlist');
  if (!btn || !productId) return;
  try {
    if (window.LoomStore) {
      isWishlisted = await LoomStore.wishlist.has(productId);
    } else if (window.LoomWishlist) {
      isWishlisted = await LoomWishlist.has(productId);
    }
    if (isWishlisted) {
      btn.classList.add('active');
      btn.innerHTML = '<i class="ri-heart-fill"></i>';
    }
  } catch (e) {
    console.warn('[Product] initWishlistState error', e);
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   WIRE UP BUTTONS (called once DOM is ready and product is rendered)
══════════════════════════════════════════════════════════════════════════ */
document.getElementById('pd-btn-atc')?.addEventListener('click',     () => addToCart(false));
document.getElementById('pd-btn-buy')?.addEventListener('click',     () => addToCart(true));
document.getElementById('sticky-atc-btn')?.addEventListener('click', () => addToCart(false));
document.getElementById('pd-btn-wishlist')?.addEventListener('click', toggleWishlist);

/* ══════════════════════════════════════════════════════════════════════════
   UPDATED initProductPage SNIPPET
   Copy this over the existing initProductPage() call in product.html

async function initProductPage() {
  const slug = new URLSearchParams(location.search).get('slug');
  let productData = null;
  try {
    if (window.LoomAPI && slug) {
      const res = await LoomAPI.Products.bySlug(slug);
      productData = res?.data || res;
    }
    if (!productData) throw new Error('no data');
  } catch {
    productData = MOCK_PRODUCT;
  }
  renderProduct(productData);

  // ← CHANGED: use the new unified initWishlistState
  await initWishlistState(productData.id);

  // ... rest of your existing initProductPage code unchanged ...
}
══════════════════════════════════════════════════════════════════════════ */