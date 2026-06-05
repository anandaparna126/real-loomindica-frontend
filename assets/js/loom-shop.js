/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Shop Page Controller  (loom-shop.js)
 * Version 2.0
 *
 * Features
 * ─────────
 *  • Dynamic category sidebar (from API)
 *  • URL ↔ filter state sync (browser back/forward works)
 *  • Active filter tags with individual remove + Clear All
 *  • Filters: category, subcategory, fabric, size, price range, search, sort
 *  • Grid / List view toggle (persisted in localStorage)
 *  • Infinite scroll (IntersectionObserver) with Load More fallback
 *  • Per-card Add to Cart via LoomStore.cart / LoomCart
 *  • Per-card Wishlist toggle via LoomStore.wishlist / LoomWishlist
 *  • Graceful mock-data fallback when API is unreachable
 *  • Hero title and breadcrumb update on filter change
 *  • Debounced search input
 *  • Mobile filter drawer integration
 *
 * Load order:
 *   loom-cache.js → loom-api.js → loom-store.js → loom-auth.js
 *   → loom-cart.js → loom-wishlist.js → loom-shop.js
 * ═══════════════════════════════════════════════════════════════════════════
 */

const LoomShop = (() => {
  'use strict';

  /* ──────────────────────────────────────────────────────────────────────────
     STATE
  ────────────────────────────────────────────────────────────────────────── */
  const state = {
    page:    1,
    limit:   12,
    total:   0,
    sort:    'newest',
    filters: {},   // { category, sub, fabric, size, min_price, max_price, search }
    loading: false,
    hasMore: false,
  };

  /* ──────────────────────────────────────────────────────────────────────────
     HELPERS
  ────────────────────────────────────────────────────────────────────────── */
  const inr = n => n != null ? '₹' + Number(n).toLocaleString('en-IN') : '';

  function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  function fmt(str) {
    if (!str) return '';
    return str.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  function loomToast(msg, type = 'default') {
    const c = document.getElementById('loom-toast-container');
    if (!c) return;
    const el = document.createElement('div');
    el.className = 'loom-toast ' + type;
    el.innerHTML = `<i class="ri-${type === 'success' ? 'checkbox-circle' : type === 'error' ? 'close-circle' : 'information'}-line"></i> ${msg}`;
    c.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ──────────────────────────────────────────────────────────────────────────
     MOCK DATA  (fallback when API is unreachable)
  ────────────────────────────────────────────────────────────────────────── */
  const MOCK_PRODUCTS = [
    // { id:1,  slug:'ajrakh-cotton-saree',    name:'Ajrakh Handblock Cotton Saree',      product_type:'Saree',  category:'Saree',  price:2499, mrp:3200, is_new:true,  is_sale:false, rating:4.8, review_count:24, thumbnail:'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=70' },
    // { id:2,  slug:'chanderi-silk-dupatta',  name:'Chanderi Silk Handwoven Dupatta',    product_type:'Fabric', category:'Fabric', price:1899, mrp:2400, is_new:false, is_sale:true,  rating:4.6, review_count:18, thumbnail:'https://images.unsplash.com/photo-1583391733956-6c78276477e0?w=400&q=70' },
    // { id:3,  slug:'maheshwari-silk-saree',  name:'Maheshwari Silk Handloom Saree',     product_type:'Saree',  category:'Saree',  price:4200, mrp:5500, is_new:true,  is_sale:false, rating:4.9, review_count:42, thumbnail:'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=400&q=70' },
    // { id:4,  slug:'bagru-block-cotton',     name:'Bagru Block Printed Cotton Fabric',  product_type:'Fabric', category:'Fabric', price:890,  mrp:null, is_new:true,  is_sale:false, rating:4.5, review_count:11, thumbnail:'https://images.unsplash.com/photo-1595515106969-1ce5df4b82e0?w=400&q=70' },
    // { id:5,  slug:'ikat-cotton-saree',      name:'Ikkat Cotton Handwoven Saree',       product_type:'Saree',  category:'Saree',  price:3100, mrp:3800, is_new:false, is_sale:false, rating:4.7, review_count:33, thumbnail:'https://images.unsplash.com/photo-1503342394128-c104d54dba01?w=400&q=70' },
    // { id:6,  slug:'kota-doria-saree',       name:'Kota Doria Handblock Print Saree',   product_type:'Saree',  category:'Saree',  price:2800, mrp:null, is_new:false, is_sale:false, rating:4.4, review_count:9,  thumbnail:'https://images.unsplash.com/photo-1567013127542-490d757e6349?w=400&q=70' },
    // { id:7,  slug:'pintuck-fabric',         name:'Pintuck Cotton Craft Fabric',        product_type:'Fabric', category:'Fabric', price:650,  mrp:null, is_new:true,  is_sale:false, rating:4.3, review_count:7,  thumbnail:'https://images.unsplash.com/photo-1524117074681-31bd4de22ad3?w=400&q=70' },
    // { id:8,  slug:'ghicha-silk-saree',      name:'Ghicha Silk Handwoven Saree',        product_type:'Saree',  category:'Saree',  price:5600, mrp:7000, is_new:false, is_sale:true,  rating:4.9, review_count:56, thumbnail:'https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=400&q=70' },
    // { id:9,  slug:'linen-fabric',           name:'Handloom Linen Fabric',              product_type:'Fabric', category:'Fabric', price:750,  mrp:950,  is_new:false, is_sale:true,  rating:4.4, review_count:14, thumbnail:'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?w=400&q=70' },
    // { id:10, slug:'bagh-print-saree',       name:'Bagh Block Print Cotton Saree',      product_type:'Saree',  category:'Saree',  price:2199, mrp:2800, is_new:false, is_sale:false, rating:4.6, review_count:21, thumbnail:'https://images.unsplash.com/photo-1524117074681-31bd4de22ad3?w=400&q=70' },
    // { id:11, slug:'khadi-cotton',           name:'Handspun Khadi Cotton Fabric',       product_type:'Fabric', category:'Fabric', price:580,  mrp:null, is_new:true,  is_sale:false, rating:4.2, review_count:5,  thumbnail:'https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=400&q=70' },
    // { id:12, slug:'sanganeri-saree',        name:'Sanganeri Block Print Silk Saree',   product_type:'Saree',  category:'Saree',  price:3400, mrp:4200, is_new:false, is_sale:true,  rating:4.7, review_count:29, thumbnail:'https://images.unsplash.com/photo-1567013127542-490d757e6349?w=400&q=70' },
  ];

  const MOCK_CATS = [
    // { id:1, name:'Saree', slug:'saree', product_count:80,
    //   subcategories:[
    //     { name:'Handblock', slug:'handblock', children:[{name:'Ajrakh',slug:'ajrakh'},{name:'Bagh',slug:'bagh'},{name:'Batik',slug:'batik'},{name:'Sanganeri',slug:'sanganeri'}] },
    //     { name:'Handloom', slug:'handloom-saree', children:[{name:'Chanderi Silk',slug:'chanderi-silk'},{name:'Maheshwari',slug:'maheshwari'},{name:'Ikkat',slug:'ikkat'},{name:'Ghicha Silk',slug:'ghicha-silk'}] },
    //     { name:'HandCraft', slug:'handcraft', children:[{name:'Chanderi Applique',slug:'chanderi-applique'},{name:'Multicotton Handpair',slug:'multicotton-handpair'}] },
    //   ]
    // },
    // { id:2, name:'Fabric', slug:'fabric', product_count:55,
    //   subcategories:[
    //     { name:'Block Print', slug:'block-print', children:[{name:'Ajrakh',slug:'ajrakh-fabric'},{name:'Bagh',slug:'bagh-fabric'},{name:'Bagru',slug:'bagru'},{name:'Sanganeri',slug:'sanganeri-fabric'}] },
    //     { name:'Handloom', slug:'handloom-fabric', children:[{name:'Khadi',slug:'khadi'},{name:'Linen',slug:'linen'},{name:'Ikkat Cotton',slug:'ikkat-cotton'}] },
    //     { name:'Craft', slug:'craft-fabric', children:[{name:'Pintuck',slug:'pintuck'},{name:'Embroidery',slug:'embroidery'},{name:'Hakoba',slug:'hakoba'}] },
    //   ]
    // },
  ];

  /* ──────────────────────────────────────────────────────────────────────────
     URL SYNC
  ────────────────────────────────────────────────────────────────────────── */
  function readUrlParams() {
    const p = new URLSearchParams(location.search);
    state.filters = {};
    if (p.get('category'))  state.filters.category  = p.get('category');
    if (p.get('sub'))       state.filters.sub        = p.get('sub');
    if (p.get('fabric'))    state.filters.fabric     = p.get('fabric');
    if (p.get('size'))      state.filters.size       = p.get('size');
    if (p.get('min_price')) state.filters.min_price  = p.get('min_price');
    if (p.get('max_price')) state.filters.max_price  = p.get('max_price');
    if (p.get('is_sale'))   state.filters.is_sale    = 'true';
    if (p.get('collection')) state.filters.collection = p.get('collection');
    if (p.get('search'))    state.filters.search     = p.get('search');
    if (p.get('sort'))      state.sort               = p.get('sort');
  }

  function updateUrl() {
    const p = new URLSearchParams();
    Object.entries(state.filters).forEach(([k, v]) => { if (v) p.set(k, v); });
    if (state.sort && state.sort !== 'newest') p.set('sort', state.sort);
    const str = p.toString();
    history.replaceState({}, '', str ? '?' + str : location.pathname);
  }

  /* ──────────────────────────────────────────────────────────────────────────
     PAGE HEADING / BREADCRUMB
  ────────────────────────────────────────────────────────────────────────── */
  function updateHeadings() {
    const f = state.filters;
    let title = 'All Products';
    let sub   = 'Authentic handwoven Indian clothing, direct from the artisan';
    console.log("Updating headings with filters:", f);
    if (f.is_sale)      { title = 'Sale Items'; sub = 'Best deals on handwoven Indian clothing'; }
    else if (f.search)  { title = `"${f.search}"`; sub = `Search results for "${f.search}"`; }
    else if (f.sub)     { title = fmt(f.sub); sub = `Explore our ${fmt(f.sub)} collection`; }
    else if (f.category){ title = fmt(f.category); sub = `Explore our ${fmt(f.category)} collection`; }
    else if (f.fabric)  { title = fmt(f.fabric) + ' Fabrics'; sub = `All ${fmt(f.fabric)} products`; }
    else if (f.collection){ title = fmt(f.collection) + ' Collection'; sub = `Curated ${fmt(f.collection)} edit`; }
    else if (f.sort === 'newest') { title = 'New Arrivals'; sub = 'Fresh off the loom'; }

    const heroTitle = document.getElementById('shop-hero-title');
    const heroSub   = document.getElementById('shop-hero-sub');
    const pageTitle = document.getElementById('shop-page-title');
    const bcShop    = document.getElementById('bc-shop');

    if (heroTitle) heroTitle.textContent = title;
    if (heroSub)   heroSub.textContent   = sub;
    if (pageTitle) pageTitle.textContent = `${title} — Loom Indica`;
    if (bcShop)    bcShop.textContent    = title;
  }

  /* ──────────────────────────────────────────────────────────────────────────
     ACTIVE FILTER TAGS
  ────────────────────────────────────────────────────────────────────────── */
  const FILTER_LABELS = {
    category:  (v) => `Category: ${fmt(v)}`,
    sub:       (v) => `Type: ${fmt(v)}`,
    fabric:    (v) => `Fabric: ${fmt(v)}`,
    size:      (v) => `Size: ${v}`,
    min_price: (v) => `Min: ₹${v}`,
    max_price: (v) => `Max: ₹${v}`,
    is_sale:   ()  => 'On Sale',
    collection:(v) => `Collection: ${fmt(v)}`,
    search:    (v) => `Search: "${v}"`,
  };

  function renderFilterTags() {
    const bar = document.getElementById('active-filters-bar');
    if (!bar) return;
    const entries = Object.entries(state.filters).filter(([,v]) => v);
    if (!entries.length) { bar.innerHTML = ''; updateActiveCount(0); return; }
    updateActiveCount(entries.length);
    bar.innerHTML = `<span class="filter-tag-label">Filters:</span>` +
      entries.map(([k, v]) => `
        <span class="filter-tag">
          ${FILTER_LABELS[k] ? FILTER_LABELS[k](v) : `${k}: ${v}`}
          <button class="filter-tag-remove" data-key="${k}" title="Remove filter">
            <i class="ri-close-line"></i>
          </button>
        </span>`).join('') +
      `<button class="clear-all-btn" onclick="LoomShop.clearAllFilters()">Clear All</button>`;

    bar.querySelectorAll('.filter-tag-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        delete state.filters[btn.dataset.key];
        applyFilters();
      });
    });
  }

  function updateActiveCount(n) {
    const el = document.getElementById('active-filter-count');
    if (!el) return;
    el.style.display = n > 0 ? 'inline-block' : 'none';
    el.textContent = n;
  }

  /* ──────────────────────────────────────────────────────────────────────────
     PRODUCT CARD BUILDER
  ────────────────────────────────────────────────────────────────────────── */
  function buildProductCard(p) {
    const price   = parseFloat(p.sale_price || p.price || 0);
    const mrp     = parseFloat(p.mrp || p.old_price || 0);
    const disc    = mrp && mrp > price ? Math.round((1 - price/mrp)*100) : 0;
    const img     = p.thumbnail || p.image || 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=60';
    const rating  = p.rating ? '★'.repeat(Math.round(p.rating)) + '☆'.repeat(5 - Math.round(p.rating)) : '';

    const badges = [
      p.is_new      ? '<span class="sp-badge sp-badge--new">New</span>' : '',
      p.is_sale     ? '<span class="sp-badge sp-badge--sale">Sale</span>' : '',
      p.is_trending ? '<span class="sp-badge sp-badge--trending">Trending</span>' : '',
    ].join('');

    return `
    <div class="shop-product-card" data-id="${p.id}" data-slug="${p.slug}">
      <div class="sp-img">
        <a href="product.html?slug=${p.slug}">
          <img src="${p.image || p.thumbnail || p.image_url || ''}" alt="${p.name}" loading="lazy"
               onerror="this.src='https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=300&q=50'">
        </a>
        <div class="sp-badges">${badges}</div>
        <button class="sp-wishlist loom-wishlist-btn" 
                data-id="${p.id ||''}"
                data-slug="${p.slug||''}"
                data-name="${p.name||''}"
                data-price="${p.sale_price || p.price || 0}"
                data-image="${p.image || p.thumbnail || p.image_url || ''}"
                data-craft="${p.craft || p.product_type || p.category || ''}"
                title="Add to Wishlist" 
                aria-label="Add to Wishlist">
          <i class="ri-heart-line"></i>
        </button>
        
      </div>
      <div class="sp-body">
        <div class="sp-craft">${p.product_type || p.category || p.craft || ''}</div>
        <a href="product.html?slug=${p.slug}">
          <div class="sp-name">${p.name}</div>
        </a>
        <div class="sp-price-row">
          <span class="sp-price">${inr(price)}</span>
          ${mrp && mrp > price ? `<span class="sp-mrp">${inr(mrp)}</span>` : ''}
          ${disc ? `<span class="sp-off">${disc}% off</span>` : ''}
        </div>
        ${rating ? `<div class="sp-stars">${rating} <span style="font-size:11px;color:var(--loom-text-muted)">(${p.review_count||0})</span></div>` : ''}
      </div>
    </div>`;
  }

  function skeletonGrid(n = 6) {
    return Array.from({length:n}, () => `
    <div class="skel-card">
      <div class="skel-img li-skeleton"></div>
      <div class="skel-body">
        <div class="li-skeleton" style="height:10px;width:40%;margin-bottom:8px;border-radius:4px"></div>
        <div class="li-skeleton" style="height:14px;width:85%;margin-bottom:7px;border-radius:4px"></div>
        <div class="li-skeleton" style="height:16px;width:55%;border-radius:4px"></div>
      </div>
    </div>`).join('');
  }

  /* ──────────────────────────────────────────────────────────────────────────
     LOAD PRODUCTS
  ────────────────────────────────────────────────────────────────────────── */
  async function loadProducts(reset = true) {
    if (state.loading) return;
    state.loading = true;

    if (reset) {
      state.page = 1;
      state.hasMore = false;
    }

    const grid    = document.getElementById('loom-products-grid');
    const counter = document.getElementById('loom-product-count');
    const moreWrap = document.getElementById('load-more-wrap');
    const moreBtn = document.getElementById('loom-load-more-btn');

    if (reset && grid) grid.innerHTML = skeletonGrid(state.limit);
    if (moreBtn) moreBtn.disabled = true;

    const params = {
      ...state.filters,
      sort:  state.sort,
      page:  state.page,
      limit: state.limit,
    };

    let products = [];
    let total = 0;
    let hasMore = false;

    try {
      if (window.LoomAPI) {
        const raw  = await LoomAPI.Products.list(params);
        // Handle { success, data: { results, count, next } }  OR  { results, count, next }
        const data = raw?.data || raw;

        console.log("api params:", params);
        console.log("ShopAPI response:", data);
        products   = data?.results || (Array.isArray(data) ? data : []);
        total      = data?.count   || products.length;
        hasMore    = !!(data?.next);
      }
      if (!products.length) throw new Error('No products found');
    } catch (e){
      console.error(e);
      // alert('Failed to load products. Please check your connection or try again later.');
      // return;
      // Mock fallback — simple client-side filter
      // let filtered = MOCK_PRODUCTS.filter(p => {
      //   if (state.filters.category && p.category?.toLowerCase() !== state.filters.category.toLowerCase()) return false;
      //   if (state.filters.is_sale  && !p.is_sale)  return false;
      //   if (state.filters.search) {
      //     const q = state.filters.search.toLowerCase();
      //     if (!p.name.toLowerCase().includes(q) && !(p.product_type||'').toLowerCase().includes(q)) return false;
      //   }
      //   if (state.filters.min_price && p.price < parseFloat(state.filters.min_price)) return false;
      //   if (state.filters.max_price && p.price > parseFloat(state.filters.max_price)) return false;
      //   return true;
      // });
      // // Sort
      // if (state.sort === 'price_asc')  filtered.sort((a,b) => a.price - b.price);
      // if (state.sort === 'price_desc') filtered.sort((a,b) => b.price - a.price);
      // if (state.sort === 'rating')     filtered.sort((a,b) => (b.rating||0) - (a.rating||0));
      // if (state.sort === 'discount')   filtered.sort((a,b) => {
      //   const da = a.mrp ? Math.round((1-a.price/a.mrp)*100) : 0;
      //   const db = b.mrp ? Math.round((1-b.price/b.mrp)*100) : 0;
      //   return db - da;
      // });

      // total    = filtered.length;
      // const start = (state.page - 1) * state.limit;
      // products  = filtered.slice(start, start + state.limit);
      // hasMore   = start + state.limit < filtered.length;
}

    state.total   = total;
    state.hasMore = hasMore;

    if (reset) grid.innerHTML = '';

    if (!products.length && reset) {
      grid.innerHTML = `
      <div class="shop-empty" style="grid-column:1/-1">
        <i class="ri-search-line"></i>
        <h3>No products found</h3>
        <p>Try adjusting your filters or search for something different.</p>
        <button onclick="LoomShop.clearAllFilters()" style="background:var(--loom-primary);color:#fff;border:none;border-radius:8px;padding:10px 24px;font-weight:700;cursor:pointer;font-family:var(--font-body)">
          Clear Filters
        </button>
      </div>`;
    } else {
      const frag = document.createDocumentFragment();
      products.forEach(p => {
        const div = document.createElement('div');
        div.innerHTML = buildProductCard(p);
        frag.appendChild(div.firstElementChild);
      });
      grid.appendChild(frag);

      // Bind wishlist & cart buttons on newly added cards
      _bindCardButtons(grid);
    }

    if (counter) counter.textContent = state.total;
    if (moreWrap) moreWrap.style.display = hasMore ? 'block' : 'none';
    if (moreBtn)  moreBtn.disabled = false;

    state.loading = false;
  
  }
  // <button class="sp-quick-add loom-add-cart-btn"
  //               data-id="${p.id||''}"
  //               data-name="${(p.name||'').replace(/"/g,'&quot;')}"
  //               data-price="${p.sale_price || p.price || 0}"
  //               data-image="${p.image || p.thumbnail || p.image_url || ''}"
  //               data-craft="${p.craft || p.product_type || p.category || ''}"
  //               data-slug="${p.slug||''}">
  //         <i class="ri-shopping-bag-line"></i> Add to Cart
  //       </button>
  /* ──────────────────────────────────────────────────────────────────────────
     CARD BUTTON BINDING  (cart + wishlist per card)
  ────────────────────────────────────────────────────────────────────────── */
  function _bindCardButtons(container) {
    // Add to Cart
    container.querySelectorAll('.loom-add-cart-btn:not([data-shop-bound])').forEach(btn => {
      btn.dataset.shopBound = '1';
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pid   = btn.dataset.id;
        const name  = btn.dataset.name  || 'Product';
        const price = parseFloat(btn.dataset.price || '0');
        const image = btn.dataset.image || '';
        const slug  = btn.dataset.slug  || '';
        const craft = btn.dataset.craft || '';
        const variantId = btn.dataset.variant || null;

        if (pid && (!name || !price || !slug)) {
          try {
            if (window.LoomAPI) {
              
              const res  = await LoomAPI.Products.bySlug(pid);
              const prod = res?.data || res;
              if (prod && prod.name) {
                name  = prod.name;
                price = parseFloat(prod.sale_price || prod.price || price);
                image = prod.thumbnail || prod.image || image;
                slug  = prod.slug  || slug;
              }
            }
          } catch { }
        }

        const orig = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="ri-loader-4-line"></i>';

        try {
          const item = {product_id: pid,name:name, price:price, image:image, slug:slug, quantity: 1, craft:craft || '',varient_id : variantId ,size:btn.dataset.size || '',color:btn.dataset.color || '' , };
          if (window.LoomStore)      await LoomStore.cart.add(item);
          else if (window.LoomCart)  await LoomCart.add(item);
          else if (window.LoomAPI)   await LoomAPI.Cart.add({ product_id: pid, quantity: 1 });

          document.querySelectorAll('.loom-cart-count').forEach(el => {
            const n = (parseInt(el.textContent) || 0) + 1;
            el.textContent = n;
            el.style.display = n > 0 ? 'flex' : 'none';
          });
          window.dispatchEvent(new CustomEvent('loom:cart:updated'));

          btn.innerHTML = '<i class="ri-check-line"></i> Added!';
          btn.style.background = 'var(--loom-success, #2a9b55)';
          setTimeout(() => { btn.innerHTML = orig; btn.style.background = ''; btn.disabled = false; }, 2000);
        } catch {
          loomToast('Could not add to cart. Try again.', 'error');
          btn.innerHTML = orig;
          btn.disabled = false;
        }
      });
    });

    // Wishlist toggle
    container.querySelectorAll('.loom-wishlist-btn:not([data-shop-bound])').forEach(btn => {
      btn.dataset.shopBound = '1';
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pid = btn.dataset.id;
        const name  = btn.dataset.name  || '';
        const price = parseFloat(btn.dataset.price || '0');
        const image = btn.dataset.image || '';
        const slug  = btn.dataset.slug  || '';

        const productPayload = {
          id:        pid,
          name:      name,
          price:     price,
          thumbnail: image,
          image:     image,
          slug:      slug,
        };

        try {
          let added = false;
          if (window.LoomStore)      added = await LoomStore.wishlist.toggle(productPayload);
          else if (window.LoomWishlist) added = await LoomWishlist.toggle(productPayload);
          else if (window.LoomAPI)   { await LoomAPI.Wishlist.add(pid); added = true; }
          btn.classList.toggle('active', added);
          btn.innerHTML = added ? '<i class="ri-heart-fill"></i>' : '<i class="ri-heart-line"></i>';
          btn.title = added ? 'Remove from Wishlist' : 'Add to Wishlist';
        } catch {
          loomToast('Sign in to save to wishlist', 'error');
        }
      });

      // Set initial state (async, don't block render)
      ;(async () => {
        try {
          const pid = btn.dataset.id;
          let has = false;
          if (window.LoomStore)        has = await LoomStore.wishlist.has(pid).catch(() => false);
          else if (window.LoomWishlist) has = await LoomWishlist.has(pid).catch(() => false);
          if (has) {
            btn.classList.add('active');
            btn.innerHTML = '<i class="ri-heart-fill"></i>';
          }
        } catch {}
      })();
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
     CATEGORY SIDEBAR
  ────────────────────────────────────────────────────────────────────────── */
  async function loadCategories() {
    let cats = [];
    try {
      if (window.LoomAPI) {
        const raw = await LoomAPI.Categories.all();
        // Handle { success, data: [...] } OR direct array
        const data = raw?.data || raw;
        cats = data?.results || (Array.isArray(data) ? data : []);
      }
      if (!cats.length) throw new Error('empty');
    } catch {
      // cats = MOCK_CATS;
      alert('Failed to load categories. Please check your connection or try again later.');
      return;
    }

    _buildCatList('category-filter-list', cats);
    _buildCatList('mobile-category-list', cats);
  }

  function _buildCatList(containerId, cats) {
    const el = document.getElementById(containerId);
    if (!el) return;

    el.innerHTML = cats.map(cat => {
      const subs = cat.subcategories || [];
      const hasChildren = subs.some(s => s.children?.length);
      const subHtml = subs.map(sub => {
        const children = sub.children || [];
        return `
        <div class="subcat-list" id="subcats-${containerId}-${sub.slug}">
          ${children.map(ch => `
          <div class="subcat-item">
            <input type="checkbox" id="${containerId}-ch-${ch.slug}" value="${ch.slug}" class="subcat-filter-cb"
                   ${state.filters.sub === ch.slug ? 'checked' : ''}>
            <label for="${containerId}-ch-${ch.slug}">${ch.name}</label>
          </div>`).join('')}
        </div>`;
      }).join('');

      return `
      <div class="cat-item">
        <div class="cat-item-row">
          <input type="checkbox" id="${containerId}-${cat.slug}" value="${cat.slug}" class="cat-filter-cb"
                 ${state.filters.category === cat.slug ? 'checked' : ''}>
          <label for="${containerId}-${cat.slug}" class="${state.filters.category === cat.slug ? 'active-label' : ''}">
            ${cat.name}
            <span class="cat-count">${cat.product_count || ''}</span>
          </label>
          ${subs.length ? `<button class="cat-toggle" data-cat="${cat.slug}" data-container="${containerId}" title="Expand">›</button>` : ''}
        </div>
        ${subs.map(sub => `
        <div class="cat-item" style="padding-left:16px">
          <div class="cat-item-row">
            <input type="checkbox" id="${containerId}-sub-${sub.slug}" value="${sub.slug}" class="subcat-parent-cb"
                   ${state.filters.sub === sub.slug ? 'checked' : ''}>
            <label for="${containerId}-sub-${sub.slug}">
              ${sub.name}
              ${sub.children?.length ? '' : ''}
            </label>
            ${sub.children?.length ? `<button class="cat-toggle" data-subcat="${sub.slug}" data-container="${containerId}" title="Expand">›</button>` : ''}
          </div>
          <div class="subcat-list ${state.filters.sub && sub.children?.some(c=>c.slug===state.filters.sub) ? 'open' : ''}" id="subcats-${containerId}-${sub.slug}">
            ${(sub.children||[]).map(ch => `
            <div class="subcat-item">
              <input type="checkbox" id="${containerId}-ch-${ch.slug}" value="${ch.slug}" class="subcat-filter-cb"
                     ${state.filters.sub === ch.slug ? 'checked' : ''}>
              <label for="${containerId}-ch-${ch.slug}">${ch.name}</label>
            </div>`).join('')}
          </div>
        </div>`).join('')}
      </div>`;
    }).join('');

    // Bind category checkboxes
    el.querySelectorAll('.cat-filter-cb').forEach(cb => {
      cb.addEventListener('change', () => {
        // Uncheck others
        el.querySelectorAll('.cat-filter-cb').forEach(o => { if (o !== cb) o.checked = false; });
        el.querySelectorAll('label.active-label').forEach(l => l.classList.remove('active-label'));
        if (cb.checked) {
          state.filters.category = cb.value;
          delete state.filters.sub;
          cb.nextElementSibling?.classList.add('active-label');
        } else {
          delete state.filters.category;
        }
        applyFilters();
      });
    });

    // Bind subcategory parent checkboxes
    el.querySelectorAll('.subcat-parent-cb').forEach(cb => {
      cb.addEventListener('change', () => {
        el.querySelectorAll('.subcat-parent-cb, .subcat-filter-cb').forEach(o => { if (o !== cb) o.checked = false; });
        state.filters.sub = cb.checked ? cb.value : undefined;
        applyFilters();
      });
    });

    // Bind child checkboxes
    el.querySelectorAll('.subcat-filter-cb').forEach(cb => {
      cb.addEventListener('change', () => {
        el.querySelectorAll('.subcat-filter-cb, .subcat-parent-cb').forEach(o => { if (o !== cb) o.checked = false; });
        state.filters.sub = cb.checked ? cb.value : undefined;
        applyFilters();
      });
    });

    // Expand toggles
    el.querySelectorAll('.cat-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.subcat || btn.dataset.cat;
        const containerId2 = btn.dataset.container;
        const subList = document.getElementById(`subcats-${containerId2}-${key}`);
        if (subList) {
          subList.classList.toggle('open');
          btn.classList.toggle('open');
        }
      });
      // Auto-open if active
      const key = btn.dataset.subcat || btn.dataset.cat;
      const containerId2 = btn.dataset.container;
      const subList = document.getElementById(`subcats-${containerId2}-${key}`);
      if (subList?.classList.contains('open')) btn.classList.add('open');
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
     FILTER CONTROLS
  ────────────────────────────────────────────────────────────────────────── */
  function bindFilters() {
    // Shop search (desktop)
    const shopSearch = document.getElementById('shop-search-inp');
    if (shopSearch) {
      shopSearch.value = state.filters.search || '';
      shopSearch.addEventListener('input', debounce(e => {
        const q = e.target.value.trim();
        if (q) state.filters.search = q;
        else delete state.filters.search;
        applyFilters();
      }, 400));
    }

    // Mobile search
    const mobSearch = document.getElementById('mobile-search-inp');
    if (mobSearch) {
      mobSearch.value = state.filters.search || '';
      mobSearch.addEventListener('input', debounce(e => {
        const q = e.target.value.trim();
        if (q) state.filters.search = q;
        else delete state.filters.search;
      }, 400));
    }

    // Sort select
    const sortEl = document.getElementById('loom-sort-select');
    if (sortEl) {
      sortEl.value = state.sort;
      sortEl.addEventListener('change', () => {
        state.sort = sortEl.value;
        applyFilters();
      });
    }

    // Fabric chips (desktop)
    document.getElementById('fabric-filter-list')?.querySelectorAll('.fabric-chip').forEach(chip => {
      if (state.filters.fabric === chip.dataset.fabric) chip.classList.add('active');
      chip.addEventListener('click', (e) => {
        e.preventDefault();
        const already = chip.classList.contains('active');
        document.querySelectorAll('#fabric-filter-list .fabric-chip').forEach(c => c.classList.remove('active'));
        if (already) delete state.filters.fabric;
        else { state.filters.fabric = chip.dataset.fabric; chip.classList.add('active'); }
        applyFilters();
      });
    });

    // Fabric chips (mobile drawer)
    document.getElementById('mobile-fabric-list')?.querySelectorAll('.fabric-chip').forEach(chip => {
      if (state.filters.fabric === chip.dataset.fabric) chip.classList.add('active');
      chip.addEventListener('click', (e) => {
        e.preventDefault();
        const already = chip.classList.contains('active');
        document.querySelectorAll('#mobile-fabric-list .fabric-chip').forEach(c => c.classList.remove('active'));
        if (already) delete state.filters.fabric;
        else { state.filters.fabric = chip.dataset.fabric; chip.classList.add('active'); }
        // Don't applyFilters yet — user taps "Show Results"
        _syncMobileChipStates();
      });
    });

    // Size chips (desktop)
    document.getElementById('size-filter-chips')?.querySelectorAll('.size-chip').forEach(chip => {
      if (state.filters.size === chip.dataset.size) chip.classList.add('active');
      chip.addEventListener('click', () => {
        const already = chip.classList.contains('active');
        document.querySelectorAll('#size-filter-chips .size-chip').forEach(c => c.classList.remove('active'));
        if (already) delete state.filters.size;
        else { state.filters.size = chip.dataset.size; chip.classList.add('active'); }
        applyFilters();
      });
    });

    // Size chips (mobile)
    document.getElementById('mobile-size-chips')?.querySelectorAll('.size-chip').forEach(chip => {
      if (state.filters.size === chip.dataset.size) chip.classList.add('active');
      chip.addEventListener('click', () => {
        const already = chip.classList.contains('active');
        document.querySelectorAll('#mobile-size-chips .size-chip').forEach(c => c.classList.remove('active'));
        if (already) delete state.filters.size;
        else { state.filters.size = chip.dataset.size; chip.classList.add('active'); }
      });
    });

    // Price inputs (desktop)
    const minInp = document.getElementById('min-price-inp');
    const maxInp = document.getElementById('max-price-inp');
    if (minInp && state.filters.min_price) minInp.value = state.filters.min_price;
    if (maxInp && state.filters.max_price) maxInp.value = state.filters.max_price;

    // Load More button
    document.getElementById('loom-load-more-btn')?.addEventListener('click', () => {
      state.page++;
      loadProducts(false);
    });
  }

  function _syncMobileChipStates() {
    // Keep desktop and mobile chip states in sync visually
    const f = state.filters.fabric;
    document.querySelectorAll('#mobile-fabric-list .fabric-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.fabric === f);
    });
    document.querySelectorAll('#mobile-size-chips .size-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.size === state.filters.size);
    });
  }

  /* ── Apply price (public, called from HTML) ── */
  function applyPrice() {
    const min = document.getElementById('min-price-inp')?.value?.trim();
    const max = document.getElementById('max-price-inp')?.value?.trim();
    if (min) state.filters.min_price = min; else delete state.filters.min_price;
    if (max) state.filters.max_price = max; else delete state.filters.max_price;
    applyFilters();
  }

  /* ── Apply mobile filters (called from "Show Results" btn) ── */
  function applyMobileFilters() {
    // Read mobile search
    const q = document.getElementById('mobile-search-inp')?.value?.trim();
    if (q) state.filters.search = q; else delete state.filters.search;
    // Read mobile price
    const min = document.getElementById('mobile-min-price')?.value?.trim();
    const max = document.getElementById('mobile-max-price')?.value?.trim();
    if (min) state.filters.min_price = min; else delete state.filters.min_price;
    if (max) state.filters.max_price = max; else delete state.filters.max_price;
    // Size + fabric already updated in state via chip clicks
    applyFilters();
  }

  /* ── Clear all filters ── */
  function clearAllFilters() {
    state.filters = {};
    state.sort = 'newest';
    // Uncheck all checkboxes
    document.querySelectorAll('.cat-filter-cb, .subcat-parent-cb, .subcat-filter-cb').forEach(cb => cb.checked = false);
    document.querySelectorAll('label.active-label').forEach(l => l.classList.remove('active-label'));
    document.querySelectorAll('.size-chip.active, .fabric-chip.active').forEach(c => c.classList.remove('active'));
    const sortEl = document.getElementById('loom-sort-select');
    if (sortEl) sortEl.value = 'newest';
    const minInp = document.getElementById('min-price-inp');
    const maxInp = document.getElementById('max-price-inp');
    if (minInp) minInp.value = '';
    if (maxInp) maxInp.value = '';
    applyFilters();
  }

  /* ── Master applyFilters ── */
  function applyFilters() {
    updateUrl();
    updateHeadings();
    renderFilterTags();
    loadProducts(true);
  }

  /* ──────────────────────────────────────────────────────────────────────────
     INFINITE SCROLL
  ────────────────────────────────────────────────────────────────────────── */
  function initInfiniteScroll() {
    const sentinel = document.getElementById('scroll-sentinel');
    if (!sentinel || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && state.hasMore && !state.loading) {
        state.page++;
        loadProducts(false);
      }
    }, { rootMargin: '200px' });

    observer.observe(sentinel);
  }

  /* ──────────────────────────────────────────────────────────────────────────
     INIT
  ────────────────────────────────────────────────────────────────────────── */
  async function init() {
    readUrlParams();
    updateHeadings();
    renderFilterTags();

    await Promise.all([
      loadCategories(),
      loadProducts(true),
    ]);

    bindFilters();
    initInfiniteScroll();
  }

  /* ── React to browser back/forward ── */
  window.addEventListener('popstate', () => {
    readUrlParams();
    updateHeadings();
    renderFilterTags();
    loadProducts(true);
  });

  document.addEventListener('DOMContentLoaded', init);

  /* ── Public API ── */
  return {
    clearAllFilters,
    applyPrice,
    applyMobileFilters,
    // Expose for external use
    getState: () => ({ ...state }),
  };
})();

window.LoomShop = LoomShop;