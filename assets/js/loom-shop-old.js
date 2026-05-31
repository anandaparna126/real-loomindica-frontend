/**
 * Loom Indica — Shop Page Script
 * Dynamic product listing with filters, sort, pagination
 */

const LoomShop = (() => {
  // State
  let state = {
    page: 1, limit: 12, total: 0,
    filters: {}, sort: 'newest',
    loading: false, hasMore: true,
  };

  const grid = () => document.getElementById('loom-products-grid');
  const counter = () => document.getElementById('loom-product-count');
  const loader = () => document.getElementById('loom-load-more-btn');

  // ─── INIT ─────────────────────────────────────────────────────────────────
  async function init() {
    readUrlParams();
    await Promise.all([loadCategories(), loadProducts(true)]);
    bindFilters();
    bindSort();
    bindLoadMore();
    bindSearch();
    syncFilterUI();
  }

  // ─── READ URL PARAMS ──────────────────────────────────────────────────────
  function readUrlParams() {
    const p = new URLSearchParams(window.location.search);
    if (p.get('category')) state.filters.category = p.get('category');
    if (p.get('subcategory')) state.filters.subcategory = p.get('subcategory');
    if (p.get('collection')) state.filters.collection = p.get('collection');
    if (p.get('fabric')) state.filters.fabric = p.get('fabric');
    if (p.get('is_sale')) state.filters.is_sale = 'true';
    if (p.get('sort')) state.sort = p.get('sort');
    if (p.get('search')) state.filters.search = p.get('search');
    if (p.get('min_price')) state.filters.min_price = p.get('min_price');
    if (p.get('max_price')) state.filters.max_price = p.get('max_price');

    // Update page heading
    const heading = document.getElementById('loom-shop-heading');
    if (heading) {
      if (state.filters.category) heading.textContent = formatLabel(state.filters.category);
      else if (state.filters.collection) heading.textContent = formatLabel(state.filters.collection);
      else if (state.filters.is_sale) heading.textContent = 'Sale';
      else if (state.filters.search) heading.textContent = `Search: "${state.filters.search}"`;
    }
  }

  function formatLabel(str) {
    return str.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  // ─── LOAD PRODUCTS ────────────────────────────────────────────────────────
  async function loadProducts(reset = false) {
    if (state.loading) return;
    state.loading = true;
    if (reset) { state.page = 1; state.hasMore = true; }

    const g = grid();
    if (reset && g) g.innerHTML = LoomUtils.buildSkeletonCards(state.limit);
    if (loader()) loader().disabled = true;

    try {
      const params = {
        ...state.filters,
        sort: state.sort,
        page: state.page,
        limit: state.limit,
      };
      const datas = await LoomAPI.Products.list(params);
      const data = datas.data;
      console.log("the product list are ..", data);
      const products = data?.results || data || [];
      state.total = data?.count || products.length;
      state.hasMore = !!data?.next;

      if (reset) g.innerHTML = '';
      if (!products.length && reset) {
        LoomUtils.renderEmpty(g, 'No products found. Try adjusting your filters.', 'ri-shopping-bag-line');
      } else {
        products.forEach(p => {
          const div = document.createElement('div');
          div.className = 'col-6 col-md-4 col-xl-3';
          div.innerHTML = LoomUtils.buildProductCard(p);
          g.appendChild(div);
        });
        LoomCart.attachAddToCartButtons(g);
        LoomWishlist.attachWishlistButtons(g);
      }

      if (counter()) counter().textContent = state.total;
      if (loader()) { loader().style.display = state.hasMore ? '' : 'none'; loader().disabled = false; }
    } catch (e) {
      if (reset) LoomUtils.renderError(grid());
    } finally {
      state.loading = false;
    }
  }

  // ─── CATEGORIES SIDEBAR ───────────────────────────────────────────────────
  async function loadCategories() {
    const el = document.getElementById('loom-category-list');
    if (!el) return;
    const catss = await LoomCache.fetchWithCache('categories', LoomAPI.Categories.all, LoomCache.TTL.categories).catch(() => []);
    const cats = catss.data;  
    console.log("the categories are ...", cats);
    if (!cats?.length) return;
    el.innerHTML = (cats || []).map(c => `
      <li>
        <div class="filter-check">
          <input type="checkbox" id="cat-${c.slug}" value="${c.slug}" class="loom-cat-filter"
            ${state.filters.category === c.slug ? 'checked' : ''}>
          <label for="cat-${c.slug}">${c.name} <span class="count">(${c.product_count || 0})</span></label>
        </div>
        ${c.subcategories?.length ? `<ul class="sub-cats ms-3 mt-1">${c.subcategories.map(s => `
          <li><div class="filter-check">
            <input type="checkbox" id="sub-${s.slug}" value="${s.slug}" class="loom-subcat-filter"
              ${state.filters.subcategory === s.slug ? 'checked' : ''}>
            <label for="sub-${s.slug}">${s.name}</label>
          </div></li>`).join('')}</ul>` : ''}
      </li>`).join('');
  }

  // ─── BIND FILTERS ─────────────────────────────────────────────────────────
  function bindFilters() {
    // Category checkboxes
    document.getElementById('loom-category-list')?.addEventListener('change', e => {
      if (e.target.matches('.loom-cat-filter')) {
        document.querySelectorAll('.loom-cat-filter').forEach(cb => { if (cb !== e.target) cb.checked = false; });
        state.filters.category = e.target.checked ? e.target.value : undefined;
        state.filters.subcategory = undefined;
        applyFilters();
      }
      if (e.target.matches('.loom-subcat-filter')) {
        state.filters.subcategory = e.target.checked ? e.target.value : undefined;
        applyFilters();
      }
    });

    // Price range
    document.getElementById('loom-price-apply')?.addEventListener('click', () => {
      state.filters.min_price = document.getElementById('loom-min-price')?.value || undefined;
      state.filters.max_price = document.getElementById('loom-max-price')?.value || undefined;
      applyFilters();
    });

    // Size filters
    document.querySelectorAll('.loom-size-filter').forEach(btn => {
      btn.addEventListener('click', () => {
        const active = btn.classList.toggle('active');
        const selected = [...document.querySelectorAll('.loom-size-filter.active')].map(b => b.dataset.size);
        state.filters.size = selected.join(',') || undefined;
        applyFilters();
      });
    });

    // Clear all filters
    document.getElementById('loom-clear-filters')?.addEventListener('click', () => {
      state.filters = {};
      document.querySelectorAll('.loom-cat-filter, .loom-subcat-filter').forEach(cb => cb.checked = false);
      document.querySelectorAll('.loom-size-filter').forEach(b => b.classList.remove('active'));
      const minEl = document.getElementById('loom-min-price');
      const maxEl = document.getElementById('loom-max-price');
      if (minEl) minEl.value = '';
      if (maxEl) maxEl.value = '';
      applyFilters();
    });
  }

  function bindSort() {
    document.getElementById('loom-sort-select')?.addEventListener('change', e => {
      state.sort = e.target.value;
      applyFilters();
    });
  }

  function bindLoadMore() {
    document.getElementById('loom-load-more-btn')?.addEventListener('click', () => {
      state.page++;
      loadProducts(false);
    });
  }

  function bindSearch() {
    const input = document.getElementById('loom-shop-search');
    if (!input) return;
    input.addEventListener('input', LoomUtils.debounce(e => {
      state.filters.search = e.target.value.trim() || undefined;
      applyFilters();
    }, 400));
  }

  function applyFilters() { loadProducts(true); updateUrl(); }

  function updateUrl() {
    const p = new URLSearchParams();
    Object.entries(state.filters).forEach(([k, v]) => { if (v) p.set(k, v); });
    if (state.sort !== 'newest') p.set('sort', state.sort);
    window.history.replaceState({}, '', '?' + p.toString());
  }

  function syncFilterUI() {
    const sortEl = document.getElementById('loom-sort-select');
    if (sortEl) sortEl.value = state.sort;
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => LoomShop.init());
