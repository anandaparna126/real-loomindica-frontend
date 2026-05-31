/**
 * Loom Indica — Smart Cache Manager
 * Handles localStorage/sessionStorage caching with TTL support
 * 
 * @author Loom Indica Dev Team
 * @version 1.0.0
 */

const LoomCache = (() => {
  // Cache TTL configuration (milliseconds)
  const TTL = {
    categories:     24 * 60 * 60 * 1000,   // 24 hours
    products_list:       5 * 60 * 1000,     //  5 minutes
    product_detail:     15 * 60 * 1000,     // 15 minutes
    banners:        60 * 60 * 1000,         //  1 hour
    featured:       10 * 60 * 1000,         // 10 minutes
    new_arrivals:   10 * 60 * 1000,         // 10 minutes
    blogs:          30 * 60 * 1000,         // 30 minutes
    search:          2 * 60 * 1000,         //  2 minutes
    user_profile:    5 * 60 * 1000,         //  5 minutes
  };

  const PREFIX = 'loom_cache_';

  /**
   * Set a cached item with TTL
   * @param {string} key
   * @param {*} data
   * @param {number} ttl — milliseconds (defaults to 10min)
   * @param {boolean} useSession — use sessionStorage instead of localStorage
   */
  function set(key, data, ttl = TTL.products_list, useSession = false) {
    const item = {
      data,
      expiry: Date.now() + ttl,
      cachedAt: Date.now(),
    };
    try {
      const storage = useSession ? sessionStorage : localStorage;
      storage.setItem(PREFIX + key, JSON.stringify(item));
    } catch (e) {
      // Storage quota exceeded — clear old cache and retry
      clear();
      try {
        const storage = useSession ? sessionStorage : localStorage;
        storage.setItem(PREFIX + key, JSON.stringify(item));
      } catch (e2) {
        console.warn('[LoomCache] Storage full, cannot cache:', key);
      }
    }
  }

  /**
   * Get a cached item (returns null if expired or missing)
   * @param {string} key
   * @param {boolean} useSession
   * @returns {*|null}
   */
  function get(key, useSession = false) {
    try {
      const storage = useSession ? sessionStorage : localStorage;
      const raw = storage.getItem(PREFIX + key);
      if (!raw) return null;

      const item = JSON.parse(raw);
      if (Date.now() > item.expiry) {
        storage.removeItem(PREFIX + key);
        return null;
      }
      return item.data;
    } catch (e) {
      return null;
    }
  }

  /**
   * Remove a specific cached item
   * @param {string} key
   */
  function remove(key) {
    localStorage.removeItem(PREFIX + key);
    sessionStorage.removeItem(PREFIX + key);
  }

  /**
   * Clear all Loom cache entries
   */
  function clear() {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(PREFIX)) keysToRemove.push(key);
    }
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(PREFIX)) keysToRemove.push(key);
    }
    keysToRemove.forEach(k => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
  }

  /**
   * Fetch with cache — tries cache first, falls back to fetcher fn
   * @param {string} cacheKey
   * @param {Function} fetcherFn  — async function that returns data
   * @param {number} ttl
   * @param {boolean} useSession
   * @returns {Promise<*>}
   */
  async function fetchWithCache(cacheKey, fetcherFn, ttl = TTL.products_list, useSession = false) {
    const cached = get(cacheKey, useSession);
    if (cached !== null) {
      return cached;
    }
    const data = await fetcherFn();
    if (data !== null) {
      set(cacheKey, data, ttl, useSession);
    }
    return data;
  }

  return { set, get, remove, clear, fetchWithCache, TTL };
})();

// Make globally available
window.LoomCache = LoomCache;
