/**
 * Loom Indica — Utility Functions
 * Shared helpers used across all modules
 *
 * @author Loom Indica Dev Team
 * @version 1.0.0
 */

const LoomUtils = (() => {

  /**
   * Format price to Indian Rupee format
   * @param {number} amount
   * @param {boolean} showSymbol
   * @returns {string}
   */
  function formatPrice(amount, showSymbol = true) {
    const num = parseFloat(amount) || 0;
    const formatted = num.toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    return showSymbol ? `₹${formatted}` : formatted;
  }

  /**
   * Calculate discount percentage
   * @param {number} originalPrice
   * @param {number} salePrice
   * @returns {number}
   */
  function discountPercent(originalPrice, salePrice) {
    if (!originalPrice || originalPrice <= salePrice) return 0;
    return Math.round(((originalPrice - salePrice) / originalPrice) * 100);
  }

  /**
   * Generate star rating HTML
   * @param {number} rating — 0 to 5
   * @param {number} count — review count
   * @returns {string} HTML
   */
  function starRatingHTML(rating = 0, count = 0) {
    const full  = Math.floor(rating);
    const half  = rating % 1 >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    let stars = '';
    for (let i = 0; i < full;  i++) stars += '<i class="ri-star-fill"></i>';
    for (let i = 0; i < half;  i++) stars += '<i class="ri-star-half-fill"></i>';
    for (let i = 0; i < empty; i++) stars += '<i class="ri-star-line"></i>';
    return `<span class="loom-stars">${stars}</span>${count ? `<span class="loom-review-count">(${count})</span>` : ''}`;
  }

  /**
   * Truncate text to a max length
   * @param {string} text
   * @param {number} maxLength
   * @returns {string}
   */
  function truncate(text, maxLength = 80) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '…' : text;
  }

  /**
   * Build a product card HTML (reusable across pages)
   * @param {Object} product
   * @returns {string} HTML
   */
  function buildProductCard(product) {
    const discount = discountPercent(product.mrp, product.price);
    const badge = product.is_new ? '<span class="badge-new">New</span>' :
                  product.is_sale ? `<span class="badge-sale">-${discount}%</span>` :
                  product.is_trending ? '<span class="badge-hot">Hot</span>' : '';
    const image = product.thumbnail || product.images?.[0] || '../assets/images/placeholder.jpg';
    const hoverImage = product.images?.[1] || image;

    return `
      <div class="product-box style-5" data-product-id="${product.id}">
        <div class="product-image">
          <a href="product.html?slug=${product.slug}">
            <img src="${image}" class="img-fluid" alt="${product.name}" loading="lazy">
            <img src="${hoverImage}" class="img-fluid hover-image" alt="${product.name}" loading="lazy">
          </a>
          ${badge}
          <ul class="product-option">
            <li data-bs-toggle="tooltip" title="Wishlist">
              <a href="javascript:void(0)" class="loom-wishlist-btn" data-id="${product.id}">
                <i class="isax isax-heart"></i>
              </a>
            </li>
            <li data-bs-toggle="tooltip" title="Quick View">
              <a href="javascript:void(0)" data-bs-toggle="modal" data-bs-target="#quickView"
                 class="loom-quickview-btn" data-id="${product.id}">
                <i class="isax isax-eye"></i>
              </a>
            </li>
          </ul>
        </div>
        <div class="product-detail">
          ${product.category ? `<span class="product-category">${product.category}</span>` : ''}
          <a href="product.html?slug=${product.slug}">
            <h6 class="product-name">${product.name}</h6>
          </a>
          <div class="price-wrap">
            <h5 class="price">${formatPrice(product.price)}</h5>
            ${product.mrp && product.mrp > product.price
              ? `<del class="price-old">${formatPrice(product.mrp)}</del>`
              : ''
            }
          </div>
          ${product.rating ? starRatingHTML(product.rating, product.review_count) : ''}
          <div class="product-color-wrap">
            ${(product.colors || []).slice(0, 4).map(c => `
              <span class="color-dot" style="background:${c.hex}" title="${c.name}"></span>
            `).join('')}
          </div>
          <button class="btn btn-cart loom-add-to-cart-btn" data-id="${product.id}">
            Add to Cart <i class="isax isax-shopping-cart"></i>
          </button>
        </div>
      </div>`;
  }

  /**
   * Build skeleton loader cards (for loading state)
   * @param {number} count
   * @returns {string} HTML
   */
  function buildSkeletonCards(count = 4) {
    return Array(count).fill(0).map(() => `
      <div class="product-box style-5 loom-skeleton">
        <div class="skeleton-img pulse"></div>
        <div class="product-detail">
          <div class="skeleton-line short pulse"></div>
          <div class="skeleton-line pulse"></div>
          <div class="skeleton-line medium pulse"></div>
        </div>
      </div>`).join('');
  }

  /**
   * Show toast notification
   * @param {string} message
   * @param {'success'|'error'|'info'|'warning'} type
   * @param {number} duration — ms
   */
  function showToast(message, type = 'success', duration = 3000) {
    const container = document.getElementById('loom-toast-container') || createToastContainer();
    const toast = document.createElement('div');
    toast.className = `loom-toast loom-toast--${type}`;
    const icons = { success: 'ri-checkbox-circle-line', error: 'ri-error-warning-line',
                    info: 'ri-information-line', warning: 'ri-alert-line' };
    toast.innerHTML = `
      <i class="${icons[type] || icons.info}"></i>
      <span>${message}</span>
      <button class="loom-toast-close" onclick="this.parentElement.remove()">
        <i class="ri-close-line"></i>
      </button>`;
    container.appendChild(toast);
    // Animate in
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }

  function createToastContainer() {
    const el = document.createElement('div');
    el.id = 'loom-toast-container';
    document.body.appendChild(el);
    return el;
  }

  /**
   * Get URL query parameter
   * @param {string} name
   * @returns {string|null}
   */
  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /**
   * Debounce function
   * @param {Function} fn
   * @param {number} delay
   * @returns {Function}
   */
  function debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  /**
   * Slugify a string
   * @param {string} str
   * @returns {string}
   */
  function slugify(str) {
    return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  /**
   * Format date to readable Indian format
   * @param {string} dateStr
   * @returns {string}
   */
  function formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  /**
   * Scroll to element smoothly
   * @param {string|HTMLElement} target
   * @param {number} offset
   */
  function scrollTo(target, offset = 80) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  /**
   * Render empty state in a container
   * @param {HTMLElement} container
   * @param {string} message
   * @param {string} icon
   */
  function renderEmpty(container, message = 'No items found', icon = 'ri-search-line') {
    if (!container) return;
    container.innerHTML = `
      <div class="loom-empty-state">
        <i class="${icon}"></i>
        <p>${message}</p>
      </div>`;
  }

  /**
   * Render API error state in a container
   * @param {HTMLElement} container
   * @param {string} message
   */
  function renderError(container, message = 'Something went wrong. Please try again.') {
    if (!container) return;
    container.innerHTML = `
      <div class="loom-error-state">
        <i class="ri-wifi-off-line"></i>
        <p>${message}</p>
        <button class="btn btn-outline-primary btn-sm" onclick="location.reload()">Retry</button>
      </div>`;
  }

  return {
    formatPrice, discountPercent, starRatingHTML, truncate,
    buildProductCard, buildSkeletonCards,
    showToast, getParam, debounce, slugify, formatDate,
    scrollTo, renderEmpty, renderError,
  };
})();

window.LoomUtils = LoomUtils;
