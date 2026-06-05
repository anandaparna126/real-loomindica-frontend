/* ═══════════════════════════════════════════════════════════════════════════
   LOOM INDICA — NAV + SEARCH  v3.0
   ───────────────────────────────────────────────────────────────────────────
   • Mega menu — handles unlimited depth category tree:
       Category → L2 sidebar  → L3 panel columns → L4 sub-links (indented)
   • 3-column layout inside every panel with the sub-title as header
   • Category image banner on the far right of each mega panel
   • Keyboard accessible (arrow keys, Escape)
   • Live search overlay: instant results, trending fallback, recent searches,
     debounced API calls, keyboard navigation, voice search (where available)
   ─────────────────────────────────────────────────────────────────────────── */

/* ══════════════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════════════ */
function slugify(str) {
    return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function skeletonCards(n = 4) {
    return Array.from({ length: n }, () => `
    <div class="li-product-card" aria-hidden="true">
        <div class="li-product-img li-skeleton" style="aspect-ratio:3/4"></div>
        <div class="li-product-body">
            <div class="li-skeleton" style="height:11px;width:50%;margin-bottom:9px"></div>
            <div class="li-skeleton" style="height:13px;width:85%;margin-bottom:7px"></div>
            <div class="li-skeleton" style="height:16px;width:55%"></div>
        </div>
    </div>`).join('');
}

/* ── Product card renderer ── */
window.LoomRender = window.LoomRender || {};
window.LoomRender.productCard = function (p) {
    console.log('Rendering product card for', p);
    const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
    const badge = p.is_new? '<span class="li-product-badge li-product-badge--new">New</span>': p.is_sale
            ? '<span class="li-product-badge li-product-badge--sale">Sale</span>'
            : p.is_hot? '<span class="li-product-badge li-product-badge--hot">Hot</span>' : '';
    const oldPrice = p.old_price? `<span class="li-price-old">₹${p.old_price.toLocaleString('en-IN')}</span>` : '';
    const offBadge = discount? `<span class="li-price-off">${discount}% off</span>` : '';
    const colors = (p.colors || []).slice(0, 4).map(c => `<span class="li-color-dot" style="background:${c}" title="${c}"></span>`).join('');
    const stars = p.rating? `<div class="li-product-stars">
                                <span class="li-stars">${'★'.repeat(Math.round(p.rating))}</span>
                                <span class="li-review-count">(${p.review_count || 0})</span>
                            </div>` : '';

    // const imgSrc  = (p.thumbnail || p.image || p.image_url || '').trim();
    // const safeName  = (p.name  || '').replace(/"/g, '&quot;');
    // const safeSlug  = (p.slug  || '').trim();
    // const safePrice = parseFloat(p.sale_price || p.price || 0);
    // const variantId = p.default_variant_id || p.variant_id || '';
    // const craft     = (p.craft || p.product_type || p.category || '').replace(/"/g, '&quot;');
    return `
    <div class="li-product-card" data-product-id="${p.id}" data-slug="${p.slug}">
        <div class="li-product-img">
            <a href="product.html?slug=${p.slug}">
                <img src="${p.image || p.thumbnail || p.image_url || ''}" alt="${p.name}" loading="lazy"
                     onerror="this.src='https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=60'">
            </a>
            ${badge}
            <div class="li-product-actions">
                 <button class="li-icon-btn loom-wishlist-btn"
                        data-id="${p.id||''}"
                        data-slug="${p.slug||''}"
                        data-name="${p.name||''}"
                        data-price="${p.sale_price || p.price || 0}"
                        data-image="${p.image || p.thumbnail || p.image_url || ''}"
                        data-craft="${p.craft || p.product_type || p.category || ''}"
                        title="Add to Wishlist"
                        aria-label="Add to Wishlist">
                    <i class="ri-heart-line"></i>
                </button>
                <a href="product.html?slug=${p.slug}" class="li-icon-btn" title="View Product">
                    <i class="ri-eye-line"></i>
                </a>
            </div>
            
        </div>
        <div class="li-product-body">
            <div class="li-product-craft">${p.craft || p.product_type || p.category || ''}</div>
            <a href="product.html?slug=${p.slug}">
                <div class="li-product-name">${p.name}</div>
            </a>
            <div class="li-product-price">
                <span class="li-price">₹${(p.sale_price || p.price || 0).toLocaleString('en-IN')}</span>
                ${oldPrice}${offBadge}
            </div>
            ${colors ? `<div class="li-product-colors">${colors}</div>` : ''}
            ${stars}
        </div>
    </div>`;
};

{/* <a href="#" class="li-product-quick-add loom-add-cart-btn"
               data-id="${p.id}"
               data-slug="${p.slug}"
               data-name="${p.name}"
               data-price="${p.sale_price || p.price || 0}"
               data-image="${p.image || p.thumbnail || p.image_url || ''}"
               data-variant="${p.default_variant_id || p.variant_id || ''}"
               data-craft="${p.craft || p.product_type || p.category || ''}"
               data-unit-type="${(p.unit_type || 'piece').toLowerCase()}">+ Add to Cart</a> */}
/* ══════════════════════════════════════════════════════════════════
   MOCK DATA  (fallback when API is unavailable)
══════════════════════════════════════════════════════════════════ */
const MOCK_CATS = [
    {
        id: 1, name: 'Saree', slug: 'saree',
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=70',
        product_count: 120,
        subcategories: [
            {
                id: 2, name: 'Handblock', slug: 'handblock',
                subcategories: [
                    { id: 3, name: 'Cotton', slug: 'cotton', subcategories: [
                        { id: 4, name: 'Ajrakh', slug: 'ajrakh' },
                        { id: 5, name: 'Bagh', slug: 'bagh' },
                        { id: 7, name: 'Bagru', slug: 'bagru' },
                        { id: 6, name: 'Batik', slug: 'batik' },
                        { id: 8, name: 'Jawaria Dana', slug: 'jawaria-dana' },
                        { id: 9, name: 'Nandna', slug: 'nandna' },
                        { id: 10, name: 'Sanganeri', slug: 'sanganeri' },
                    ]},
                    { id: 19, name: 'Chanderi Silk', slug: 'chanderi-silk', subcategories: [] },
                    { id: 14, name: 'Kota Doria', slug: 'kota-doria', subcategories: [] },
                    { id: 20, name: 'Linen Silk', slug: 'lenen-silk', subcategories: [] },
                    { id: 15, name: 'Tussar Silk', slug: 'tussar-silk', subcategories: [] },
                ]
            },
            {
                id: 11, name: 'Handloom/Handwoven', slug: 'handloomhandwoven',
                subcategories: [
                    { id: 12, name: 'Ikkat', slug: 'ikkat', subcategories: [] },
                    { id: 13, name: 'Maheshwari Silk', slug: 'maheshwari-silk', subcategories: [] },
                    { id: 16, name: 'Ghicha Silk', slug: 'ghicha-silk', subcategories: [] },
                ]
            },
            {
                id: 23, name: 'HandCraft', slug: 'handcraft',
                subcategories: [
                    { id: 24, name: 'Multicotton Handpair', slug: 'multicotton-handpair', subcategories: [] },
                    { id: 25, name: 'Chanderi Applique', slug: 'chanderi-applique', subcategories: [] },
                ]
            }
        ]
    },
    {
        id: 28, name: 'Fabrics', slug: 'fabrics',
        image: 'https://images.unsplash.com/photo-1595515106969-1ce5df4b82e0?w=400&q=70',
        product_count: 85,
        subcategories: []
    }
];

const MOCK_PRODUCTS = [
    { id: 1, slug: 'ajrakh-cotton-saree', name: 'Ajrakh Hand Block Print Cotton Saree', craft: 'Block Print', price: 2499, old_price: 3200, is_new: true, rating: 4.8, review_count: 24, colors: ['#8B4513','#2F4F4F','#800000'], image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=70' },
    { id: 2, slug: 'chanderi-silk-dupatta', name: 'Chanderi Silk Handwoven Dupatta', craft: 'Handloom', price: 1899, old_price: 2400, is_sale: true, rating: 4.6, review_count: 18, colors: ['#FFD700','#C0C0C0'], image: 'https://images.unsplash.com/photo-1583391733956-6c78276477e0?w=400&q=70' },
    { id: 3, slug: 'maheshwari-silk-saree', name: 'Maheshwari Silk Handloom Saree', craft: 'Handloom', price: 4200, old_price: 5500, rating: 4.9, review_count: 42, colors: ['#8B0000','#FFD700'], image: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=400&q=70' },
    { id: 4, slug: 'bagru-block-cotton', name: 'Bagru Block Printed Cotton Fabric', craft: 'Block Print', price: 890, is_new: true, rating: 4.5, review_count: 11, colors: ['#1A1A1A','#F5F5DC'], image: 'https://images.unsplash.com/photo-1595515106969-1ce5df4b82e0?w=400&q=70' },
    { id: 5, slug: 'ikat-cotton-saree', name: 'Ikkat Cotton Handwoven Saree', craft: 'Handloom', price: 3100, old_price: 3800, is_hot: true, rating: 4.7, review_count: 33, colors: ['#4169E1','#FF6347'], image: 'https://images.unsplash.com/photo-1503342394128-c104d54dba01?w=400&q=70' },
    { id: 6, slug: 'kota-doria-saree', name: 'Kota Doria Handblock Print Saree', craft: 'Block Print', price: 2800, rating: 4.4, review_count: 9, colors: ['#9370DB','#FFD700'], image: 'https://images.unsplash.com/photo-1567013127542-490d757e6349?w=400&q=70' },
    { id: 7, slug: 'pintuck-fabric', name: 'Pintuck Cotton Craft Fabric', craft: 'Craft', price: 650, is_new: true, rating: 4.3, review_count: 7, colors: ['#FFFFFF','#F0F0F0'], image: 'https://images.unsplash.com/photo-1524117074681-31bd4de22ad3?w=400&q=70' },
    { id: 8, slug: 'ghicha-silk-saree', name: 'Ghicha Silk Handwoven Saree', craft: 'Handloom', price: 5600, old_price: 7000, rating: 4.9, review_count: 56, colors: ['#DAA520','#8B4513'], image: 'https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=400&q=70' },
];

function _bindCardButtons(container) {
    console.log('Binding card buttons in', container);
    // Add to Cart
    container.querySelectorAll('.loom-add-cart-btn:not([data-shop-bound])').forEach(btn => {
      btn.dataset.shopBound = '1';
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pid   = btn.dataset.id   || '';
        let   name  = btn.dataset.name  || '';
        let   price = parseFloat(btn.dataset.price  || '0');
        let   image = btn.dataset.image || '';
        let   slug  = btn.dataset.slug  || '';
        const craft = btn.dataset.craft || '';
        const variantId = btn.dataset.variant || null;
        let   unitType  = (btn.dataset.unitType  || 'piece').toLowerCase();
        console.log('Add to cart clicked for', btn.dataset);
        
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
                unitType = (prod.unit_type || unitType).toLowerCase();

              }
            }
          } catch { }
        }

        
        const orig = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="ri-loader-4-line"></i>';
        console.log('Adding to cart:', { pid, name, price, image, slug , variant: btn.dataset.variant });

        
        const isMeter = unitType === 'meter';
        console.log('Unit type:', unitType, 'isMeter:', isMeter);
          const DEFAULT_METER_QTY = 1.0;
        try {
          const item = { product_id: pid,name:name, price:price, image:image, slug:slug, quantity: 1, craft:craft || '',varient_id : variantId ,size:btn.dataset.size || '',color:btn.dataset.color || '' ,};
          console.log('Constructed cart item:', item);
          if (window.LoomStore)      await LoomStore.cart.add(item);
          else if (window.LoomCart)  await LoomCart.add(item);
          else if (window.LoomAPI)   await LoomAPI.Cart.add({ product_id: pid, quantity: 1 });

           // ── Update header badge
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

        console.log('Wishlist toggle clicked for', btn.dataset);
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

/* ══════════════════════════════════════════════════════════════════
   DEEP TREE RENDERER
   Handles API response:  cat → subcategories[] → subcategories[] → …
   L1 = top-level category (nav item)
   L2 = mega sidebar items (e.g. Handblock, Handloom, HandCraft)
   L3 = panel columns     (e.g. Cotton, Chanderi Silk, Kota Doria)
   L4+ = indented sub-links inside each L3 block
══════════════════════════════════════════════════════════════════ */

/**
 * Build the right-side panel for one L2 subcategory.
 * L3 items become column headers; their children (L4+) become links below them.
 * If L3 has no children, it renders as a plain link.
 */
function buildMegaPanel(l2, catSlug, catImage) {
    const l3items = l2.subcategories || [];

    // If no L3: render a simple "view all" block
    if (!l3items.length) {
        return `
        <div class="li-mega-panel" data-sub="${l2.slug}">
            <div class="li-mega-col">
                <div class="li-mega-col-title">${l2.name}</div>
                <ul>
                    <li><a href="shop.html?sub=${l2.slug}">
                        ${l2.name}
                    </a></li>
                </ul>
            </div>
            ${catImage ? _bannerHTML(catImage, l2.name, catSlug) : ''}
        </div>`;
    }

    // Group L3 items into columns of 3 columns max
    const colSize   = Math.ceil(l3items.length / 3);
    const columns   = [];
    for (let i = 0; i < l3items.length; i += colSize) {
        columns.push(l3items.slice(i, i + colSize));
    }

    const colsHTML = columns.map(col => `
        <div class="li-mega-col">
            ${col.map(l3 => {
                const l4 = l3.subcategories || [];
                const header = `<div class="li-mega-col-title">
                    <a href="shop.html?sub=${l3.slug}" class="li-mega-col-title-link">${l3.name}</a>
                </div>`;
                const links = l4.length
                    ? `<ul>${l4.map(l4item => {
                        const l5 = l4item.subcategories || [];
                        return `<li>
                            <a href="shop.html?sub=${l4item.slug}">${l4item.name}</a>
                            ${l5.length ? `<ul class="li-mega-l5">${l5.map(l5i =>
                                `<li><a href="shop.html?sub=${l5i.slug}">${l5i.name}</a></li>`
                            ).join('')}</ul>` : ''}
                        </li>`;
                    }).join('')}</ul>`
                    : `<ul><li><a href="shop.html?sub=${l3.slug}">${l3.name}</a></li></ul>`;
                return header + links;
            }).join('<div class="li-mega-col-divider"></div>')}
        </div>`
    ).join('');

    return `
    <div class="li-mega-panel" data-sub="${l2.slug}">
        ${colsHTML}
        ${catImage ? _bannerHTML(catImage, l2.name, catSlug) : ''}
    </div>`;
}

function _bannerHTML(img, label, catSlug) {
    return `
    <div class="li-mega-banner">
        <div class="li-mega-banner-img">
            <img src="${img}" alt="${label}" loading="lazy"
                 onerror="this.parentElement.style.display='none'">
        </div>
        <a href="shop.html?category=${catSlug}" class="li-mega-banner-cta">
            Shop ${label} <i class="ri-arrow-right-line"></i>
        </a>
    </div>`;
}

/* ══════════════════════════════════════════════════════════════════
   BUILD NAV  (called from index.html DOMContentLoaded)
══════════════════════════════════════════════════════════════════ */
async function buildNav(categories) {
    const navList = document.getElementById('mainNavList');
    const skeleton = document.getElementById('navSkeleton');
    const searchFilter = document.getElementById('searchCatFilter');

    if (!navList) return;

    /* ── Populate search category dropdown ── */
    if (searchFilter) {
        searchFilter.innerHTML = '<option value="">All Categories</option>'
            + categories.map(c => `<option value="${c.slug}">${c.name}</option>`).join('');
    }

    const navParts = [];

    // Home
    navParts.push(`<li class="li-nav-item"><a href="index.html">Home</a></li>`);

    /* ── Dynamic categories ── */
    categories.forEach(cat => {
        const catLink = `shop.html?category=${cat.slug}`;
        const l2items = cat.subcategories || [];
        const catImg  = cat.image_url && !cat.image_url.includes('🗂') && !cat.image_url.includes('📁')
            ? cat.image_url
            : (cat.image || cat.thumbnail || '');

        if (!l2items.length) {
            navParts.push(`
            <li class="li-nav-item">
                <a href="${catLink}">${cat.name}</a>
            </li>`);
            return;
        }

        /* ── Sidebar (L2) ── */
        const sidebarHTML = l2items.map((l2, idx) => `
            <li class="li-mega-side-item ${idx === 0 ? 'active' : ''}">
                <button class="li-mega-side-toggle" type="button" data-sub="${l2.slug}">
                    <span style="color: black;font-size: 14px;line-height: 1.2;">${l2.name}</span>
                    <i class="ri-arrow-right-s-line"></i>
                </button>
            </li>`).join('');

        /* ── Panels (L3+) ── */
        const panelsHTML = l2items.map((l2, idx) =>
            buildMegaPanel(l2, cat.slug, catImg).replace(
                'class="li-mega-panel"',
                `class="li-mega-panel ${idx === 0 ? 'active' : ''}"`)
        ).join('');

        /* ── "View all" footer row ── */
        const viewAllHTML = `
            <div class="li-mega-footer">
                <a href="${catLink}" class="li-mega-footer-link">
                    <i class="ri-store-2-line"></i>
                    View All ${cat.name}
                    <span class="li-mega-footer-count">${cat.product_count ? cat.product_count + ' styles' : ''}</span>
                </a>
            </div>`;

        navParts.push(`
        <li class="li-nav-item mega-parent">
            <a href="${catLink}">
                ${cat.name}
                <i class="ri-arrow-down-s-line"></i>
            </a>
            <div class="li-mega-wrapper" role="region" aria-label="${cat.name} menu">
                <div class="li-mega-sidebar" role="list">
                    <div class="li-mega-sidebar-header">${cat.name}</div>
                    <ul>${sidebarHTML}</ul>
                    <a href="${catLink}" class="li-mega-sidebar-all">
                        <i class="ri-grid-line"></i> All ${cat.name}
                    </a>
                </div>
                <div class="li-mega-content">
                    ${panelsHTML}
                    ${viewAllHTML}
                </div>
            </div>
        </li>`);
    });

    /* ── Static links ── */
    navParts.push(`
        <li class="li-nav-item"><a href="shop.html?sort=new" class="nav-accent"><i class="ri-sparkling-line"></i> New Arrivals</a></li>
        <li class="li-nav-item"><a href="shop.html?is_sale=true" class="nav-sale"><i class="ri-price-tag-3-line"></i> Sale</a></li>
        <li class="li-nav-item"><a href="about-us.html">Our Story</a></li>
        <li class="li-nav-item"><a href="blog.html">Loom Journal</a></li>
    `);

    navList.innerHTML = navParts.join('');
    if (skeleton) skeleton.style.display = 'none';
    navList.style.display = 'flex';

    /* ── Wire sidebar hover interactions ── */
    _bindMegaInteractions(navList);
    /* ── Keyboard nav ── */
    _bindMegaKeyboard(navList);
}

function _bindMegaInteractions(navList) {
    navList.querySelectorAll('.li-mega-side-toggle').forEach(btn => {
        const activate = () => {
            const wrapper = btn.closest('.li-mega-wrapper');
            if (!wrapper) return;
            const panel = wrapper.querySelector(`.li-mega-panel[data-sub="${btn.dataset.sub}"]`);
            wrapper.querySelectorAll('.li-mega-side-item, .li-mega-panel').forEach(el => el.classList.remove('active'));
            btn.closest('.li-mega-side-item')?.classList.add('active');
            panel?.classList.add('active');
        };
        btn.addEventListener('mouseenter', activate);
        btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); activate(); });
    });
}

function _bindMegaKeyboard(navList) {
    navList.querySelectorAll('.li-nav-item.mega-parent').forEach(item => {
        item.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                item.querySelector('.li-mega-wrapper')?.classList.remove('force-open');
                item.querySelector('a')?.focus();
            }
        });
    });
}

/* ══════════════════════════════════════════════════════════════════
   MOBILE DRAWER  (deep tree support)
══════════════════════════════════════════════════════════════════ */
function buildDrawer(categories) {
    const container = document.getElementById('drawer-cats');
    const loading   = document.getElementById('drawer-cats-loading');
    if (!container) return;
    if (loading) loading.style.display = 'none';

    container.innerHTML = categories.map(cat => {
        const l2 = cat.subcategories || [];
        if (!l2.length) {
            return `<div class="li-drawer-cat">
                <a href="shop.html?category=${cat.slug}" class="li-drawer-cat-toggle">${cat.name}</a>
            </div>`;
        }
        const subsHTML = l2.map(sub => {
            const l3 = sub.subcategories || [];
            const childLinks = l3.map(l3item => {
                const l4 = l3item.subcategories || [];
                const l4links = l4.length
                    ? `<div class="li-drawer-l4">${l4.map(l4i =>
                        `<a href="shop.html?sub=${l4i.slug}">${l4i.name}</a>`).join('')}</div>`
                    : '';
                return `<a href="shop.html?sub=${l3item.slug}" class="li-drawer-l3">${l3item.name}</a>${l4links}`;
            }).join('');
            return `<div class="li-drawer-sub-section">
                <span class="li-drawer-sub-title">${sub.name}</span>
                ${childLinks}
            </div>`;
        }).join('');
        return `
        <div class="li-drawer-cat">
            <button class="li-drawer-cat-toggle" onclick="toggleDrawerSub(this)">
                ${cat.name} <i class="ri-arrow-down-s-line"></i>
            </button>
            <div class="li-drawer-sub">${subsHTML}</div>
        </div>`;
    }).join('');
}

window.toggleDrawerSub = function (btn) {
    const sub    = btn.nextElementSibling;
    const isOpen = sub?.classList.contains('open');
    document.querySelectorAll('.li-drawer-sub.open').forEach(s => s.classList.remove('open'));
    document.querySelectorAll('.li-drawer-cat-toggle.open').forEach(b => b.classList.remove('open'));
    if (!isOpen && sub) { sub.classList.add('open'); btn.classList.add('open'); }
};

/* ══════════════════════════════════════════════════════════════════
   LIVE SEARCH OVERLAY
══════════════════════════════════════════════════════════════════ */
const LoomLiveSearch = (() => {
    const RECENT_KEY  = 'loom_recent_searches';
    const MAX_RECENT  = 6;

    let overlayEl, inputEl, resultsEl, recentEl, trendingEl, statusEl;
    let debounceTimer = null;
    let currentQuery  = '';
    let activeIdx     = -1;
    let allResultLinks = [];
    let recognition   = null;

    /* ── Inject overlay HTML + styles ── */
    function inject() {
        if (document.getElementById('loom-search-overlay')) return;

        const style = document.createElement('style');
        style.textContent = `
        /* ─── SEARCH OVERLAY ─── */
        #loom-search-overlay {
            position: fixed; inset: 0; z-index: 9998;
            background: rgba(26,10,50,.55);
            backdrop-filter: blur(4px);
            display: none; flex-direction: column;
            align-items: center; padding-top: 72px;
            animation: soFadeIn .2s ease;
        }
        #loom-search-overlay.open { display: flex; }
        @keyframes soFadeIn { from{opacity:0} to{opacity:1} }

        .so-box {
            background: #fff; border-radius: 16px;
            width: 100%; max-width: 700px; margin: 0 16px;
            box-shadow: 0 24px 64px rgba(26,10,50,.28);
            overflow: hidden; max-height: 82vh;
            display: flex; flex-direction: column;
            animation: soSlideIn .22s cubic-bezier(.4,0,.2,1);
        }
        @keyframes soSlideIn { from{opacity:0;transform:translateY(-16px)} to{opacity:1;transform:none} }

        .so-input-row {
            display: flex; align-items: center; gap: 0;
            border-bottom: 1.5px solid #E8E2D8; flex-shrink: 0;
        }
        .so-cat-sel {
            border: none; background: #F3EDE1; padding: 14px 14px;
            font-size: 13px; font-family: 'DM Sans',sans-serif;
            color: #1A1A2E; cursor: pointer; outline: none;
            border-right: 1.5px solid #E8E2D8; min-width: 90px;
            max-width: 130px;
        }
        .so-input {
            flex: 1; border: none; padding: 16px 18px; font-size: 16px;
            font-family: 'DM Sans',sans-serif; color: #1A1A2E; outline: none;
            background: #fff;
        }
        .so-input::placeholder { color: #A0A0B0; }
        .so-voice-btn, .so-close-btn {
            background: none; border: none; padding: 14px; cursor: pointer;
            color: #6C6C80; font-size: 20px; transition: color .2s;
            display: flex; align-items: center;
        }
        .so-voice-btn:hover, .so-close-btn:hover { color: #3D2B6B; }
        .so-voice-btn.listening { color: #e05252; animation: pulse .8s infinite; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }

        .so-body { overflow-y: auto; flex: 1; scrollbar-width: thin; }

        /* Status */
        .so-status {
            padding: 10px 20px 4px; font-size: 11.5px;
            color: #6C6C80; display: flex; justify-content: space-between;
        }

        /* Section headers */
        .so-section-head {
            padding: 14px 20px 8px; font-size: 10px; font-weight: 700;
            letter-spacing: .14em; text-transform: uppercase; color: #D4A017;
            display: flex; align-items: center; justify-content: space-between;
        }
        .so-section-head a { font-size: 11px; color: #3D2B6B; font-weight: 600; letter-spacing: 0; text-transform: none; }

        /* Recent searches */
        .so-recent-list { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 20px 14px; }
        .so-recent-chip {
            display: inline-flex; align-items: center; gap: 6px;
            background: #F3EDE1; border: 1px solid #E8E2D8; border-radius: 20px;
            padding: 5px 12px 5px 10px; font-size: 13px; color: #1A1A2E;
            cursor: pointer; transition: all .18s;
        }
        .so-recent-chip:hover { background: #3D2B6B; color: #fff; border-color: #3D2B6B; }
        .so-recent-chip i { font-size: 13px; color: #6C6C80; }
        .so-recent-chip:hover i { color: rgba(255,255,255,.7); }
        .so-recent-clear { background: none; border: none; font-size: 11.5px; color: #6C6C80; cursor: pointer; padding: 0; transition: color .2s; }
        .so-recent-clear:hover { color: #e05252; }

        /* Quick results list */
        .so-results-list { list-style: none; padding: 0 0 8px; margin: 0; }
        .so-result-item {
            display: flex; align-items: center; gap: 12px;
            padding: 9px 20px; cursor: pointer; transition: background .15s;
            border-radius: 0;
        }
        .so-result-item:hover, .so-result-item.active { background: #F3EDE1; }
        .so-result-img {
            width: 44px; height: 52px; border-radius: 6px; overflow: hidden;
            border: 1px solid #E8E2D8; flex-shrink: 0; background: #F3EDE1;
        }
        .so-result-img img { width: 100%; height: 100%; object-fit: cover; }
        .so-result-info { flex: 1; min-width: 0; }
        .so-result-name { font-size: 14px; font-weight: 600; color: #1A1A2E; line-height: 1.3; margin-bottom: 3px; }
        .so-result-name mark { background: transparent; color: #D4A017; font-weight: 700; }
        .so-result-craft { font-size: 11.5px; color: #6C6C80; }
        .so-result-price { font-size: 14.5px; font-weight: 700; color: #3D2B6B; flex-shrink: 0; }

        /* Category quick links */
        .so-cat-chips { display: flex; flex-wrap: wrap; gap: 7px; padding: 0 20px 16px; }
        .so-cat-chip {
            display: inline-flex; align-items: center; gap: 5px;
            background: #fff; border: 1.5px solid #E8E2D8; border-radius: 20px;
            padding: 5px 14px; font-size: 12.5px; font-weight: 600; color: #1A1A2E;
            cursor: pointer; transition: all .18s;
        }
        .so-cat-chip:hover { border-color: #3D2B6B; color: #3D2B6B; background: rgba(61,43,107,.04); }

        /* Loading spinner */
        .so-loading { text-align: center; padding: 24px; color: #6C6C80; }
        .so-loading i { font-size: 22px; animation: soSpin .7s linear infinite; display: block; margin-bottom: 6px; }
        @keyframes soSpin { to{transform:rotate(360deg)} }

        /* No results */
        .so-no-results { text-align: center; padding: 32px 24px; color: #6C6C80; }
        .so-no-results i { font-size: 36px; color: #E8E2D8; display: block; margin-bottom: 10px; }
        .so-no-results strong { display: block; font-size: 15px; color: #1A1A2E; margin-bottom: 6px; }

        /* View all results link */
        .so-view-all {
            display: flex; align-items: center; justify-content: center; gap: 8px;
            padding: 13px 20px; border-top: 1px solid #E8E2D8;
            font-size: 13.5px; font-weight: 700; color: #3D2B6B; cursor: pointer;
            transition: background .2s; text-decoration: none;
        }
        .so-view-all:hover { background: #FAF7F2; color: #3D2B6B; }

        @media(max-width:600px) {
            #loom-search-overlay { padding-top: 12px; }
            .so-box { border-radius: 12px; margin: 0 8px; }
            .so-cat-sel { display: none; }
        }
        `;
        document.head.appendChild(style);

        const div = document.createElement('div');
        div.id = 'loom-search-overlay';
        div.setAttribute('role', 'dialog');
        div.setAttribute('aria-modal', 'true');
        div.setAttribute('aria-label', 'Search products');
        div.innerHTML = `
        <div class="so-box" id="soBox">
            <div class="so-input-row">
                <select class="so-cat-sel" id="soCatSel" aria-label="Search category">
                    <option value="">All</option>
                </select>
                <input class="so-input" id="soInput" type="search"
                    placeholder="Search sarees, fabrics, kurtis…"
                    autocomplete="off" spellcheck="false" aria-autocomplete="list"
                    aria-controls="soResultsList">
                <button class="so-voice-btn" id="soVoiceBtn" title="Voice search" aria-label="Voice search">
                    <i class="ri-mic-line"></i>
                </button>
                <button class="so-close-btn" id="soCloseBtn" title="Close search" aria-label="Close search">
                    <i class="ri-close-line"></i>
                </button>
            </div>
            <div class="so-body" id="soBody">
                <!-- Dynamic content injected here -->
            </div>
        </div>`;
        document.body.appendChild(div);
    }

    /* ── Cache DOM references ── */
    function cacheRefs() {
        overlayEl  = document.getElementById('loom-search-overlay');
        inputEl    = document.getElementById('soInput');
        resultsEl  = document.getElementById('soBody');
        const catSel = document.getElementById('soCatSel');

        // Populate category select from page's existing searchCatFilter
        const pageCatSel = document.getElementById('searchCatFilter');
        if (pageCatSel && catSel) {
            catSel.innerHTML = pageCatSel.innerHTML;
        }
    }

    /* ── Open / Close ── */
    function open(initialVal = '') {
        if (!overlayEl) { inject(); cacheRefs(); bindOverlayEvents(); }
        overlayEl.classList.add('open');
        document.body.style.overflow = 'hidden';
        if (inputEl) {
            inputEl.value = initialVal;
            inputEl.focus();
            if (initialVal) runSearch(initialVal);
            else showDefault();
        }
    }

    function close() {
        overlayEl?.classList.remove('open');
        document.body.style.overflow = '';
        stopVoice();
    }

    /* ── Show default state (recent + trending) ── */
    function showDefault() {
        const html = [
            _recentHTML(),
            _trendingHTML()
        ].join('');
        if (resultsEl) resultsEl.innerHTML = html || '<div class="so-loading"><i class="ri-search-line"></i>Start typing to search…</div>';
        bindChipClicks();
    }

    function _recentHTML() {
        const recent = getRecent();
        if (!recent.length) return '';
        return `
        <div class="so-section-head">
            <span><i class="ri-time-line" style="margin-right:5px"></i>Recent Searches</span>
            <button class="so-recent-clear" id="soClearRecent">Clear</button>
        </div>
        <div class="so-recent-list">
            ${recent.map(q => `
            <span class="so-recent-chip so-chip-search" data-q="${q}">
                <i class="ri-history-line"></i>${q}
            </span>`).join('')}
        </div>`;
    }

    function _trendingHTML() {
        const trending = ['Ajrakh Saree', 'Chanderi Silk', 'Bagru Cotton', 'Maheshwari', 'Kota Doria', 'Handloom'];
        return `
        <div class="so-section-head">
            <span><i class="ri-fire-line" style="margin-right:5px;color:#e05252"></i>Trending Searches</span>
        </div>
        <div class="so-cat-chips">
            ${trending.map(t => `<span class="so-cat-chip so-chip-search" data-q="${t}">${t}</span>`).join('')}
        </div>`;
    }

    function bindChipClicks() {
        if (!resultsEl) return;
        resultsEl.querySelectorAll('.so-chip-search').forEach(chip => {
            chip.addEventListener('click', async(e) => {

                e.preventDefault();
                e.stopPropagation();

                const q = chip.dataset.q?.trim();
                if (!q) return;

                // Put query into input
                if (inputEl) {
                    inputEl.value = q;
                    inputEl.focus();
                }

                // Force re-search even if same query
                currentQuery = '';
                runSearch(q);
            });
        });
        const clearBtn = document.getElementById('soClearRecent');
        clearBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            localStorage.removeItem(RECENT_KEY);
            showDefault();
        });
    }

    /* ── Debounced search ── */
    let searchAbortController = null;

    async function runSearch(q) {
        q = (q || '').trim();
        if (q === currentQuery && q) return;
        currentQuery = q;
        activeIdx = -1;
        if (!q) { showDefault(); return; }

        if (!resultsEl) return;
        resultsEl.innerHTML = `<div class="so-loading"><i class="ri-loader-4-line"></i>Searching…</div>`;

        try {
            if (searchAbortController) searchAbortController.abort();
            searchAbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;

            const catFilter = document.getElementById('soCatSel')?.value || '';
            const params    = { search: q, limit: 8 };
            if (catFilter) params.category = catFilter;

            let products = [];
            let response = { count: 0, results: [] };

            if (window.LoomAPI) {
                const data = await LoomAPI.Products.list(params);
                console.log('Raw API response', data);
                response = {
                    count: data?.data.count || 0,
                    results: data?.data.results || data?.data || []
                };
                products   = data?.results || data?.data || data || [];
            }

            saveRecent(q);
            renderResults(q, response);
        } catch (err) {
            if (err?.name === 'AbortError') return;
            renderResults(q, []);
        }
    }

    function highlight(text, q) {
        if (!q) return text;
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
    }

    function renderResults(q, response) {
        const products = response.results || [];
        const count = response.count || 0;
        console.log('Search API response', response);
        console.log('Search results for', q, products, count);
        if (!resultsEl) return;

        const catFilter = document.getElementById('soCatSel')?.value || '';
        const shopUrl   = `shop.html?search=${encodeURIComponent(q)}${catFilter ? '&category=' + catFilter : ''}`;

        if (!count) {
            resultsEl.innerHTML = `
            <div class="so-no-results">
                <i class="ri-search-line"></i>
                <strong>No results for "${q}"</strong>
                <span>Try different keywords or browse categories below</span>
            </div>
            ${_trendingHTML()}
            <a href="${shopUrl}" class="so-view-all">
                <i class="ri-search-line"></i> Search all products for "${q}"
                <i class="ri-arrow-right-line"></i>
            </a>`;
            bindChipClicks();
            return;
        }

        resultsEl.innerHTML = `
        <div class="so-status">
            <span>Showing top results for "<strong>${q}</strong>"</span>
            <span>${count} found</span>
        </div>
        <ul class="so-results-list" id="soResultsList" role="listbox">
            ${products.map((p, i) => {
                // const img    = p.results.image || p.results.thumbnail || p.results.image_url || '';
                const img = p.image || p.thumbnail || p.image_url || '';
                const price  = p.price ? `₹${Number(p.price).toLocaleString('en-IN')}` : '';
                const craft  = p.craft || p.category || '';
                return `
                <li class="so-result-item" role="option" data-href="product.html?slug=${p.slug}" data-idx="${i}">
                    <div class="so-result-img">
                        <img src="${img}" alt="${p.name}" loading="lazy"
                             onerror="this.parentElement.style.background='#F3EDE1'">
                    </div>
                    <div class="so-result-info">
                        <div class="so-result-name">${highlight(p.name, q)}</div>
                        <div class="so-result-craft">${craft}</div>
                    </div>
                    <div class="so-result-price">${price}</div>
                </li>`}).join('')}
        </ul>
        <a href="${shopUrl}" class="so-view-all">
            <i class="ri-grid-line"></i>
            View all results for "${q}"
            <i class="ri-arrow-right-line"></i>
        </a>`;

        // Cache result link elements for keyboard nav
        allResultLinks = Array.from(resultsEl.querySelectorAll('.so-result-item'));
        allResultLinks.forEach(item => {
            item.addEventListener('click', () => {
                saveRecent(q);
                window.location.href = item.dataset.href;
            });
        });
    }

    /* ── Voice search ── */
    function initVoice() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            document.getElementById('soVoiceBtn')?.style && (document.getElementById('soVoiceBtn').style.display = 'none');
            return;
        }
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.lang       = 'en-IN';
        recognition.onresult   = e => {
            const transcript = e.results[0][0].transcript;
            if (inputEl) { inputEl.value = transcript; runSearch(transcript); }
            stopVoice();
        };
        recognition.onerror  = stopVoice;
        recognition.onend    = stopVoice;
    }

    function startVoice() {
        if (!recognition) return;
        document.getElementById('soVoiceBtn')?.classList.add('listening');
        document.getElementById('soVoiceBtn').querySelector('i').className = 'ri-mic-fill';
        recognition.start();
    }

    function stopVoice() {
        try { recognition?.stop(); } catch {}
        const btn = document.getElementById('soVoiceBtn');
        btn?.classList.remove('listening');
        if (btn) btn.querySelector('i').className = 'ri-mic-line';
    }

    /* ── Recent searches (localStorage) ── */
    function getRecent() {
        try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
    }

    function saveRecent(q) {
        if (!q || q.length < 2) return;
        let recent = getRecent().filter(r => r.toLowerCase() !== q.toLowerCase());
        recent.unshift(q);
        recent = recent.slice(0, MAX_RECENT);
        localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
    }

    /* ── Keyboard navigation ── */
    function handleKeydown(e) {
        const items = resultsEl?.querySelectorAll('.so-result-item') || [];
        if (!items.length) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeIdx = Math.min(activeIdx + 1, items.length - 1);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeIdx = Math.max(activeIdx - 1, -1);
        } else if (e.key === 'Enter' && activeIdx >= 0) {
            e.preventDefault();
            window.location.href = items[activeIdx].dataset.href;
            return;
        } else if (e.key === 'Enter') {
            const q = inputEl?.value?.trim();
            if (q) { saveRecent(q); window.location.href = `shop.html?search=${encodeURIComponent(q)}`; }
            return;
        } else { return; }

        items.forEach((item, i) => item.classList.toggle('active', i === activeIdx));
        if (activeIdx >= 0) items[activeIdx].scrollIntoView({ block: 'nearest' });
    }

    /* ── Bind all overlay events ── */
    function bindOverlayEvents() {
        // Close on backdrop click
        overlayEl?.addEventListener('click', e => {
            if (!document.getElementById('soBox')?.contains(e.target)) close();
        });

        // Close button
        document.getElementById('soCloseBtn')?.addEventListener('click', close);

        // Input
        inputEl?.addEventListener('input', e => {
            clearTimeout(debounceTimer);
            const q = e.target.value.trim();
            if (!q) { currentQuery = ''; showDefault(); return; }
            debounceTimer = setTimeout(() => runSearch(q), 280);
        });

        // Keyboard nav
        inputEl?.addEventListener('keydown', handleKeydown);

        // Voice button
        document.getElementById('soVoiceBtn')?.addEventListener('click', () => {
            if (document.getElementById('soVoiceBtn').classList.contains('listening')) {
                stopVoice();
            } else { startVoice(); }
        });

        // Global Escape
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && overlayEl?.classList.contains('open')) close();
        });
    }

    /* ── Wire the header search box to open the overlay ── */
    function wireHeaderSearch() {
        // Existing search input in header
        const headerInput = document.querySelector('.li-search-input, #headerSearchInput');
        const headerBtn   = document.querySelector('.li-search-btn, #headerSearchBtn');
        const headerWrap  = document.querySelector('.li-search-wrap');

        if (headerInput) {
            headerInput.addEventListener('focus', () => open(headerInput.value));
            headerInput.addEventListener('click', () => open(headerInput.value));
        }
        if (headerBtn) {
            headerBtn.addEventListener('click', e => {
                e.preventDefault();
                open(headerInput?.value || '');
            });
        }
        // Make the whole search wrap clickable if input not found
        if (!headerInput && headerWrap) {
            headerWrap.addEventListener('click', () => open());
        }
    }

    /* ── Public init ── */
    function init() {
        inject();
        cacheRefs();
        bindOverlayEvents();
        wireHeaderSearch();
        initVoice();
    }

    return { init, open, close };
})();

window.LoomLiveSearch = LoomLiveSearch;

/* ══════════════════════════════════════════════════════════════════
   CATEGORY GRID (Mosaic) — unchanged
══════════════════════════════════════════════════════════════════ */
function renderCategoryGrid(categories) {
    const grid = document.getElementById('loom-categories-grid');
    if (!grid || !categories.length) return;
    const cats = categories.slice(0, 5);
    console.log('Rendering category grid for', cats, categories);
    grid.innerHTML = cats.map((cat, i) => {
        const img = cat.image_url && !cat.image_url.includes('🗂') && !cat.image_url.includes('📁')
            ? cat.image_url
            : (cat.image || cat.thumbnail || 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&q=70');
        return `
        <div class="li-cat-tile ${i === 0 ? 'li-cat-tile--hero' : 'li-cat-tile--sm'}">
            <img src="${img}" alt="${cat.name}" loading="lazy"
                 onerror="this.src='https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&q=70'">
            <div class="li-cat-tile-overlay">
                <h4>${cat.name}</h4>
                <span>${cat.product_count ? cat.product_count + ' styles' : 'Explore collection'}</span>
                <a href="shop.html?category=${cat.slug}" class="li-cat-tile-cta">Shop Now</a>
            </div>
        </div>`;
    }).join('');
}

/* ══════════════════════════════════════════════════════════════════
   CATEGORY SCROLL PILLS — unchanged
══════════════════════════════════════════════════════════════════ */
function renderCatPills(categories) {
    const pills = document.getElementById('loom-cat-pills');
    if (!pills) return;
    const items = [];
    console.log('Rendering category pills for', categories);
    categories.forEach(cat => {
        items.push({ name: cat.name, slug: cat.slug, image: cat.image_url, isTop: true });
        (cat.subcategories || []).forEach(sub => {
            (sub.subcategories || []).slice(0, 2).forEach(ch => {
                items.push({ name: ch.name, slug: ch.slug, image: ch.image_url, isTop: false });
            });
        });
    });
    const fallbackImgs = [
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=150&q=60',
        'https://images.unsplash.com/photo-1583391733956-6c78276477e0?w=150&q=60',
        'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=150&q=60',
        'https://images.unsplash.com/photo-1595515106969-1ce5df4b82e0?w=150&q=60',
        'https://images.unsplash.com/photo-1524117074681-31bd4de22ad3?w=150&q=60',
        'https://images.unsplash.com/photo-1503342394128-c104d54dba01?w=150&q=60',
    ];
    pills.innerHTML = items.slice(0, 14).map((item, i) => {
        const imgSrc = item.image && !item.image.includes('🗂') ? item.image : fallbackImgs[i % fallbackImgs.length];
        const href   = item.isTop ? `shop.html?category=${item.slug}` : `shop.html?sub=${item.slug}`;
        return `
        <a href="${href}" class="li-cat-pill">
            <div class="li-cat-pill-img">
                <img src="${imgSrc}" alt="${item.name}" loading="lazy">
            </div>
            <span>${item.name}</span>
        </a>`;
        // return `
        // <a href="${href}" class="li-cat-pill li-cat-pill-skel">
        //     <div class="li-cat-pill-img li-skeleton">
        //         <img src="${imgSrc}" alt="${item.name}" loading="lazy">
        //     </div>
        //     <span>${item.name}</span>
        // </a>`;
    }).join('');
}

/* ══════════════════════════════════════════════════════════════════
   PRODUCT TABS
══════════════════════════════════════════════════════════════════ */
const tabState = { loaded: {} };

async function loadTabProducts(tabKey) {
    if (tabState.loaded[tabKey]) return;
    tabState.loaded[tabKey] = true;
    const gridMap = { 'new-arrivals': 'loom-new-arrivals', 'best-sellers': 'loom-best-sellers', 'sale': 'loom-sale' };
    const grid    = document.getElementById(gridMap[tabKey]);
    if (!grid) return;
    grid.innerHTML = skeletonCards(8);
    try {
        let products = [];
        if (window.LoomAPI) {
            let data;
            if (tabKey === 'new-arrivals')  data = await LoomAPI.Products.newArrivals(8);
            else if (tabKey === 'best-sellers') data = await LoomAPI.Products.selling(8);
            else if (tabKey === 'sale')     data = await LoomAPI.Products.sale();
            console.log(`Raw API response for tab ${tabKey}`, data);
            products = data?.results || data?.data.results || data || [];
            console.log(`Products for tab ${tabKey}`, products);    
        }
        if (!products.length) throw new Error('empty');
        grid.innerHTML = products.map(window.LoomRender.productCard).join('');
        _bindCardButtons(grid);
    } catch (error) {
        console.log(`Falling back to mock products for tab ${tabKey}`, error);
        const mockSlice = tabKey === 'sale'
            ? MOCK_PRODUCTS.filter(p => p.old_price)
            : tabKey === 'best-sellers'
                ? [...MOCK_PRODUCTS].sort((a, b) => (b.review_count || 0) - (a.review_count || 0))
                : MOCK_PRODUCTS;
        grid.innerHTML = mockSlice.slice(0, 8).map(window.LoomRender.productCard).join('');
    }
}

document.querySelectorAll('.li-tab').forEach(tab => {
    tab.addEventListener('click', function () {
        const key = this.dataset.tab;
        document.querySelectorAll('.li-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.li-tab-panel').forEach(p => p.style.display = 'none');
        this.classList.add('active');
        const panel = document.getElementById('tab-' + key);
        if (panel) panel.style.display = 'block';
        loadTabProducts(key);
    });
});

/* ══════════════════════════════════════════════════════════════════
   HERO SLIDER
══════════════════════════════════════════════════════════════════ */
let heroSlides = [
    
];

// 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=1800&q=80',
//     'https://images.unsplash.com/photo-1583391733956-6c78276477e0?w=1800&q=80',
//     'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=1800&q=80'
let heroCaptions = [
    
];
// { tag: "New Collection — 2026", h1: 'The Art of<br><em>Handwoven</em><br>Heritage', desc: 'Experience the timeless elegance of authentic Indian craftsmanship.' },
//     { tag: 'Kurtis & Sarees', h1: '<em>Handcrafted</em><br>for the Modern<br>Indian Woman', desc: 'Block-printed, ikat-woven and handloom sarees from India\'s finest craft clusters.' },
//     { tag: 'Fabric Stories', h1: 'Woven by<br>Artisan<br><em>Hands</em>', desc: 'Dupattas, stoles and yardage straight from the loom — each thread a story.' }

let heroCurrent = 0, heroTimer;

function switchHeroTo(i) {
    heroCurrent = i;
    const slide = document.querySelector('.li-hero-slide');
    if (slide && heroSlides[i]) {
        slide.style.backgroundImage = `url('${heroSlides[i]}')`;
    }
    const cap = heroCaptions[i];
    if (cap) {
        const h1   = document.getElementById('heroH1');
        const tag  = document.getElementById('heroTag');
        const desc = document.getElementById('heroDesc');
        if (h1)   h1.innerHTML    = cap.h1  || 'Loom Indica';
        if (tag)  tag.textContent = cap.tag || '';
        if (desc) desc.textContent = cap.desc || '';
    }
    document.querySelectorAll('.li-hero-thumb').forEach((t, idx) => t.classList.toggle('active', idx === i));
}

function attachHeroThumbListeners() {
    document.querySelectorAll('.li-hero-thumb').forEach((t, i) => {
        t.addEventListener('click', () => {
            clearInterval(heroTimer);
            switchHeroTo(i);
            heroTimer = setInterval(() => switchHeroTo((heroCurrent + 1) % heroSlides.length), 5000);
        });
    });
}

function initHeroSlider() {
    attachHeroThumbListeners();
    clearInterval(heroTimer);
    heroTimer = setInterval(() => switchHeroTo((heroCurrent + 1) % heroSlides.length), 5000);
    switchHeroTo(0);
}

async function loadHeroBanners() {
    try {
        if (window.LoomAPI) {
            const data    = await LoomAPI.Banners.hero();
            const banners = data?.results || data?.data || data || [];
            if (banners.length > 0) {
                heroSlides   = banners.map(b => b.image || heroSlides[0]);
                heroCaptions = banners.map(b => ({ tag: b.tag || '', h1: b.title || 'Loom Indica', desc: b.subtitle || '' }));
                const thumbsWrap = document.getElementById('li-hero-thumbs');
                if (thumbsWrap) {
                    thumbsWrap.innerHTML = heroSlides.map((img, i) =>
                        `<div class="li-hero-thumb ${i === 0 ? 'active' : ''}"><img src="${img}" alt="Slide ${i + 1}"></div>`
                    ).join('');
                    attachHeroThumbListeners();
                }
            }
        }
    } catch (e) { console.error('[Banners] API error', e); }
    initHeroSlider();
}

/** Per-card slideshow state: cardId → { current, timer } */
const _fcSliders = {};
 
/**
 * Build one featured-collection card DOM node.
 * @param {Object} col  - collection object from API
 * @returns {HTMLElement}
 */
function buildFcCard(col) {
  const images  = Array.isArray(col.images) && col.images.length
    ? col.images
    : [{ url: 'https://via.placeholder.com/600x420/3b0a6b/ffffff?text=Collection', alt: col.title }];
 
  const cardId  = `li-fc-card-${col.id}`;
  const link    = col.link_url || 'shop.html';
  const label   = col.link_label || 'Shop Collection';
 
  // Card wrapper — outer <a> so the whole card is clickable
  const card    = document.createElement('a');
  card.href     = link;
  card.className = 'li-fc-card';
  card.id       = cardId;
  card.setAttribute('aria-label', col.title);
 
  // Slides
  const slidesDiv = document.createElement('div');
  slidesDiv.className = 'li-fc-slides';
  images.forEach((img, i) => {
    const el      = document.createElement('img');
    el.className  = `li-fc-slide${i === 0 ? ' active' : ''}`;
    el.src        = img.url;
    el.alt        = img.alt || col.title;
    el.loading    = 'lazy';
    slidesDiv.appendChild(el);
  });
  card.appendChild(slidesDiv);
 
  // Dot indicators (only if > 1 image)
  if (images.length > 1) {
    const dotsDiv = document.createElement('div');
    dotsDiv.className = 'li-fc-dots';
    images.forEach((_, i) => {
      const dot     = document.createElement('div');
      dot.className = `li-fc-dot${i === 0 ? ' active' : ''}`;
      dot.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        _fcGoTo(cardId, i);
        // Reset auto-advance
        clearInterval(_fcSliders[cardId]?.timer);
        _fcSliders[cardId].timer = setInterval(
          () => _fcAdvance(cardId, images.length), 4000
        );
      });
      dotsDiv.appendChild(dot);
    });
    card.appendChild(dotsDiv);
  }
 
  // Text overlay
  const content = document.createElement('div');
  content.className = 'li-fc-content';
  content.innerHTML = `
    ${col.eyebrow ? `<div class="eyebrow">${col.eyebrow}</div>` : ''}
    <h3>${col.title}</h3>
    ${col.description ? `<p>${col.description}</p>` : ''}
    <span class="li-fc-btn">${label} <i class="ri-arrow-right-line"></i></span>
  `;
  card.appendChild(content);
 
  return card;
}
 
/**
 * Go to a specific slide index on a card.
 */
function _fcGoTo(cardId, idx) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const slides = card.querySelectorAll('.li-fc-slide');
  const dots   = card.querySelectorAll('.li-fc-dot');
  slides.forEach((s, i) => s.classList.toggle('active', i === idx));
  dots.forEach((d, i) => d.classList.toggle('active', i === idx));
  _fcSliders[cardId].current = idx;
}
 
/**
 * Advance to next slide (wraps around).
 */
function _fcAdvance(cardId, total) {
  const state = _fcSliders[cardId];
  if (!state) return;
  _fcGoTo(cardId, (state.current + 1) % total);
}
 
/**
 * Start the auto-advance timer for a card.
 */
function _fcStartTimer(cardId, total) {
  if (total <= 1) return;
  _fcSliders[cardId] = { current: 0, timer: null };
  _fcSliders[cardId].timer = setInterval(
    () => _fcAdvance(cardId, total), 4000
  );
  // Pause on hover
  const card = document.getElementById(cardId);
  if (card) {
    card.addEventListener('mouseenter', () => clearInterval(_fcSliders[cardId]?.timer));
    card.addEventListener('mouseleave', () => {
      if (_fcSliders[cardId]) {
        _fcSliders[cardId].timer = setInterval(
          () => _fcAdvance(cardId, total), 4000
        );
      }
    });
  }
}
 
/**
 * Main loader — fetch from API and render.
 * Called inside initHomepage() in index.html's <script>.
 */
async function loadFeaturedCollections() {
  const grid = document.getElementById('loom-featured-collections');
  if (!grid) return;
 
  try {
    let collections = [];
 
    if (window.LoomAPI) {
      // ── Use LoomAPI wrapper if it exposes the endpoint ──
      const data  = await LoomAPI.FeaturedCollections.list();
      console.log('Raw API response for featured collections', data);
      collections =  data?.data.collections || data || [];
    } else {
      // ── Direct fetch fallback ──
      const res   = await fetch(`${window.LOOM_API_BASE || ''}/api/featured-collections/`);
      const data  = await res.json();
      
      collections = data?.results || data?.data || data || [];
    }
 
    // Filter to visible only (server should already do this, but guard client-side too)
    collections = collections.filter(c => c.is_visible !== false);
 
    if (!collections.length) {
      grid.innerHTML = '<div class="li-fc-empty">No featured collections at the moment. Check back soon!</div>';
      return;
    }
 
    // Sort by sort_order if present
    collections.sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
 
    // Render
    grid.innerHTML = '';
    collections.forEach(col => {
      const card   = buildFcCard(col);
      const images = Array.isArray(col.images) ? col.images : [];
      grid.appendChild(card);
      // Initialise slideshow state AFTER card is in DOM
      _fcSliders[card.id] = { current: 0, timer: null };
      _fcStartTimer(card.id, images.length || 1);
    });
 
  } catch (err) {
    console.error('[FeaturedCollections] load error', err);
    // Leave skeleton visible or show graceful fallback
    grid.innerHTML = '<div class="li-fc-empty">Unable to load featured collections.</div>';
  }
}





/* ══════════════════════════════════════════════════════════════════
   MOBILE DRAWER
══════════════════════════════════════════════════════════════════ */
const drawer  = document.getElementById('mobileDrawer');
const overlay = document.getElementById('drawerOverlay');
const menuBtn = document.getElementById('liBtnMenu');
const closeBtn = document.getElementById('drawerClose');

function openDrawer()  { drawer?.classList.add('open'); overlay?.classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeDrawer() { drawer?.classList.remove('open'); overlay?.classList.remove('open'); document.body.style.overflow = ''; }

menuBtn?.addEventListener('click',  openDrawer);
closeBtn?.addEventListener('click', closeDrawer);
overlay?.addEventListener('click',  closeDrawer);