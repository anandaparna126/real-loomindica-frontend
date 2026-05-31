/**
 * Loom Indica — Product Detail Page Script
 * Handles gallery, variants, size selection, add to cart, reviews
 */

const LoomProduct = (() => {
  let product = null;
  let selectedVariant = { size: null, color: null };

  async function init() {
    const slug = LoomUtils.getParam('slug') || LoomUtils.getParam('id');
    if (!slug) { window.location.href = 'shop.html'; return; }

    showSkeleton();
    console.log('Fetching product details for slug:', slug);
    product = await LoomCache.fetchWithCache(
      `product_${slug}`,
      () => LoomAPI.Products.bySlug(slug),
      LoomCache.TTL.product_detail
    ).catch(() => null);

    if (!product) { showError(); return; }

    renderProduct();
    renderGallery();
    renderVariants();
    renderReviews();
    loadRelated();
    trackRecentlyViewed();
    initGallery();
  }

  // ─── RENDER PRODUCT ───────────────────────────────────────────────────────
  function renderProduct() {
    setEl('loom-product-name', product.name);
    setEl('loom-product-category', product.category);
    setEl('loom-product-price', LoomUtils.formatPrice(product.price));
    setEl('loom-product-sku', product.sku);
    setEl('loom-product-description', product.description);

    const mrpEl = document.getElementById('loom-product-mrp');
    if (mrpEl && product.mrp > product.price) {
      mrpEl.innerHTML = `<del>${LoomUtils.formatPrice(product.mrp)}</del>
        <span class="badge-sale ms-2">-${LoomUtils.discountPercent(product.mrp, product.price)}%</span>`;
      mrpEl.style.display = '';
    }

    // Rating
    const ratingEl = document.getElementById('loom-product-rating');
    if (ratingEl) ratingEl.innerHTML = LoomUtils.starRatingHTML(product.rating, product.review_count);

    // Stock
    const stockEl = document.getElementById('loom-product-stock');
    if (stockEl) {
      if (!product.is_in_stock) {
        stockEl.innerHTML = '<span class="text-danger"><i class="ri-close-circle-line"></i> Out of Stock</span>';
        document.getElementById('loom-add-to-cart-main')?.setAttribute('disabled', true);
      } else if (product.stock_quantity <= 5) {
        stockEl.innerHTML = `<span style="color:var(--loom-warning)"><i class="ri-alarm-warning-line"></i> Only ${product.stock_quantity} left!</span>`;
      } else {
        stockEl.innerHTML = '<span style="color:var(--loom-success)"><i class="ri-checkbox-circle-line"></i> In Stock</span>';
      }
    }

    // Meta
    document.title = `${product.name} — Loom Indica`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', LoomUtils.truncate(product.description, 150));

    // Fabric info
    if (product.fabric) setEl('loom-product-fabric', product.fabric);
    if (product.care_instructions) setEl('loom-product-care', product.care_instructions);
  }

  // ─── GALLERY ──────────────────────────────────────────────────────────────
  function renderGallery() {
    const images = product.images?.length ? product.images : [product.thumbnail];
    const mainEl = document.getElementById('loom-main-image');
    const thumbsEl = document.getElementById('loom-gallery-thumbs');

    if (mainEl && images[0]) {
      mainEl.src = images[0];
      mainEl.alt = product.name;
    }

    if (thumbsEl) {
      thumbsEl.innerHTML = images.map((img, i) => `
        <div class="swiper-slide">
          <img src="${img}" alt="${product.name} ${i + 1}" class="img-fluid loom-thumb-img ${i === 0 ? 'active' : ''}"
               onclick="LoomProduct.setMainImage('${img}', this)" loading="lazy">
        </div>`).join('');
    }
  }

  function setMainImage(src, thumbEl) {
    const mainEl = document.getElementById('loom-main-image');
    if (mainEl) { mainEl.src = src; mainEl.classList.add('fade-in'); setTimeout(() => mainEl.classList.remove('fade-in'), 300); }
    document.querySelectorAll('.loom-thumb-img').forEach(t => t.classList.remove('active'));
    thumbEl?.classList.add('active');
  }

  function initGallery() {
    // Zoom on hover
    const mainEl = document.getElementById('loom-main-image');
    const wrap   = document.getElementById('loom-main-image-wrap');
    if (!mainEl || !wrap) return;
    wrap.addEventListener('mousemove', e => {
      const rect = wrap.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      mainEl.style.transformOrigin = `${x}% ${y}%`;
      mainEl.style.transform = 'scale(2)';
    });
    wrap.addEventListener('mouseleave', () => { mainEl.style.transform = 'scale(1)'; });
  }

  // ─── VARIANTS ─────────────────────────────────────────────────────────────
  function renderVariants() {
    renderSizes();
    renderColors();
    bindAtcButton();
    bindQuantity();
    bindWishlist();
  }

  function renderSizes() {
    const el = document.getElementById('loom-size-options');
    if (!el || !product.sizes?.length) return;
    el.innerHTML = product.sizes.map(s => `
      <button class="size-btn" data-size="${s}" onclick="LoomProduct.selectSize('${s}', this)">${s}</button>`).join('');
  }

  function renderColors() {
    const el = document.getElementById('loom-color-options');
    if (!el || !product.colors?.length) return;
    el.innerHTML = product.colors.map(c => `
      <button class="color-swatch-btn" data-color="${c.name}" title="${c.name}"
              style="background:${c.hex}" onclick="LoomProduct.selectColor('${c.name}', this)">
      </button>`).join('');
    selectedVariant.color = product.colors[0]?.name || null;
    el.querySelector('.color-swatch-btn')?.classList.add('active');
  }

  function selectSize(size, btn) {
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedVariant.size = size;
    updateVariantPrice();
  }

  function selectColor(color, btn) {
    document.querySelectorAll('.color-swatch-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedVariant.color = color;
    updateVariantPrice();
  }

  function updateVariantPrice() {
    if (!product.variants?.length) return;
    const variant = product.variants.find(v =>
      (!selectedVariant.size  || v.size  === selectedVariant.size) &&
      (!selectedVariant.color || v.color === selectedVariant.color)
    );
    if (variant?.price) setEl('loom-product-price', LoomUtils.formatPrice(variant.price));
  }

  // ─── ADD TO CART ──────────────────────────────────────────────────────────
  function bindAtcButton() {
    const btn = document.getElementById('loom-add-to-cart-main');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (!selectedVariant.size && product.sizes?.length) {
        LoomUtils.showToast('Please select a size', 'warning'); return;
      }
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Adding...';
      try {
        const variant = product.variants?.find(v =>
          v.size  === selectedVariant.size &&
          v.color === selectedVariant.color
        );
        await LoomCart.add({
          product_id: product.id,
          variant_id: variant?.id || null,
          name: product.name,
          slug: product.slug,
          price: variant?.price || product.price,
          image: product.thumbnail,
          size: selectedVariant.size,
          color: selectedVariant.color,
          quantity: parseInt(document.getElementById('loom-qty-input')?.value || 1),
        });
      } catch {
        LoomUtils.showToast('Failed to add to cart', 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-shopping-cart-line me-2"></i>Add to Cart';
      }
    });
  }

  function bindQuantity() {
    document.getElementById('loom-qty-minus')?.addEventListener('click', () => {
      const inp = document.getElementById('loom-qty-input');
      if (inp && parseInt(inp.value) > 1) inp.value = parseInt(inp.value) - 1;
    });
    document.getElementById('loom-qty-plus')?.addEventListener('click', () => {
      const inp = document.getElementById('loom-qty-input');
      if (inp) inp.value = parseInt(inp.value) + 1;
    });
  }

  function bindWishlist() {
    const btn = document.getElementById('loom-product-wishlist-btn');
    if (!btn) return;
    LoomWishlist.isWishlisted(product.id).then(w => {
      btn.classList.toggle('active', w);
      updateWishlistBtnUI(btn, w);
    });
    btn.addEventListener('click', async () => {
      const added = await LoomWishlist.toggle(product.id);
      updateWishlistBtnUI(btn, added);
    });
  }

  function updateWishlistBtnUI(btn, wished) {
    btn.innerHTML = wished
      ? '<i class="ri-heart-fill me-2"></i>Wishlisted'
      : '<i class="ri-heart-line me-2"></i>Wishlist';
    btn.classList.toggle('active', wished);
  }

  // ─── REVIEWS ──────────────────────────────────────────────────────────────
  async function renderReviews() {
    const el = document.getElementById('loom-reviews-list');
    if (!el) return;
    const reviews = await LoomAPI.Reviews.forProduct(product.data.slug).catch(() => []);
    if (!reviews?.length) { el.innerHTML = '<p class="text-muted">No reviews yet. Be the first!</p>'; return; }
    el.innerHTML = reviews.map(r => `
      <div class="review-card border-bottom py-3">
        <div class="d-flex align-items-center gap-2 mb-1">
          <strong>${r.user_name}</strong>
          <span>${LoomUtils.starRatingHTML(r.rating)}</span>
          <small class="text-muted ms-auto">${LoomUtils.formatDate(r.created_at)}</small>
        </div>
        <p class="mb-0 text-muted">${r.comment}</p>
      </div>`).join('');

    // Review form
    document.getElementById('loom-review-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      if (!LoomAuth.isLoggedIn()) { LoomAuth.requireAuth(); return; }
      const rating  = parseInt(document.querySelector('.loom-star-rating.active')?.dataset.rating || 5);
      const comment = document.getElementById('loom-review-comment')?.value;
      try {
        await LoomAPI.Reviews.submit(product.slug, { rating, comment });
        LoomUtils.showToast('Review submitted! Thank you.', 'success');
        LoomCache.remove(`product_${product.slug}`);
        renderReviews();
      } catch { LoomUtils.showToast('Failed to submit review', 'error'); }
    });
  }

  // ─── RELATED ──────────────────────────────────────────────────────────────
  async function loadRelated() {
    const el = document.getElementById('loom-related-products');
    if (!el) return;
    el.innerHTML = LoomUtils.buildSkeletonCards(4);
    console.log('Fetching related products for slug:', product); 
    const products = await LoomAPI.Products.related(product.data.slug).catch(() => []);
    if (!products?.length) { el.closest('section')?.remove(); return; }
    el.innerHTML = (products || []).slice(0, 4).map(p =>
      `<div class="col-6 col-md-3">${LoomUtils.buildProductCard(p)}</div>`).join('');
    LoomCart.attachAddToCartButtons(el);
    LoomWishlist.attachWishlistButtons(el);
  }

  // ─── RECENTLY VIEWED ──────────────────────────────────────────────────────
  function trackRecentlyViewed() {
    const key = 'loom_recently_viewed';
    try {
      let list = JSON.parse(localStorage.getItem(key) || '[]');
      list = list.filter(i => i.id !== product.id);
      list.unshift({ id: product.id, name: product.name, slug: product.slug,
                     price: product.price, image: product.thumbnail });
      list = list.slice(0, 10);
      localStorage.setItem(key, JSON.stringify(list));
    } catch (_) {}
  }

  // ─── HELPERS ──────────────────────────────────────────────────────────────
  function setEl(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

  function showSkeleton() {
    const wrap = document.getElementById('loom-product-wrap');
    if (wrap) wrap.innerHTML = `
      <div class="col-lg-6"><div class="skeleton-img pulse" style="height:520px;border-radius:12px"></div></div>
      <div class="col-lg-6">${['','short','medium','','short'].map(c =>
        `<div class="skeleton-line ${c} pulse" style="margin:12px 0"></div>`).join('')}</div>`;
  }

  function showError() {
    const wrap = document.getElementById('loom-product-wrap');
    if (wrap) wrap.innerHTML = `
      <div class="col-12"><div class="loom-error-state">
        <i class="ri-alert-line"></i><p>Product not found</p>
        <a href="shop.html" class="btn btn-outline-primary btn-sm">Back to Shop</a>
      </div></div>`;
  }

  return { init, selectSize, selectColor, setMainImage };
})();

document.addEventListener('DOMContentLoaded', () => LoomProduct.init());
