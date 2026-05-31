/**
 * Loom Indica — Central API Layer
 * All backend communication happens here.
 * Django REST API with Token Authentication.
 *
 * Base URL: change LOOM_API_BASE to your live API URL
 */

const LoomAPI = (() => {
  // ─── CONFIG ────────────────────────────────────────────────────────────────
  // const BASE =  'http://34.231.15.242:8001/api/v1';   // ← Change to your Django URL
  const BASE = 'https://loomindica.com/api/v1'; // ← Production API URL (CORS enabled)
  const TOKEN_KEY = 'loom_auth_token';

  // ─── INTERNALS ─────────────────────────────────────────────────────────────
  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function buildHeaders(auth = false, extra = {}) {
    const headers = { 'Content-Type': 'application/json', ...extra };
    if (auth) {
      const token = getToken();
      if (token) headers['Authorization'] = `Token ${token}`;
    }
    return headers;
  }

  async function request(method, path, body = null, auth = false) {
    const options = {
      method,
      headers: buildHeaders(auth),
    };
    if (body) options.body = JSON.stringify(body);

    try {
      const res = await fetch(`${BASE}${path}`, options);
      if (res.status === 401) {
        // Token expired — clear auth and redirect to login
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem('loom_user');
        window.dispatchEvent(new CustomEvent('loom:auth:expired'));
        return null;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw { status: res.status, message: err.detail || err.message || 'Request failed' };
      }
      return res.status === 204 ? null : await res.json();
    } catch (e) {
      console.error(`[LoomAPI] ${method} ${path}`, e);
      throw e;
    }
  }

  const get    = (path, auth = false) => request('GET', path, null, auth);
  const post   = (path, body, auth = false) => request('POST', path, body, auth);
  const put    = (path, body, auth = false) => request('PUT', path, body, auth);
  const patch  = (path, body, auth = false) => request('PATCH', path, body, auth);
  const del    = (path, auth = false) => request('DELETE', path, null, auth);

  // Build query string from params object
  function qs(params = {}) {
    const p = Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== '');
    return p.length ? '?' + new URLSearchParams(p).toString() : '';
  }

  // ─── ENDPOINTS ─────────────────────────────────────────────────────────────

  /* ── Auth ── */
  const Auth = {
    login:          (data)     => post('/auth/login/', data),
    register:       (data)     => post('/auth/register/', data),
    logout:         ()         => post('/auth/logout/', {}, true),
    me:             ()         => get('/auth/me/', true),
    updateProfile:  (data)     => patch('/auth/me/', data, true),
    forgotPassword: (email)    => post('/auth/forgot-password/', { email }),
    resetPassword:  (data)     => post('/auth/reset-password/', data),
    changePassword: (data)     => post('/auth/change-password/', data, true),
  };

  /* ── Categories ── */
  const Categories = {
    all:        ()     => get('/categories/'),
    featured:   ()     => get('/categories/?featured=true'),
    bySlug:     (slug) => get(`/categories/${slug}/`),
  };

  /* ── Products ── */
  const Products = {
    list: (params = {}) => get(`/products/${qs(params)}`),
    // params: category, subcategory, min_price, max_price,
    //         color, size, sort, page, limit, search

    bySlug:       (slug)   => get(`/products/${slug}/`),
    featured:     ()       => get('/products/featured/'),
    newArrivals:  (limit=8)=> get(`/products/new-arrivals/?limit=${limit}`),
    selling:      (limit=8)=> get(`/products/best-sellers/?limit=${limit}`),
    sale:         ()       => get('/products/sale/'),
    related:      (slug)   => get(`/products/${slug}/related/`),
    search:       (q, params={}) => get(`/products/search/${qs({q, ...params})}`),
  };

  /* ── Banners ── */
  const Banners = {
    hero:    () => get('/banners/?type=hero'),
    feature: () => get('/banners/?type=feature'),
    all:     () => get('/banners/'),
  };

  /* ── Cart (server-side — auth required) ── */
  const Cart = {
    get:       ()              => get('/cart/', true),
    add:       (data)          => post('/cart/', data, true),
    // data: { product_id, variant_id, quantity, size, color }
    update:    (itemId, data)  => patch(`/cart/${itemId}/`, data, true),
    remove:    (itemId)        => del(`/cart/${itemId}/`, true),
    clear:     ()              => del('/cart/clear/', true),
    applyCoupon: (code)        => post('/cart/coupon/', { code }, true),
    removeCoupon:()            => del('/cart/coupon/', true),
  };

  /* ── Wishlist ── */
  const Wishlist = {
    get:    ()          => get('/wishlist/', true),
    add:    (productId) => post('/wishlist/', { product_id: productId }, true),
    remove: (productId) => del(`/wishlist/${productId}/`, true),
  };

  /* ── Orders ── */
  const Orders = {
    place:   (data)    => post('/orders/', data, true),
    list:    ()        => get('/orders/', true),
    detail:  (orderId) => get(`/orders/${orderId}/`, true),
    track:   (orderId) => get(`/orders/${orderId}/tracking/`, true),
    cancel:  (orderId,data) => post(`/orders/${orderId}/cancel/`, data, true),
    requestReturn: (orderId, data) => post(`/orders/${orderId}/return/`, data, true),
  };

  /* ── Checkout ── */
  const Checkout = {
    initRazorpay:  (data) => post('/checkout/razorpay/init/', data, true),
    verifyPayment: (data) => post('/checkout/razorpay/verify/', data, true),
    // Addresses
    getAddresses:  ()      => get('/addresses/', true),
    addAddress:    (data)  => post('/addresses/', data, true),
    updateAddress: (id, d) => put(`/addresses/${id}/`, d, true),
    deleteAddress: (id)    => del(`/addresses/${id}/`, true),
  };

  /* ── Blogs ── */
  // const Blogs = {
  //   list:   (params={}) => get(`/blogs/${qs(params)}`),
  //   bySlug: (slug)      => get(`/blogs/${slug}/`),
  //   recent: (limit=4)   => get(`/blogs/?limit=${limit}&sort=newest`),
  // };

   const Blogs = {
 
    /* ── LIST — website blog index page
       Only shows published posts.
       params: { category, tag, search, sort, page, per_page, featured } */
    list: (params = {}) => get(`/blog/${qs({ status: 'published', ...params })}`),
 
    /* ── SINGLE post by slug (blog-detail.html) */
    bySlug: (slug) => get(`/blog/${slug}/`),
 
    /* ── FEATURED — for homepage "Loom Journal" widget
       NEW endpoint — backend should filter featured=true, status=published */
    featured: (limit = 3) => get(`/blog/featured/${qs({ limit })}`),
 
    /* ── RECENT — latest N published posts */
    recent: (limit = 4) => get(`/blog/${qs({ status: 'published', sort: 'newest', per_page: limit })}`),
 
    /* ── STATS — admin & potentially a public version */
    stats: () => get('/blog/stats/'),
 
    /* ── CATEGORIES — distinct list of blog categories (NEW)
       Ask backend: GET /blog/categories/ → { data: ["Craft Stories", ...] } */
    categories: () => get('/blog/categories/'),
 
    /* ── RELATED posts by slug (NEW)
       Ask backend: GET /blog/<slug>/related/ → { data: [ ...posts ] } */
    related: (slug) => get(`/blog/${slug}/related/`),
 
    /* ── LIKE a post (NEW, no auth required)
       Ask backend: POST /blog/<slug>/like/ → { data: { likes: number } } */
    like: (slug) => post(`/blog/${slug}/like/`, {}),
 
    /* ── RECORD VIEW (NEW, no auth required)
       Ask backend: POST /blog/<slug>/views/ → { data: { views: number } } */
    recordView: (slug) => post(`/blog/${slug}/views/`, {}),
 
    /* ── COMMENTS for a post (NEW)
       Ask backend: GET /blog/<id>/comments/ → { data: [ {id, name, comment, created_at} ] } */
    getComments: (postId) => get(`/blog/${postId}/comments/`),
 
    /* ── SUBMIT a comment (NEW, no auth required)
       Ask backend: POST /blog/<id>/comments/
       Body: { name, email, comment }
       Returns: { message: "Comment submitted for review." } */
    submitComment: (postId, data) => post(`/blog/${postId}/comments/`, data),
 
    /* ── SEARCH posts
       Ask backend: GET /blog/?search=<q>&status=published */
    search: (q, params = {}) => get(`/blog/${qs({ search: q, status: 'published', ...params })}`),
  };

  /* ── Reviews ── */
  const Reviews = {
    forProduct: (slug)  => get(`/products/${slug}/reviews/`),
    submit:     (slug, data) => post(`/products/${slug}/reviews/`, data, true),
  };

  /* ── Newsletter ── */
  const Newsletter = {
    subscribe: (email) => post('/newsletter/subscribe/', { email }),
  };

  /* ── Contact ── */
  const Contact = {
    send: (data) => post('/contact/', data),
  };

  const Shipping = {
    getCharges: (address) => post('/cart/shipping-charges/', address, true),
  };

  /* ── Coupons ── */
  const Coupons = {
    validate: (code, cartTotal) => post('/coupons/validate/', { code, cart_total: cartTotal }),
  };

  const FeaturedCollections = {
    list: () => get('/featured-collections/'),
  }

  

  return {
    Auth, Categories, Products, Banners, Cart,
    Wishlist, Orders, Checkout, Blogs, Reviews,
    Newsletter, Contact, Coupons,FeaturedCollections, Shipping,
  };
})();

window.LoomAPI = LoomAPI;
