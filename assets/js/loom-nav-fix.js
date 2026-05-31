/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Nav + Search Fix  (loom-nav-fix.js)
 *
 * WHAT THIS FILE DOES
 * ────────────────────
 * loom-nav.js is well-written but has a wiring gap:
 *  1. LoomLiveSearch.init() was never called from any HTML page.
 *  2. The header `.li-search-input` has `pointer-events:none` in loom-nav.css
 *     (intentional — the overlay intercepts), but without init() being called
 *     the overlay never attaches, so the search bar appears frozen.
 *  3. The inline <script> in index.html references drawer vars (menuBtn etc.)
 *     that are already wired inside loom-nav.js — causing double-binding or
 *     "variable not defined" errors depending on load order.
 *  4. `LoomLiveSearch.wireHeaderSearch()` correctly attaches focus/click on
 *     `.li-search-input`, but only after init() runs.
 *
 * HOW TO USE
 * ──────────
 * Load this file AFTER loom-nav.js in every page that has the header:
 *
 *   <script src="../assets/js/loom-nav.js"></script>
 *   <script src="../assets/js/loom-nav-fix.js"></script>   ← add this
 *
 * Then in the page's inline <script> or DOMContentLoaded handler, remove any
 * duplicate drawer wiring (menuBtn.addEventListener etc.) because loom-nav.js
 * already handles those at the module level.
 *
 * LOAD ORDER for index.html
 * ──────────────────────────
 *   loom-cache.js
 *   loom-utils.js
 *   loom-api.js
 *   loom-store.js
 *   loom-auth.js
 *   loom-nav.js        ← defines buildNav, buildDrawer, LoomLiveSearch, etc.
 *   loom-nav-fix.js    ← this file: calls init(), fixes pointer-events
 *   loom-cart.js
 *   loom-wishlist.js
 * ═══════════════════════════════════════════════════════════════════════════
 */

(function () {
  'use strict';

  /* ── Run after DOM is ready ── */
  function onReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  onReady(function () {

    /* ══════════════════════════════════════════════════════════════════
       FIX 1 — Initialise the Live Search overlay
       LoomLiveSearch is defined in loom-nav.js but init() was never called.
    ══════════════════════════════════════════════════════════════════ */
    if (window.LoomLiveSearch && typeof LoomLiveSearch.init === 'function') {
      LoomLiveSearch.init();
    }

    /* ══════════════════════════════════════════════════════════════════
       FIX 2 — Re-enable pointer events on the header search input
       loom-nav.css sets `pointer-events:none` on .li-search-input so the
       overlay can intercept, but once the overlay is wired we must still
       allow the click/focus on the visible input to open the overlay.
       We do this by making the whole `.li-search-wrap` a click target that
       opens the overlay, while the input itself remains visually normal.
    ══════════════════════════════════════════════════════════════════ */
    const searchWrap  = document.querySelector('.li-search-wrap');
    const searchInput = document.querySelector('.li-search-input');
    const searchBtn   = document.querySelector('.li-search-btn');
    const catFilter   = document.getElementById('searchCatFilter');

    if (searchWrap && window.LoomLiveSearch) {
      /* Make the input physically focusable/typeable again */
      if (searchInput) {
        searchInput.style.pointerEvents = 'auto';
        searchInput.style.cursor        = 'text';

        /* On focus → open overlay, transfer whatever the user typed */
        searchInput.addEventListener('focus', () => {
          LoomLiveSearch.open(searchInput.value);
        });

        /* On keydown → open overlay so user can keep typing there */
        searchInput.addEventListener('keydown', (e) => {
          if (e.key !== 'Tab' && e.key !== 'Escape') {
            LoomLiveSearch.open(searchInput.value);
          }
        });
      }

      /* Search button click → open overlay */
      if (searchBtn) {
        searchBtn.addEventListener('click', (e) => {
          e.preventDefault();
          LoomLiveSearch.open(searchInput?.value || '');
        });
      }

      /* Clicking anywhere on the wrap → open overlay */
      searchWrap.addEventListener('click', () => {
        LoomLiveSearch.open(searchInput?.value || '');
      });
    }

    /* ══════════════════════════════════════════════════════════════════
       FIX 3 — Category filter select syncs to overlay
       When the user changes the category dropdown in the header,
       keep the overlay's internal select in sync.
    ══════════════════════════════════════════════════════════════════ */
    if (catFilter) {
      catFilter.addEventListener('change', () => {
        const overlaySelect = document.getElementById('soCatSel');
        if (overlaySelect) {
          overlaySelect.value = catFilter.value;
        }
      });
    }

    /* ══════════════════════════════════════════════════════════════════
       FIX 4 — Mobile drawer: safe double-bind guard
       loom-nav.js already binds menuBtn/closeBtn/overlay at module scope.
       The inline <script> in index.html also tries to bind them, which can
       cause double-firing. We expose safe wrappers here so the inline script
       can safely call them without checking for loom-nav.js internals.
    ══════════════════════════════════════════════════════════════════ */
    window.loomOpenDrawer  = function () {
      const drawer  = document.getElementById('mobileDrawer');
      const overlay = document.getElementById('drawerOverlay');
      drawer?.classList.add('open');
      overlay?.classList.add('open');
      document.body.style.overflow = 'hidden';
    };
    window.loomCloseDrawer = function () {
      const drawer  = document.getElementById('mobileDrawer');
      const overlay = document.getElementById('drawerOverlay');
      drawer?.classList.remove('open');
      overlay?.classList.remove('open');
      document.body.style.overflow = '';
    };

    /* Safe re-wire (no-op if already bound by loom-nav.js) */
    const menuBtn  = document.getElementById('liBtnMenu');
    const closeBtn = document.getElementById('drawerClose');
    const dOverlay = document.getElementById('drawerOverlay');

    if (menuBtn  && !menuBtn._loomBound)  { menuBtn.addEventListener('click',  window.loomOpenDrawer);  menuBtn._loomBound  = true; }
    if (closeBtn && !closeBtn._loomBound) { closeBtn.addEventListener('click', window.loomCloseDrawer); closeBtn._loomBound = true; }
    if (dOverlay && !dOverlay._loomBound) { dOverlay.addEventListener('click', window.loomCloseDrawer); dOverlay._loomBound = true; }

    /* ══════════════════════════════════════════════════════════════════
       FIX 5 — Keyboard shortcut: press "/" or Ctrl+K to open search
    ══════════════════════════════════════════════════════════════════ */
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);
      const overlay  = document.getElementById('loom-search-overlay');
      const isOpen   = overlay?.classList.contains('open');

      /* Ctrl/Cmd + K → open */
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (window.LoomLiveSearch) LoomLiveSearch.open();
        return;
      }
      /* "/" key (not when typing) → open */
      if (e.key === '/' && !isTyping && !isOpen) {
        e.preventDefault();
        if (window.LoomLiveSearch) LoomLiveSearch.open();
      }
    });

    /* ══════════════════════════════════════════════════════════════════
       FIX 6 — CSS patch injected at runtime
       Override the loom-nav.css `pointer-events:none` rule that blocks
       the header input, and add a subtle "click to search" cursor hint.
    ══════════════════════════════════════════════════════════════════ */
    const style = document.createElement('style');
    style.id    = 'loom-nav-fix-styles';
    style.textContent = `
      /* ── loom-nav-fix: restore pointer events on search input ── */
      .li-search-wrap .li-search-input {
        pointer-events: auto !important;
        cursor: text !important;
      }

      /* ── Subtle keyboard shortcut hint in the search bar ── */
    //   .li-search-wrap::after {
    //     content: 'Ctrl K';
    //     position: absolute;
    //     right: 54px;               /* just left of the search button */
    //     top: 50%;
    //     transform: translateY(-50%);
    //     font-size: 10px;
    //     font-weight: 700;
    //     color: var(--loom-text-muted, #6C6C80);
    //     background: var(--loom-bg-warm, #F3EDE1);
    //     border: 1px solid var(--loom-border, #E8E2D8);
    //     border-radius: 4px;
    //     padding: 2px 6px;
    //     letter-spacing: 0.04em;
    //     pointer-events: none;
    //     display: none;             /* shown only on desktop ≥ 992px */
    //   }
      @media (min-width: 992px) {
        .li-search-wrap { position: relative; }
        .li-search-wrap::after { display: block; }
      }
      @media (max-width: 768px) {
        .li-search-wrap::after { display: none; }
      }

      /* ── Search overlay: ensure it sits above everything ── */
      #loom-search-overlay {
        z-index: 10000 !important;
      }

      /* ── Mega nav: ensure wrapper is above sticky header ── */
      .li-mega-wrapper {
        z-index: 9999 !important;
      }
    `;
    if (!document.getElementById('loom-nav-fix-styles')) {
      document.head.appendChild(style);
    }

    /* ══════════════════════════════════════════════════════════════════
       FIX 7 — Populate search overlay category select from header select
       The overlay's soCatSel is populated in LoomLiveSearch.cacheRefs()
       which copies from #searchCatFilter. But if cacheRefs() ran before
       categories were loaded (and searchCatFilter was still empty), we
       need to re-sync when categories finally load.
    ══════════════════════════════════════════════════════════════════ */
    function syncOverlayCatSelect() {
      const pageSel    = document.getElementById('searchCatFilter');
      const overlaySel = document.getElementById('soCatSel');
      if (pageSel && overlaySel && pageSel.options.length > 1) {
        overlaySel.innerHTML = pageSel.innerHTML;
      }
    }

    /* Watch for category select to be populated (buildNav does this) */
    const catSelObs = new MutationObserver(() => {
      const pageSel = document.getElementById('searchCatFilter');
      if (pageSel && pageSel.options.length > 1) {
        syncOverlayCatSelect();
        catSelObs.disconnect();
      }
    });
    const pageCatSel = document.getElementById('searchCatFilter');
    if (pageCatSel) {
      catSelObs.observe(pageCatSel, { childList: true });
    }

    console.log('[LoomNav Fix] ✓ Search overlay wired, pointer-events restored, keyboard shortcuts active');
  });

})();