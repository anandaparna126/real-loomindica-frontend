/**
 * Loom Indica — Search Module
 * Live search with debounce, filters, sort, pagination
 * @version 1.0.0
 */
const LoomSearch = (() => {
  let state = { q: '', page: 1, limit: 12, total: 0, category: '', sort: 'relevance', loading: false, debounceTimer: null };

  async function init() {
    const p = new URLSearchParams(window.location.search);
    state.q        = p.get('q')        || '';
    state.category = p.get('category') || '';
    state.sort     = p.get('sort')     || 'relevance';

    const input = document.getElementById('search-main-input');
    if (input) {
      input.value = state.q;
      input.addEventListener('input', e => {
        clearTimeout(state.debounceTimer);
        state.debounceTimer = setTimeout(() => {
          state.q = e.target.value.trim(); state.page = 1;
          if (state.q.length > 1) { runSearch(); updateURL(); }
          else if (!state.q) clearResults();
        }, 400);
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { clearTimeout(state.debounceTimer); state.q = input.value.trim(); state.page = 1; runSearch(); updateURL(); }
      });
    }

    // Category filter tabs
    document.querySelectorAll('[data-search-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-search-cat]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.category = btn.dataset.searchCat; state.page = 1; runSearch();
      });
    });

    // Sort
    const sortEl = document.getElementById('search-sort');
    if (sortEl) { sortEl.value = state.sort; sortEl.addEventListener('change', () => { state.sort = sortEl.value; state.page = 1; runSearch(); }); }

    if (state.q) runSearch();
    else showSuggestions();
  }

  async function runSearch() {
    if (state.loading || !state.q) return;
    state.loading = true;
    const grid = document.getElementById('search-results-grid');
    const emptyState = document.getElementById('search-empty');
    const resultsSection = document.getElementById('search-results-section');
    if (emptyState) emptyState.classList.add('d-none');
    if (resultsSection) resultsSection.classList.remove('d-none');
    if (grid) grid.innerHTML = Array(6).fill(0).map(() => `
      <div class="col-lg-3 col-md-4 col-6">
        <div class="product-card-skeleton shimmer" style="height:320px;border-radius:16px"></div>
      </div>`).join('');
    setEl('search-query-display', `"${state.q}"`);

    try {
      const params = { q: state.q, page: state.page, limit: state.limit };
      if (state.category) params.category = state.category;
      if (state.sort && state.sort !== 'relevance') params.sort = state.sort;
      const data = await LoomAPI.Products.list(params);
      state.total = data.count || 0;
      setEl('search-result-count', state.total);
      renderResults(grid, data.results || []);
      renderPagination(state.total);
    } catch {
      if (grid) grid.innerHTML = `<div class="col-12 text-center py-5"><p class="text-muted">Search failed. Please try again.</p></div>`;
    }
    state.loading = false;
  }

  function renderResults(grid, products) {
    if (!products.length) {
      if (grid) grid.innerHTML = '';
      const empty = document.getElementById('search-empty');
      if (empty) empty.classList.remove('d-none');
      return;
    }
    grid.innerHTML = products.map(p => LoomUtils.buildProductCard(p)).join('');
    LoomUtils.bindProductCardEvents();
  }

  function renderPagination(total) {
    const el = document.getElementById('search-pagination');
    if (!el) return;
    const pages = Math.ceil(total / state.limit);
    if (pages <= 1) { el.innerHTML = ''; return; }
    let html = '<ul class="pagination justify-content-center gap-1">';
    html += `<li class="page-item ${state.page===1?'disabled':''}"><button class="page-link" data-page="${state.page-1}"><i class="ri-arrow-left-s-line"></i></button></li>`;
    for (let i = 1; i <= pages; i++) html += `<li class="page-item ${i===state.page?'active':''}"><button class="page-link" data-page="${i}">${i}</button></li>`;
    html += `<li class="page-item ${state.page===pages?'disabled':''}"><button class="page-link" data-page="${state.page+1}"><i class="ri-arrow-right-s-line"></i></button></li></ul>`;
    el.innerHTML = html;
    el.querySelectorAll('[data-page]').forEach(btn => btn.addEventListener('click', () => {
      const pg = parseInt(btn.dataset.page);
      if (pg < 1 || pg > pages || pg === state.page) return;
      state.page = pg; runSearch(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
  }

  async function showSuggestions() {
    // Load trending/popular products when no query
    try {
      const data = await LoomAPI.Products.list({ sort: 'popular', limit: 8 });
      const el = document.getElementById('trending-products-grid');
      if (!el || !data.results?.length) return;
      el.innerHTML = data.results.map(p => LoomUtils.buildProductCard(p)).join('');
      LoomUtils.bindProductCardEvents();
      const trendingSection = document.getElementById('trending-section');
      if (trendingSection) trendingSection.classList.remove('d-none');
    } catch {}
  }

  function clearResults() {
    const grid = document.getElementById('search-results-grid');
    const resultsSection = document.getElementById('search-results-section');
    if (grid) grid.innerHTML = '';
    if (resultsSection) resultsSection.classList.add('d-none');
    showSuggestions();
  }

  function updateURL() {
    const url = new URL(window.location.href);
    if (state.q) url.searchParams.set('q', state.q); else url.searchParams.delete('q');
    window.history.replaceState({}, '', url);
  }

  function setEl(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

  return { init };
})();

window.LoomSearch = LoomSearch;
document.addEventListener('DOMContentLoaded', () => LoomSearch.init());
