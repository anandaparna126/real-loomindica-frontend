/**
 * Loom Indica — Homepage Script
 * Loads all dynamic content from API: banners, categories,
 * new arrivals, best sellers, collections, blogs
 */

document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([
    loadBanners(),
    loadCategories(),
    loadNewArrivals(),
    loadBestSellers(),
    loadCollection(),
    loadBlogs(),
  ]);
  bindNewsletter();
});

// ─── HERO BANNERS ───────────────────────────────────────────────────────────
async function loadBanners() {
  const slider = document.getElementById('loom-hero-slider');
  if (!slider) return;

  const banners = await LoomCache.fetchWithCache(
    'banners_hero',
    () => LoomAPI.Banners.hero(),
    LoomCache.TTL.banners
  ).catch(() => null);

  if (!banners?.length) {
    // Fallback: keep existing static slide, just show it
    return;
  }

  slider.innerHTML = banners.map(b => `
    <div class="swiper-slide">
      <div class="hero-slide" style="background-image:url('${b.image}')">
        <div class="container">
          <div class="hero-content">
            ${b.tag ? `<span class="hero-tag">${b.tag}</span>` : ''}
            <h1>${b.title}</h1>
            <p class="hero-desc">${b.subtitle || ''}</p>
            ${b.link ? `<a href="${b.link}" class="btn btn-cart mt-3">${b.cta_text || 'Shop Now'}</a>` : ''}
          </div>
        </div>
      </div>
    </div>`).join('');

  // Reinit Swiper if already instantiated
  if (window.heroSwiper) window.heroSwiper.update();
}

// ─── CATEGORIES ─────────────────────────────────────────────────────────────
async function loadCategories() {
  const grid = document.getElementById('loom-categories-grid');
  if (!grid) return;

  grid.innerHTML = LoomUtils.buildSkeletonCards(6);

  const cats = await LoomCache.fetchWithCache(
    'categories_featured',
    () => LoomAPI.Categories.featured(),
    LoomCache.TTL.categories
  ).catch(() => null);

  console.log('Featured categories data:', cats);
  if (!cats?.length) { LoomUtils.renderEmpty(grid, 'No categories found', 'ri-layout-grid-line'); return; }

  grid.innerHTML = cats.slice(0, 6).map(c => `
    <div class="col-6 col-sm-4 col-lg-2">
      <a href="shop.html?category=${c.slug}" class="category-box d-block text-center">
        <div class="img-wrap rounded-3 overflow-hidden mb-2"
             style="aspect-ratio:1/1;background:#F0EBE3;">
          <img src="${c.image || '../assets/images/placeholder-cat.jpg'}"
               alt="${c.name}" class="img-fluid h-100 w-100 object-fit-cover" loading="lazy">
        </div>
        <h6 class="mb-0">${c.name}</h6>
        ${c.product_count ? `<small class="text-muted">${c.product_count} items</small>` : ''}
      </a>
    </div>`).join('');
}

// ─── NEW ARRIVALS ────────────────────────────────────────────────────────────
async function loadNewArrivals() {
  const wrap = document.getElementById('loom-new-arrivals');
  if (!wrap) return;

  wrap.innerHTML = LoomUtils.buildSkeletonCards(4);

  const data = await LoomCache.fetchWithCache(
    'new_arrivals',
    () => LoomAPI.Products.newArrivals(8),
    LoomCache.TTL.new_arrivals
  ).catch(() => null);
   console.log('New Arrivals data:', data);

  // const products = data?.results || data || data?.data || [];
  const products = data?.data || [];
   console.log('New Arrivals products:', products);
  if (!products.length) { LoomUtils.renderEmpty(wrap, 'No new arrivals yet'); return; }

  wrap.innerHTML = products.map(p => LoomUtils.buildProductCard(p)).join('');
  LoomCart.attachAddToCartButtons(wrap);
  LoomWishlist.attachWishlistButtons(wrap);
  initTooltips(wrap);
}

// ─── BEST SELLERS ────────────────────────────────────────────────────────────
async function loadBestSellers() {
  const wrap = document.getElementById('loom-best-sellers');
  if (!wrap) return;

  wrap.innerHTML = LoomUtils.buildSkeletonCards(4);

  const data = await LoomCache.fetchWithCache(
    'best_sellers',
    () => LoomAPI.Products.selling(8),
    LoomCache.TTL.featured
  ).catch(() => null);

  const products = data?.results || data || [];

  if (!products.length) { LoomUtils.renderEmpty(wrap, 'No products found'); return; }

  wrap.innerHTML = products.map(p => LoomUtils.buildProductCard(p)).join('');
  LoomCart.attachAddToCartButtons(wrap);
  LoomWishlist.attachWishlistButtons(wrap);
  initTooltips(wrap);
}

// ─── LOOM COLLECTION ─────────────────────────────────────────────────────────
async function loadCollection() {
  const wrap = document.getElementById('loom-collection');
  if (!wrap) return;

  wrap.innerHTML = LoomUtils.buildSkeletonCards(4);

  const data = await LoomCache.fetchWithCache(
    'loom_collection',
    () => LoomAPI.Products.list({ collection: 'signature', limit: 8 }),
    LoomCache.TTL.featured
  ).catch(() => null);

  const products = data?.results || data || [];

  if (!products.length) { LoomUtils.renderEmpty(wrap, 'Collection coming soon'); return; }

  wrap.innerHTML = products.map(p => LoomUtils.buildProductCard(p)).join('');
  LoomCart.attachAddToCartButtons(wrap);
  LoomWishlist.attachWishlistButtons(wrap);
  initTooltips(wrap);
}

// ─── BLOGS ──────────────────────────────────────────────────────────────────
async function loadBlogs() {
  const wrap = document.getElementById('loom-blogs');
  if (!wrap) return;

  const blogs = await LoomCache.fetchWithCache(
    'blogs_recent',
    () => LoomAPI.Blogs.recent(3),
    LoomCache.TTL.blogs
  ).catch(() => null);

  const list = blogs?.results || blogs || [];
  if (!list.length) { wrap.closest('.blog-section')?.remove(); return; }

  wrap.innerHTML = list.map(b => `
    <div class="col-md-4">
      <article class="blog-card rounded-3 overflow-hidden shadow-sm bg-white h-100">
        <a href="blog-detail.html?slug=${b.slug}">
          <img src="${b.thumbnail || b.image || '../assets/images/placeholder-blog.jpg'}"
               alt="${b.title}" class="img-fluid w-100" style="height:220px;object-fit:cover" loading="lazy">
        </a>
        <div class="p-4">
          ${b.category ? `<span class="section-subtitle d-block mb-2">${b.category}</span>` : ''}
          <h5 class="mb-2" style="font-family:var(--font-heading);font-size:1.15rem">
            <a href="blog-detail.html?slug=${b.slug}" class="text-decoration-none" style="color:var(--loom-text)">
              ${LoomUtils.truncate(b.title, 70)}
            </a>
          </h5>
          <p class="text-muted small mb-3">${LoomUtils.truncate(b.excerpt || b.description, 100)}</p>
          <small class="text-muted">${LoomUtils.formatDate(b.published_at || b.created_at)}</small>
        </div>
      </article>
    </div>`).join('');
}

// ─── NEWSLETTER ──────────────────────────────────────────────────────────────
function bindNewsletter() {
  const form = document.getElementById('loom-newsletter-form');
  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.querySelector('input[type="email"]')?.value?.trim();
    if (!email) return;
    const btn = form.querySelector('button[type="submit"]');
    const origText = btn.textContent;
    btn.disabled = true; btn.textContent = '...';
    try {
      await LoomAPI.Newsletter.subscribe(email);
      LoomUtils.showToast('Thank you for subscribing! 🎉', 'success');
      form.reset();
    } catch {
      LoomUtils.showToast('Subscription failed. Please try again.', 'error');
    } finally {
      btn.disabled = false; btn.textContent = origText;
    }
  });
}

// ─── TOOLTIPS ────────────────────────────────────────────────────────────────
function initTooltips(container = document) {
  container.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(el => {
    bootstrap?.Tooltip && new bootstrap.Tooltip(el);
  });
}
