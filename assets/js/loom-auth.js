/**
 * Loom Indica — Auth Manager
 * Token-based auth (Django Token Auth)
 * Handles login, logout, session, and guest → user cart merge
 */

const LoomAuth = (() => {
  const TOKEN_KEY = 'loom_auth_token';
  const USER_KEY = 'loom_user';
  const REDIRECT_KEY = 'loom_auth_redirect';

  // ─── STATE ─────────────────────────────────────────────────────────────────
  function getToken() { return localStorage.getItem(TOKEN_KEY); }
  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); }
    catch { return null; }
  }
  function isLoggedIn() { return !!getToken(); }

  function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new CustomEvent('loom:auth:login', { detail: user }));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new CustomEvent('loom:auth:logout'));
  }

  // ─── AUTH ACTIONS ──────────────────────────────────────────────────────────
  async function login(email, password) {
    const dataa = await LoomAPI.Auth.login({ email, password });
    const data = dataa.data;
    if (!data || !data.token) throw new Error(data?.detail || 'Login failed');
    saveSession(data.token, data.user);
    // Merge guest cart → server
    await LoomCart.mergeGuestCart();
    return data.user;
  }

  async function register(payload) {
    const datas = await LoomAPI.Auth.register(payload);
    const data = datas.data;  
    console.log(data, 'data of register');
    if (!data || !data.token) throw new Error(data?.detail || 'Registration failed');
    saveSession(data.token, data.user);
    await LoomCart.mergeGuestCart();
    return data.user;
  }

  async function logout() {
    try { await LoomAPI.Auth.logout(); } catch (_) { /* ignore */ }
    clearSession();
    LoomCache.clear();
    // Redirect home if on protected page
    const protectedPages = ['user-dashboard', 'checkout', 'wishlist', 'order'];
    const currentPage = window.location.pathname;
    if (protectedPages.some(p => currentPage.includes(p))) {
      window.location.href = 'sign-in.html';
    }
  }

  async function fetchMe() {
    if (!isLoggedIn()) return null;
    try {
      const user = await LoomAPI.Auth.me();
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      return user;
    } catch { return null; }
  }

  // ─── REDIRECT HELPERS ──────────────────────────────────────────────────────
  function requireAuth(redirectTo = window.location.href) {
    if (!isLoggedIn()) {
      sessionStorage.setItem(REDIRECT_KEY, redirectTo);
      window.location.href = 'sign-in.html?redirect=' + encodeURIComponent(redirectTo);
      return false;
    }
    return true;
  }

  function getPostLoginRedirect() {
    const param = new URLSearchParams(window.location.search).get('redirect');
    const stored = sessionStorage.getItem(REDIRECT_KEY);
    sessionStorage.removeItem(REDIRECT_KEY);
    return param || stored || 'index.html';
  }

  // ─── UI HELPERS ────────────────────────────────────────────────────────────
  function updateHeaderUI() {
    const user = getUser();
    const userIconLinks = document.querySelectorAll('.loom-header-user-link');
    const userNameEls = document.querySelectorAll('.loom-user-name');
    const logoutBtns = document.querySelectorAll('.loom-logout-btn');

    if (user) {
      userIconLinks.forEach(el => { el.href = 'user-dashboard.html'; el.title = user.name; });
      userNameEls.forEach(el => { el.textContent = user.first_name || user.name; });
      logoutBtns.forEach(el => { el.style.display = ''; });
    } else {
      userIconLinks.forEach(el => { el.href = 'sign-in.html'; el.title = 'Login'; });
      logoutBtns.forEach(el => { el.style.display = 'none'; });
    }
  }

  // ─── INIT ──────────────────────────────────────────────────────────────────
  function init() {
    updateHeaderUI();
    // Listen for token expiry
    window.addEventListener('loom:auth:expired', () => {
      clearSession();
      LoomUtils.showToast('Your session has expired. Please log in again.', 'warning');
      updateHeaderUI();
    });
    // Listen for login/logout
    window.addEventListener('loom:auth:login', () => updateHeaderUI());
    window.addEventListener('loom:auth:logout', () => updateHeaderUI());
    // Attach logout buttons
    document.querySelectorAll('.loom-logout-btn').forEach(btn => {
      btn.addEventListener('click', e => { e.preventDefault(); logout(); });
    });
  }

  return {
    login, register, logout, fetchMe, isLoggedIn, getToken, getUser,
    saveSession, clearSession, requireAuth, getPostLoginRedirect,
    updateHeaderUI, init
  };
})();

window.LoomAuth = LoomAuth;
document.addEventListener('DOMContentLoaded', () => LoomAuth.init());
