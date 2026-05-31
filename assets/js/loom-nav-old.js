/* ═══════════════════════════════════════════════════════════════════════════
   LOOM INDICA — HOMEPAGE CONTROLLER
   All data comes from LoomAPI. Mock fallback when API is unavailable.
═══════════════════════════════════════════════════════════════════════════ */

/* ── Helpers ── */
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
    const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
    const badge = p.is_new
        ? '<span class="li-product-badge li-product-badge--new">New</span>'
        : p.is_sale
            ? '<span class="li-product-badge li-product-badge--sale">Sale</span>'
            : p.is_hot
                ? '<span class="li-product-badge li-product-badge--hot">Hot</span>' : '';
    const oldPrice = p.old_price
        ? `<span class="li-price-old">₹${p.old_price.toLocaleString('en-IN')}</span>` : '';
    const offBadge = discount
        ? `<span class="li-price-off">${discount}% off</span>` : '';
    const colors = (p.colors || []).slice(0, 4)
        .map(c => `<span class="li-color-dot" style="background:${c}" title="${c}"></span>`).join('');
    const stars = p.rating
        ? `<div class="li-product-stars">
               <span class="li-stars">${'★'.repeat(Math.round(p.rating))}</span>
               <span class="li-review-count">(${p.review_count || 0})</span>
           </div>` : '';
    return `
    <div class="li-product-card">
        <div class="li-product-img">
            <a href="product.html?slug=${p.slug}">
                <img src="${p.image || p.thumbnail}" alt="${p.name}" loading="lazy"
                     onerror="this.src='https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=60'">
            </a>
            ${badge}
            <div class="li-product-actions">
                <button class="li-icon-btn loom-wishlist-btn" data-id="${p.id}" title="Wishlist">
                    <i class="ri-heart-line"></i>
                </button>
                <a href="product.html?slug=${p.slug}" class="li-icon-btn" title="View Product">
                    <i class="ri-eye-line"></i>
                </a>
            </div>
            <a href="#" class="li-product-quick-add loom-add-cart-btn"
               data-id="${p.id}" data-variant="${p.variant_id || ''}">+ Add to Cart</a>
        </div>
        <div class="li-product-body">
            <div class="li-product-craft">${p.craft || p.category || ''}</div>
            <a href="product.html?slug=${p.slug}">
                <div class="li-product-name">${p.name}</div>
            </a>
            <div class="li-product-price">
                <span class="li-price">₹${p.price.toLocaleString('en-IN')}</span>
                ${oldPrice}${offBadge}
            </div>
            ${colors ? `<div class="li-product-colors">${colors}</div>` : ''}
            ${stars}
        </div>
    </div>`;
};

/* ── Mock data (used when API is unavailable) ── */
const MOCK_CATS = [
    {
        name: 'Saree', slug: 'saree',
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=70',
        product_count: 120,
        subcategories: [
            {
                name: 'Handblock', slug: 'handblock', children: [
                    { name: 'Ajrakh Cotton', slug: 'ajrakh-cotton' }, { name: 'Bagh', slug: 'bagh' },
                    { name: 'Batik', slug: 'batik' }, { name: 'Bagru', slug: 'bagru' },
                    { name: 'Sanganeri', slug: 'sanganeri' }, { name: 'Nandna', slug: 'nandna' }
                ]
            },
            {
                name: 'Handloom/Handwoven', slug: 'handloom', children: [
                    { name: 'Ikkat', slug: 'ikkat' }, { name: 'Chanderi Silk', slug: 'chanderi-silk' },
                    { name: 'Maheshwari Silk', slug: 'maheshwari-silk' }, { name: 'Ghicha Silk', slug: 'ghicha-silk' }
                ]
            },
            {
                name: 'HandCraft', slug: 'handcraft', children: [
                    { name: 'Multicotton Handpair', slug: 'multicotton-handpair' },
                    { name: 'Chanderi Applique', slug: 'chanderi-applique' },
                    { name: 'Chanderi Indonesia Bagh', slug: 'chanderi-indonesia-bagh' }
                ]
            }
        ]
    },
    {
        name: 'Fabric', slug: 'fabric',
        image: 'https://images.unsplash.com/photo-1595515106969-1ce5df4b82e0?w=400&q=70',
        product_count: 85,
        subcategories: [
            {
                name: 'Block Print', slug: 'block-print', children: [
                    { name: 'Ajrakh', slug: 'ajrakh' }, { name: 'Bagh', slug: 'bagh-fabric' },
                    { name: 'Batik', slug: 'batik-fabric' }, { name: 'Bagru', slug: 'bagru-fabric' },
                    { name: 'Sanganeri', slug: 'sanganeri-fabric' }
                ]
            },
            {
                name: 'Handloom', slug: 'handloom-fabric', children: [
                    { name: 'Khadi', slug: 'khadi' }, { name: 'Ikkat Cotton', slug: 'ikkat-cotton' },
                    { name: 'Linen', slug: 'linen' }, { name: 'Ikkat Merceri', slug: 'ikkat-merceri' }
                ]
            },
            {
                name: 'Craft', slug: 'craft-fabric', children: [
                    { name: 'Pintuck', slug: 'pintuck' }, { name: 'Embroidery', slug: 'embroidery' },
                    { name: 'Hakoba', slug: 'hakoba' }
                ]
            }
        ]
    }
];

const MOCK_PRODUCTS = [
    { id: 1, slug: 'ajrakh-cotton-saree', name: 'Ajrakh Hand Block Print Cotton Saree', craft: 'Block Print', category: 'Saree', price: 2499, old_price: 3200, is_new: true, rating: 4.8, review_count: 24, colors: ['#8B4513', '#2F4F4F', '#800000'], image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&q=70' },
    { id: 2, slug: 'chanderi-silk-dupatta', name: 'Chanderi Silk Handwoven Dupatta', craft: 'Handloom', category: 'Fabric', price: 1899, old_price: 2400, is_sale: true, rating: 4.6, review_count: 18, colors: ['#FFD700', '#C0C0C0', '#FFC0CB'], image: 'https://images.unsplash.com/photo-1583391733956-6c78276477e0?w=400&q=70' },
    { id: 3, slug: 'maheshwari-silk-saree', name: 'Maheshwari Silk Handloom Saree', craft: 'Handloom', category: 'Saree', price: 4200, old_price: 5500, rating: 4.9, review_count: 42, colors: ['#8B0000', '#FFD700'], image: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=400&q=70' },
    { id: 4, slug: 'bagru-block-cotton', name: 'Bagru Block Printed Cotton Fabric', craft: 'Block Print', category: 'Fabric', price: 890, is_new: true, rating: 4.5, review_count: 11, colors: ['#1A1A1A', '#F5F5DC'], image: 'https://images.unsplash.com/photo-1595515106969-1ce5df4b82e0?w=400&q=70' },
    { id: 5, slug: 'ikat-cotton-saree', name: 'Ikkat Cotton Handwoven Saree', craft: 'Handloom', category: 'Saree', price: 3100, old_price: 3800, is_hot: true, rating: 4.7, review_count: 33, colors: ['#4169E1', '#FF6347'], image: 'https://images.unsplash.com/photo-1503342394128-c104d54dba01?w=400&q=70' },
    { id: 6, slug: 'kota-doria-saree', name: 'Kota Doria Handblock Print Saree', craft: 'Block Print', category: 'Saree', price: 2800, rating: 4.4, review_count: 9, colors: ['#9370DB', '#FFD700'], image: 'https://images.unsplash.com/photo-1567013127542-490d757e6349?w=400&q=70' },
    { id: 7, slug: 'pintuck-fabric', name: 'Pintuck Cotton Craft Fabric', craft: 'Craft', category: 'Fabric', price: 650, is_new: true, rating: 4.3, review_count: 7, colors: ['#FFFFFF', '#F0F0F0'], image: 'https://images.unsplash.com/photo-1524117074681-31bd4de22ad3?w=400&q=70' },
    { id: 8, slug: 'ghicha-silk-saree', name: 'Ghicha Silk Handwoven Saree', craft: 'Handloom', category: 'Saree', price: 5600, old_price: 7000, rating: 4.9, review_count: 56, colors: ['#DAA520', '#8B4513'], image: 'https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=400&q=70' },
];

// /* ═══════════════════════════════════════════════════════════════════════════
//    NAV BUILDER — Dynamic Mega Menu from API Category Tree
// ═══════════════════════════════════════════════════════════════════════════ */
// async function buildNav(categories) {
//     const navList = document.getElementById('mainNavList');
//     const skeleton = document.getElementById('navSkeleton');
//     const searchFilter = document.getElementById('searchCatFilter');

//     console.log("the categories in the loom.nav is ",categories);

//     // Build search filter options
//     if (searchFilter) {
//         const opts = categories.map(c =>
//             `<option value="${c.slug}">${c.name}</option>`
//         ).join('');
//         searchFilter.innerHTML = '<option value="">All</option>' + opts;
//     }

//     // Build nav items
//     let navHTML = `
//     <li class="li-nav-item">
//         <a href="index.html">Home</a>
//     </li>`;

//     categories.forEach(cat => {
//         const catLink = `shop.html?category=${cat.slug}`;
//         const subs = cat.subcategories|| [];
//         console.log("the subs in the loom.nav is ",subs);
//         if (!subs.length) {
//             // No subcategories — simple link
//             navHTML += `
//             <li class="li-nav-item">
//                 <a href="${catLink}">${cat.name}</a>
//             </li>`;
//             return;
//         }

//         // Has subcategories — build mega menu with sidebar + panels
//         // First sub is default active
//         const panelsHTML = subs.map((sub, idx) => {
//             const children = sub.categories || [];
//             console.log("the sub children in the loom.nav is ",sub);
//             // Split children into columns of 5
//             const cols = [];
//             for (let i = 0; i < children.length; i += 5) {
//                 cols.push(children.slice(i, i + 5));
//             }
//             const colsHTML = cols.map(col => `
//             <div class="li-mega-col">
//                 <ul>
//                     ${col.map(ch =>
//                         `<li><a href="shop.html?sub=${ch.slug}">${ch.name}</a></li>`  
//                     ).join('')}
//                 </ul>
//             </div>
//             `).join('');

//             return `
//                 <div class="${idx === 0 ? 'li-mega-panel active' : 'li-mega-panel'}" data-sub="${sub.slug}">
//                     ${colsHTML}
//                 </div>
//             `;
//         }).join('');

//         // Sidebar
//         const sidebarHTML = subs.map((sub, idx) => `
//             <li class="li-mega-side-item ${idx === 0 ? 'active' : ''}">
//                 <button class="li-mega-side-toggle" data-sub="${sub.slug}">
//                     ${sub.name} <i class="ri-arrow-right-s-line"></i>
//                 </button>
//             </li>
//         `).join('');

//         navHTML += `
//         <li class="li-nav-item mega-parent">
//             <a href="${catLink}">${cat.name}</a>
//             <div class="li-mega-wrapper">
//                 <div class="li-mega-sidebar">
//                     <ul>
//                         ${sidebarHTML}
//                     </ul>
//                 </div>
//                 <div class="li-mega-content">
//                     ${panelsHTML}
//                 </div>
//             </div>
//         </li>`;
//     });

//     // Add static links that should always be visible
//     navHTML += `
//         <li class="li-nav-item"><a href="shop.html?sort=new" class="nav-accent">New Arrivals</a></li>
//         <li class="li-nav-item"><a href="shop.html?sort=sale" class="nav-sale">Sale</a></li>
//         <li class="li-nav-item"><a href="about-us.html">Our Story</a></li>
//         <li class="li-nav-item"><a href="blog.html">Loom Journal</a></li>
//     `;

//     if (navList) {
//         navList.innerHTML = navHTML;
//         if (skeleton) skeleton.style.display = 'none';
//         navList.style.display = 'flex';

//         // Attach hover / click handlers for mega menu sidebar
//         navList.querySelectorAll('.li-mega-side-toggle').forEach(btn => {
//             const panel = document.querySelector(`.li-mega-panel[data-sub="${btn.dataset.sub}"]`);
//             btn.addEventListener('click', (e) => {
//                 e.stopPropagation();
//                 // Remove active from all side items and panels
//                 navList.querySelectorAll('.li-mega-side-item, .li-mega-panel').forEach(el => {
//                     el.classList.remove('active');
//                 });
//                 // Activate clicked item + panel
//                 btn.closest('.li-mega-side-item').classList.add('active');
//                 if (panel) panel.classList.add('active');
//             });
//         });
//     }

// }

/* ═══════════════════════════════════════════════════════════════════════════
   NAV BUILDER — Dynamic Mega Menu from API Category Tree
═══════════════════════════════════════════════════════════════════════════ */

async function buildNav(categories) {

    const navList = document.getElementById('mainNavList');
    const skeleton = document.getElementById('navSkeleton');
    const searchFilter = document.getElementById('searchCatFilter');

    if (!navList) return;

    // console.log("Categories:", categories);

    /* ─────────────────────────────────────────────────────────────
       SEARCH FILTER
    ───────────────────────────────────────────────────────────── */

    if (searchFilter) {

        const optionsHTML = categories.map(cat => `
            <option value="${cat.slug}">
                ${cat.name}
            </option>
        `).join('');

        searchFilter.innerHTML = `
            <option value="">All</option>
            ${optionsHTML}
        `;
    }

    /* ─────────────────────────────────────────────────────────────
       START NAV
    ───────────────────────────────────────────────────────────── */

    const navParts = [];

    // Home
    navParts.push(`
        <li class="li-nav-item">
            <a href="index.html">Home</a>
        </li>
    `);

    /* ─────────────────────────────────────────────────────────────
       DYNAMIC CATEGORIES
    ───────────────────────────────────────────────────────────── */

    categories.forEach(category => {

        const categoryLink = `shop.html?category=${category.slug}`;

        // Main subcategories
        const subcategories = category.subcategories || [];

        // console.log("Subcategories:", subcategories);

        /* ─────────────────────────────────────────────────────────
           SIMPLE CATEGORY (NO SUBS)
        ───────────────────────────────────────────────────────── */

        if (!subcategories.length) {

            navParts.push(`
                <li class="li-nav-item">
                    <a href="${categoryLink}">
                        ${category.name}
                    </a>
                </li>
            `);

            return;
        }

        /* ─────────────────────────────────────────────────────────
           SIDEBAR HTML
        ───────────────────────────────────────────────────────── */

        const sidebarHTML = subcategories.map((sub, index) => `
            <li class="li-mega-side-item ${index === 0 ? 'active' : ''}">
                
                <button 
                    class="li-mega-side-toggle"
                    type="button"
                    data-sub="${sub.slug}"
                >
                    ${sub.name}
                    <i class="ri-arrow-right-s-line"></i>
                </button>

            </li>
        `).join('');

        /* ─────────────────────────────────────────────────────────
           PANELS HTML
        ───────────────────────────────────────────────────────── */

        const panelsHTML = subcategories.map((sub, index) => {

            // Child categories
            const children = sub.subcategories || [];

            // console.log("Children:", children);

            // Split into columns of 5
            const columns = [];

            for (let i = 0; i < children.length; i += 5) {
                columns.push(children.slice(i, i + 5));
            }

            // Generate columns
            const columnsHTML = columns.map(column => `

                <div class="li-mega-col">

                    <ul>
                        ${column.map(child => `
                            <li>
                                <a href="shop.html?sub=${child.slug}">
                                    ${child.name}
                                </a>
                            </li>
                        `).join('')}
                    </ul>

                </div>

            `).join('');

            return `
                <div 
                    class="li-mega-panel ${index === 0 ? 'active' : ''}"
                    data-sub="${sub.slug}"
                >
                    ${columnsHTML}
                </div>
            `;
        }).join('');

        /* ─────────────────────────────────────────────────────────
           COMPLETE MEGA MENU
        ───────────────────────────────────────────────────────── */

        navParts.push(`

            <li class="li-nav-item mega-parent">

                <a href="${categoryLink}">
                    ${category.name}
                </a>

                <div class="li-mega-wrapper">

                    <!-- Sidebar -->
                    <div class="li-mega-sidebar">

                        <ul>
                            ${sidebarHTML}
                        </ul>

                    </div>

                    <!-- Content -->
                    <div class="li-mega-content">

                        ${panelsHTML}

                    </div>

                </div>

            </li>

        `);

    });

    /* ─────────────────────────────────────────────────────────────
       STATIC LINKS
    ───────────────────────────────────────────────────────────── */

    navParts.push(`

        <li class="li-nav-item">
            <a href="shop.html?sort=new" class="nav-accent">
                New Arrivals
            </a>
        </li>

        <li class="li-nav-item">
            <a href="shop.html?sort=sale" class="nav-sale">
                Sale
            </a>
        </li>

        <li class="li-nav-item">
            <a href="about-us.html">
                Our Story
            </a>
        </li>

        <li class="li-nav-item">
            <a href="blog.html">
                Loom Journal
            </a>
        </li>

    `);

    /* ─────────────────────────────────────────────────────────────
       RENDER NAV
    ───────────────────────────────────────────────────────────── */

    navList.innerHTML = navParts.join('');

    if (skeleton) {
        skeleton.style.display = 'none';
    }

    navList.style.display = 'flex';

    /* ─────────────────────────────────────────────────────────────
       MEGA MENU INTERACTIONS
    ───────────────────────────────────────────────────────────── */

    const megaButtons = navList.querySelectorAll('.li-mega-side-toggle');

    megaButtons.forEach(button => {

        const activatePanel = () => {

            // Current mega wrapper only
            const wrapper = button.closest('.li-mega-wrapper');

            if (!wrapper) return;

            // Current target panel
            const panel = wrapper.querySelector(
                `.li-mega-panel[data-sub="${button.dataset.sub}"]`
            );

            // Remove all active states
            wrapper.querySelectorAll(
                '.li-mega-side-item, .li-mega-panel'
            ).forEach(el => {
                el.classList.remove('active');
            });

            // Activate sidebar item
            button.closest('.li-mega-side-item')
                ?.classList.add('active');

            // Activate matching panel
            panel?.classList.add('active');
        };

        // Desktop hover
        button.addEventListener('mouseenter', activatePanel);

        // Mobile click
        button.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            activatePanel();
        });

    });

    // console.log("Navigation built successfully");

}

/* ═══════════════════════════════════════════════════════════════════════════
   MOBILE DRAWER BUILDER
═══════════════════════════════════════════════════════════════════════════ */
function buildDrawer(categories) {
    const container = document.getElementById('drawer-cats');
    const loading = document.getElementById('drawer-cats-loading');
    if (!container) return;
    if (loading) loading.style.display = 'none';

    container.innerHTML = categories.map(cat => {
        const subs = cat.subcategories || [];
        if (!subs.length) {
            return `<div class="li-drawer-cat">
                <a href="shop.html?category=${cat.slug}" class="li-drawer-cat-toggle">
                    ${cat.name}
                </a>
            </div>`;
        }
        const subsHTML = subs.map(sub => {
            const childLinks = (sub.children || []).map(ch =>
                `<a href="shop.html?sub=${ch.slug}">${ch.name}</a>`
            ).join('');
            return `<span class="li-drawer-sub-title">${sub.name}</span>${childLinks}`;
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
    const sub = btn.nextElementSibling;
    const isOpen = sub.classList.contains('open');
    // Close all
    document.querySelectorAll('.li-drawer-sub.open').forEach(s => s.classList.remove('open'));
    document.querySelectorAll('.li-drawer-cat-toggle.open').forEach(b => b.classList.remove('open'));
    if (!isOpen) {
        sub.classList.add('open');
        btn.classList.add('open');
    }
};

/* ═══════════════════════════════════════════════════════════════════════════
   CATEGORY GRID (Mosaic)
═══════════════════════════════════════════════════════════════════════════ */
function renderCategoryGrid(categories) {
    const grid = document.getElementById('loom-categories-grid');
    if (!grid || !categories.length) return;

    // Take first 5 for mosaic
    const cats = categories.slice(0, 5);
    grid.innerHTML = cats.map((cat, i) => `
    <div class="li-cat-tile ${i === 0 ? 'li-cat-tile--hero' : 'li-cat-tile--sm'}">
        <img src="${cat.image || cat.thumbnail || 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&q=70'}"
             alt="${cat.name}" loading="lazy">
        <div class="li-cat-tile-overlay">
            <h4>${cat.name}</h4>
            <span>${cat.product_count ? cat.product_count + ' styles' : 'Explore collection'}</span>
            <a href="shop.html?category=${cat.slug}" class="li-cat-tile-cta">Shop Now</a>
        </div>
    </div>`).join('');
}

/* ═══════════════════════════════════════════════════════════════════════════
   CATEGORY SCROLL PILLS
═══════════════════════════════════════════════════════════════════════════ */
function renderCatPills(categories) {
    const pills = document.getElementById('loom-cat-pills');
    if (!pills) return;
    // Flatten: top-level + subcategories as pills
    const items = [];
    categories.forEach(cat => {
        items.push({ name: cat.name, slug: cat.slug, image: cat.image });
        (cat.subcategories || []).forEach(sub => {
            if (sub.children && sub.children.length) {
                sub.children.slice(0, 2).forEach(ch => {
                    items.push({ name: ch.name, slug: ch.slug, image: cat.image });
                });
            }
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
    pills.innerHTML = items.slice(0, 12).map((item, i) => `
    <a href="shop.html?${item.slug.includes('-') ? 'sub' : 'category'}=${item.slug}" class="li-cat-pill">
        <div class="li-cat-pill-img">
            <img src="${item.image || fallbackImgs[i % fallbackImgs.length]}"
                 alt="${item.name}" loading="lazy">
        </div>
        <span>${item.name}</span>
    </a>`).join('');
}

/* ═══════════════════════════════════════════════════════════════════════════
   PRODUCT TABS
═══════════════════════════════════════════════════════════════════════════ */
const tabState = { loaded: {} };

async function loadTabProducts(tabKey) {
    if (tabState.loaded[tabKey]) return;
    tabState.loaded[tabKey] = true;

    const gridMap = {
        'new-arrivals': 'loom-new-arrivals',
        'best-sellers': 'loom-best-sellers',
        'sale': 'loom-sale'
    };
    const grid = document.getElementById(gridMap[tabKey]);
    if (!grid) return;

    grid.innerHTML = skeletonCards(8);

    try {
        let products = [];
        if (window.LoomAPI) {
            let data;
            if (tabKey === 'new-arrivals') data = await LoomAPI.Products.newArrivals(8);
            else if (tabKey === 'best-sellers') data = await LoomAPI.Products.selling(8);
            else if (tabKey === 'sale') data = await LoomAPI.Products.sale();

            products = data?.results || data?.data || data || [];
            console.log("the products for tab key is -- ",products);
        }
        if (!products || !products.length) throw new Error('empty');
        grid.innerHTML = products.map(window.LoomRender.productCard).join('');
    } catch {
        // Fallback mock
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

/* ═══════════════════════════════════════════════════════════════════════════
   HERO SLIDER
══════════════════════════════ ═════════════════════════════════════════════ */

let heroSlides = [
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=1800&q=80',
    'https://images.unsplash.com/photo-1583391733956-6c78276477e0?w=1800&q=80',
    'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=1800&q=80'
];
let heroCaptions = [
    { tag: "New Collection — Monsoon '26", h1: 'The Art of<br><em>Handwoven</em><br>Heritage', desc: 'Experience the timeless elegance of authentic Indian craftsmanship, delivered from villages to your doorstep.' },
    { tag: 'Kurtis & Sarees', h1: '<em>Handcrafted</em><br>for the Modern<br>Indian Woman', desc: 'Block-printed, ikat-woven and handloom sarees from Indias finest craft clusters.' },
    { tag: 'Fabric Stories', h1: 'Woven by<br>Artisan<br><em>Hands</em>', desc: 'Dupattas, stoles and yardage straight from the loom — each thread a story.' }
];

let heroCurrent = 0, heroTimer;

function switchHeroTo(i) {
    heroCurrent = i;
    const slide = document.querySelector('.li-hero-slide');
    if (slide && heroSlides[i]) {
        slide.style.transition = 'background-image 0.6s ease';
        slide.style.backgroundImage = `url('${heroSlides[i]}')`;
    }
    const cap = heroCaptions[i];
    if (cap) {
        const h1 = document.getElementById('heroH1');
        const tag = document.getElementById('heroTag');
        const desc = document.getElementById('heroDesc');
        if (h1) h1.innerHTML = cap.h1 || 'Loom Indica';
        if (tag) tag.textContent = cap.tag || '';
        if (desc) desc.textContent = cap.desc || '';
    }
    const thumbs = document.querySelectorAll('.li-hero-thumb');
    thumbs.forEach((t, idx) => t.classList.toggle('active', idx === i));
}

function attachHeroThumbListeners() {
    const thumbs = document.querySelectorAll('.li-hero-thumb');
    thumbs.forEach((t, i) => t.addEventListener('click', () => {
        clearInterval(heroTimer);
        switchHeroTo(i);
        heroTimer = setInterval(() => switchHeroTo((heroCurrent + 1) % heroSlides.length), 5000);
    }));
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
            const data = await LoomAPI.Banners.hero();
            const banners = data?.results || data?.data || data || [];
            if (banners.length > 0) {
                heroSlides = banners.map(b => b.image || 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=1800&q=80');
                heroCaptions = banners.map(b => ({
                    tag: b.tag || '',
                    h1: b.title || 'Loom Indica',
                    desc: b.subtitle || ''
                }));
                const thumbsWrap = document.getElementById('li-hero-thumbs');
                if (thumbsWrap) {
                    thumbsWrap.innerHTML = heroSlides.map((img, i) => `
                        <div class="li-hero-thumb ${i === 0 ? 'active' : ''}"><img src="${img}" alt="Slide ${i + 1}"></div>
                    `).join('');
                    attachHeroThumbListeners();
                }
            }
        }
    } catch (e) { console.error("Banner API error", e); }

    initHeroSlider();
}
/* ═══════════════════════════════════════════════════════════════════════════
   MOBILE DRAWER
═══════════════════════════════════════════════════════════════════════════ */
const drawer = document.getElementById('mobileDrawer');
const overlay = document.getElementById('drawerOverlay');
const menuBtn = document.getElementById('liBtnMenu');
const closeBtn = document.getElementById('drawerClose');

function openDrawer() { drawer.classList.add('open'); overlay.classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeDrawer() { drawer.classList.remove('open'); overlay.classList.remove('open'); document.body.style.overflow = ''; }