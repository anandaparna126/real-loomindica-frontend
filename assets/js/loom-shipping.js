/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Shipping Manager  (loom-shipping.js)  v2.0
 *
 * Complete, self-contained shipping service that:
 *  1. Fetches the user's saved addresses  (GET /api/v1/addresses/)
 *  2. Picks the default address pincode
 *  3. Calls POST /api/v1/cart/shipping-charges/ to get real rates
 *  4. Caches results per-pincode in memory (avoids redundant API calls)
 *  5. Persists the selected courier + charge to sessionStorage
 *     so checkout.html can read it without re-fetching
 *  6. Exposes a clean public API consumed by cart.html & checkout.html
 *
 * Load order (every page that uses shipping):
 *   loom-cache.js → loom-api.js → loom-store.js → loom-auth.js
 *   → loom-cart.js → loom-shipping.js
 * ═══════════════════════════════════════════════════════════════════════════
 */

const LoomShipping = (() => {
  'use strict';

  /* ─────────────────────────────────────────────────────────────────────
     CONSTANTS
  ───────────────────────────────────────────────────────────────────── */
  const SESSION_KEY     = 'loom_selected_shipping';  // checkout reads this
  const FREE_THRESHOLD  = 1500;                       // match cart page value

  /* ─────────────────────────────────────────────────────────────────────
     INTERNAL STATE
  ───────────────────────────────────────────────────────────────────── */
  let _addresses       = [];      // full address list from API
  let _selectedAddr    = null;    // currently active address object
  let _shippingData    = null;    // latest shipping API response data block
  let _pinCache        = {};      // { '400001': <data block> }  in-memory per session
  let _initDone        = false;   // prevent duplicate init calls

  /* ─────────────────────────────────────────────────────────────────────
     PRIVATE HELPERS
  ───────────────────────────────────────────────────────────────────── */

  /** Extract auth token from any of the places Loom stores it */
  function _token() {
    return (window.LoomAuth?.getToken?.())
        || localStorage.getItem('loom_access_token')
        || localStorage.getItem('access_token')
        || '';
  }

  /** Generic fetch wrapper — returns parsed JSON or throws */
  async function _request(path, method = 'GET', body = null) {
    const token = _token();
    const opts  = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(`/api/v1${path}`, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || `HTTP ${res.status}`);
    }
    return res.json();
  }

  /** Normalise any field name variants the backend might use for pincode */
  function _pincode(addr) {
    return (addr?.pincode || addr?.zip_code || addr?.postal_code || '').toString().trim();
  }

  /** Persist the current selection so checkout.html can read it */
  function _persist(data, addressId) {
    if (!data) return;
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        address_id:         addressId ?? _selectedAddr?.id ?? null,
        shipping_charge:    parseFloat(data.shipping_charge),
        courier_name:       data.courier_name,
        estimated_delivery: data.estimated_delivery,
        estimated_days:     data.estimated_days,
        delivery_postcode:  data.delivery_postcode,
        pickup_postcode:    data.pickup_postcode,
        is_free:            parseFloat(data.shipping_charge) === 0,
        saved_at:           Date.now(),
      }));
    } catch (_) { /* private / incognito — silently ignore */ }
  }

  /* ─────────────────────────────────────────────────────────────────────
     PUBLIC — ADDRESS MANAGEMENT
  ───────────────────────────────────────────────────────────────────── */

  /**
   * Fetch saved addresses from the API and cache them internally.
   * @returns {Promise<Object[]>}  flat array of address objects
   */
  async function fetchAddresses() {
    try {
      const res  = await _request('/addresses/');
      const list = res?.data?.results ?? res?.data ?? res?.results ?? res ?? [];
      _addresses = Array.isArray(list) ? list : [];
    } catch (e) {
      console.warn('[LoomShipping] fetchAddresses failed:', e.message);
      _addresses = [];
    }
    return _addresses;
  }

  /** Returns the cached address array (call fetchAddresses first) */
  const getAddresses = () => _addresses;

  /**
   * Returns the default address — whichever has is_default=true,
   * or the first one if none is flagged.
   */
  const getDefaultAddress = () =>
    _addresses.find(a => a.is_default) || _addresses[0] || null;

  /**
   * Set the currently-active address by id or by passing the object itself.
   * Automatically clears cached shipping data so next fetch is fresh.
   */
  function setSelectedAddress(addrOrId) {
    const prev = _selectedAddr?.id;
    if (typeof addrOrId === 'object' && addrOrId !== null) {
      _selectedAddr = addrOrId;
    } else {
      _selectedAddr = _addresses.find(a => String(a.id) === String(addrOrId)) || null;
    }
    // If address actually changed, clear stale selected data (but keep pin cache)
    if (_selectedAddr?.id !== prev) _shippingData = null;
  }

  /** Returns the currently-selected address, defaulting to the default address */
  const getSelectedAddress = () => _selectedAddr || getDefaultAddress();

  /* ─────────────────────────────────────────────────────────────────────
     PUBLIC — SHIPPING RATES
  ───────────────────────────────────────────────────────────────────── */

  /**
   * Fetch shipping rates for a given pincode.
   * Results are cached in-memory so switching back to a pincode is instant.
   *
   * @param {string} pincode  6-digit delivery pincode
   * @returns {Promise<Object>}  the `data` block from the API response
   */
  async function fetchShippingCharges(pincode) {
    const pin = String(pincode).trim();
    if (!pin) throw new Error('[LoomShipping] pincode is required');

    // Return in-memory cached result
    if (_pinCache[pin]) {
      _shippingData = _pinCache[pin];
      _persist(_shippingData);
      return _shippingData;
    }

    const res = await _request('/cart/shipping-charges/', 'POST', {
      delivery_postcode: pin,
    });

    if (!res?.success) {
      throw new Error(res?.message || 'Shipping API returned failure');
    }

    // Sort all_couriers cheapest-first so the cheapest is pre-selected
    if (Array.isArray(res.data?.all_couriers)) {
      res.data.all_couriers.sort((a, b) => a.rate - b.rate);
      // Ensure the top-level recommended courier is the cheapest
      if (!res.data.serviceable || !res.data.courier_name) {
        const cheapest = res.data.all_couriers[0];
        if (cheapest) {
          res.data.shipping_charge    = cheapest.rate;
          res.data.courier_name       = cheapest.courier_name;
          res.data.estimated_delivery = cheapest.etd;
          res.data.estimated_days     = cheapest.days;
        }
      }
    }

    _pinCache[pin]  = res.data;
    _shippingData   = res.data;
    _persist(_shippingData);
    return _shippingData;
  }

  /**
   * Switch to a different address and immediately fetch new shipping rates.
   * @param {Object|string} addrOrId
   * @returns {Promise<Object|null>}
   */
  async function refreshForAddress(addrOrId) {
    setSelectedAddress(addrOrId);
    const addr = getSelectedAddress();
    const pin  = _pincode(addr);
    if (!pin) return null;
    try {
      return await fetchShippingCharges(pin);
    } catch (e) {
      console.warn('[LoomShipping] refreshForAddress failed:', e.message);
      return null;
    }
  }

  /**
   * User picks a specific courier from `all_couriers[]`.
   * Updates shippingData and persists new selection.
   * @param {Object} courier  — one item from all_couriers
   * @returns {Object}  updated shippingData
   */
  function selectCourier(courier) {
    if (!_shippingData) return _shippingData;
    _shippingData = {
      ..._shippingData,
      shipping_charge:    courier.rate,
      courier_name:       courier.courier_name,
      estimated_delivery: courier.etd,
      estimated_days:     courier.days,
    };
    // Also update the cache so switching back keeps the choice
    const pin = _shippingData.delivery_postcode;
    if (pin && _pinCache[pin]) {
      _pinCache[pin] = { ..._pinCache[pin], ..._shippingData };
    }
    _persist(_shippingData);
    return _shippingData;
  }

  /* ─────────────────────────────────────────────────────────────────────
     PUBLIC — CART TOTAL HELPERS
  ───────────────────────────────────────────────────────────────────── */

  /**
   * Compute the actual shipping charge to add to an order total,
   * considering the free-shipping threshold.
   *
   * @param {number} cartSubtotal
   * @returns {number}  charge in ₹ (0 = free)
   */
  function getEffectiveCharge(cartSubtotal) {
    if (!_shippingData) return 99; // safe fallback before API responds
    if (cartSubtotal >= FREE_THRESHOLD) return 0;
    return parseFloat(_shippingData.shipping_charge) || 0;
  }

  /**
   * Human-readable shipping line for the order summary.
   * e.g. "₹87.67 (DTDC Surface · 4 days)"  or  "🎉 FREE"
   *
   * @param {number} cartSubtotal
   * @returns {string}
   */
  function formatShippingLine(cartSubtotal) {
    if (!_shippingData) return 'Calculating…';
    if (cartSubtotal >= FREE_THRESHOLD) return '🎉 FREE';
    const charge = parseFloat(_shippingData.shipping_charge);
    const days   = _shippingData.estimated_days   ? ` · ${_shippingData.estimated_days} days`    : '';
    const name   = _shippingData.courier_name     ? ` (${_shippingData.courier_name}${days})`    : '';
    return `₹${Number(charge).toLocaleString('en-IN')}${name}`;
  }

  /* ─────────────────────────────────────────────────────────────────────
     PUBLIC — CHECKOUT HANDOFF
  ───────────────────────────────────────────────────────────────────── */

  /**
   * Read the persisted selection.
   * Called by checkout.html when building the Razorpay init payload:
   *   { address_id: X, shipping_charge: 87.67 }
   *
   * @returns {Object|null}
   */
  function getStoredSelection() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      // Expire after 30 minutes — user may have changed cart
      if (Date.now() - (obj.saved_at || 0) > 30 * 60 * 1000) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return obj;
    } catch { return null; }
  }

  /**
   * Build the exact payload shape required by the checkout API:
   *   POST /api/v1/checkout/razorpay/init/
   *   { address_id: X, shipping_charge: 87.67 }
   *
   * Falls back to getStoredSelection() if _shippingData is null (page reload).
   *
   * @param {number} cartSubtotal   needed to apply free-shipping rule
   * @returns {Object}  { address_id, shipping_charge }
   */
  function buildCheckoutPayload(cartSubtotal) {
    const addr    = getSelectedAddress();
    const charge  = getEffectiveCharge(cartSubtotal);
    const stored  = getStoredSelection();

    return {
      address_id:      addr?.id ?? stored?.address_id ?? null,
      shipping_charge: charge,
    };
  }

  /* ─────────────────────────────────────────────────────────────────────
     PUBLIC — FULL INIT (called once by cart.html on page load)
  ───────────────────────────────────────────────────────────────────── */

  /**
   * Master init: fetch addresses → pick default → fetch shipping rates.
   * Safe to call multiple times (idempotent after first call).
   *
   * @returns {Promise<{ addresses, selectedAddress, shippingData }>}
   */
  async function init() {
    // If already initialised, just return current state
    if (_initDone && _addresses.length) {
      return {
        addresses:       _addresses,
        selectedAddress: getSelectedAddress(),
        shippingData:    _shippingData,
      };
    }

    await fetchAddresses();

    const defaultAddr = getDefaultAddress();
    if (!defaultAddr) {
      return { addresses: [], selectedAddress: null, shippingData: null };
    }

    _selectedAddr = defaultAddr;
    const pin = _pincode(defaultAddr);

    let shippingData = null;
    if (pin) {
      try {
        shippingData = await fetchShippingCharges(pin);
      } catch (e) {
        console.warn('[LoomShipping] init – shipping charges failed:', e.message);
      }
    }

    _initDone = true;
    return {
      addresses:       _addresses,
      selectedAddress: defaultAddr,
      shippingData,
    };
  }

  /* ─────────────────────────────────────────────────────────────────────
     PUBLIC API
  ───────────────────────────────────────────────────────────────────── */
  return {
    // Address
    init,
    fetchAddresses,
    getAddresses,
    getDefaultAddress,
    getSelectedAddress,
    setSelectedAddress,

    // Rates
    fetchShippingCharges,
    refreshForAddress,
    selectCourier,
    getCurrentShipping: () => _shippingData,

    // Cart helpers
    getEffectiveCharge,
    formatShippingLine,

    // Checkout handoff
    getStoredSelection,
    buildCheckoutPayload,
  };
})();

window.LoomShipping = LoomShipping;