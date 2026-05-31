/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LOOM INDICA — Auth Manager  (loom-auth.js)
 * Version 2.0
 *
 * Handles login / register / logout / profile.
 * On successful login it fires 'loom:auth:login' which LoomStore intercepts
 * to merge guest cart + wishlist → server (zero data loss).
 *
 * Also handles the ?redirect= query param so users land back where they
 * came from after signing in.
 * ═══════════════════════════════════════════════════════════════════════════
 */

const LoomAuth = (() => {
  'use strict';

  const TOKEN_KEY = 'loom_auth_token';
  const USER_KEY  = 'loom_user';

  /* ── Helpers ── */
  function getToken()  { return localStorage.getItem(TOKEN_KEY); }
  function getUser()   {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); }
    catch { return null; }
  }
  function isLoggedIn() { return !!getToken(); }

  function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY,  JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    if (window.LoomCache) {
      LoomCache.remove('cart');
      LoomCache.remove('wishlist');
    }
  }

  function emit(event, detail = {}) {
    window.dispatchEvent(new CustomEvent(event, { detail }));
  }

  function toast(msg, type = 'info') {
    if (window.LoomUtils?.showToast) { LoomUtils.showToast(msg, type); return; }
    const wrap = document.getElementById('loom-toast-container')
               || document.getElementById('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `loom-toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ── Redirect helpers ── */
  function getRedirectUrl() {
    const p = new URLSearchParams(location.search);
    return p.get('redirect') ? decodeURIComponent(p.get('redirect')) : null;
  }

  function redirectAfterLogin() {
    const dest = getRedirectUrl();
    window.location.href = dest || 'user-dashboard.html';
  }

  /* ── requireAuth — redirect with ?redirect= param ── */
  function requireAuth(redirectAfter = location.href) {
    if (isLoggedIn()) return true;
    const dest = encodeURIComponent(redirectAfter);
    window.location.href = `sign-in.html?redirect=${dest}`;
    return false;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     LOGIN
  ───────────────────────────────────────────────────────────────────────── */
  async function login(emailOrData, password) {
    const credentials = typeof emailOrData === 'object'
      ? emailOrData
      : { email: emailOrData, password };

    const res  = await LoomAPI.Auth.login(credentials);
    const data = res?.data || res;

    if (!data?.token && !data?.key && !data?.access) {
      throw new Error(data?.detail || data?.message || 'Login failed');
    }

    const token = data.token || data.key || data.access;
    const user  = data.user  || { email: credentials.email };

    saveSession(token, user);

    // ── Fire login event — LoomStore.mergeOnLogin() listens here ──
    emit('loom:auth:login', { user });

    toast(`Welcome back, ${user.first_name || user.name || 'there'}! 👋`, 'success');
    return { token, user };
  }

  /* ─────────────────────────────────────────────────────────────────────────
     REGISTER
  ───────────────────────────────────────────────────────────────────────── */
  async function register(data) {
    const res   = await LoomAPI.Auth.register(data);
    const resData = res?.data || res;

    if (!resData?.token && !resData?.key && !resData?.access && !resData?.detail?.includes?.('created')) {
      throw new Error(resData?.detail || resData?.message || 'Registration failed');
    }

    // Auto-login if token returned
    if (resData?.token || resData?.key) {
      const token = resData.token || resData.key;
      const user  = resData.user  || { email: data.email };
      saveSession(token, user);
      emit('loom:auth:login', { user });
      toast(`Welcome to Loom Indica, ${user.first_name || 'there'}! 🎉`, 'success');
    }

    return resData;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     LOGOUT
  ───────────────────────────────────────────────────────────────────────── */
  async function logout() {
    try { await LoomAPI.Auth.logout(); } catch {}
    clearSession();
    emit('loom:auth:logout');
    toast('You have been signed out.', 'info');
    window.location.href = 'index.html';
  }

  /* ─────────────────────────────────────────────────────────────────────────
     SIGN-IN PAGE CONTROLLER
     Attach to the sign-in.html form if that element exists on the page
  ───────────────────────────────────────────────────────────────────────── */
  function initSignInPage() {
    const form       = document.getElementById('loom-signin-form');
    const regForm    = document.getElementById('loom-register-form');
    const errorEl    = document.getElementById('signin-error');
    const regErrorEl = document.getElementById('register-error');

    /* ── Login form ── */
    form?.addEventListener('submit', async e => {
      e.preventDefault();
      const btn   = form.querySelector('[type=submit]');
      const email = form.querySelector('[name=email]')?.value?.trim();
      const pass  = form.querySelector('[name=password]')?.value;
      if (!email || !pass) return;

      btn.disabled = true;
      btn.innerHTML = '<i class="ri-loader-4-line"></i> Signing in…';
      if (errorEl) errorEl.style.display = 'none';

      try {
        await login(email, pass);
        // Small delay so toast is visible, then redirect
        setTimeout(redirectAfterLogin, 600);
      } catch (err) {
        if (errorEl) {
          errorEl.textContent = err.message || 'Invalid email or password.';
          errorEl.style.display = 'block';
        }
        btn.disabled = false;
        btn.innerHTML = 'Sign In';
      }
    });

    /* ── Register form ── */
    regForm?.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = regForm.querySelector('[type=submit]');
      const fd  = new FormData(regForm);
      const data = Object.fromEntries(fd.entries());

      btn.disabled = true;
      btn.innerHTML = '<i class="ri-loader-4-line"></i> Creating account…';
      if (regErrorEl) regErrorEl.style.display = 'none';

      try {
        await register(data);
        setTimeout(redirectAfterLogin, 600);
      } catch (err) {
        if (regErrorEl) {
          regErrorEl.textContent = err.message || 'Registration failed. Please try again.';
          regErrorEl.style.display = 'block';
        }
        btn.disabled = false;
        btn.innerHTML = 'Create Account';
      }
    });

    /* ── Show correct reason message (e.g. checkout requires login) ── */
    const reason = new URLSearchParams(location.search).get('reason');
    const reasonBanner = document.getElementById('signin-reason-banner');
    if (reasonBanner && reason) {
      const messages = {
        checkout: '🔒 Please sign in to complete your purchase. Your cart will be saved.',
        wishlist: '♥ Sign in to sync your wishlist across devices.',
      };
      reasonBanner.textContent = messages[reason] || 'Please sign in to continue.';
      reasonBanner.style.display = 'block';
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
     PROFILE
  ───────────────────────────────────────────────────────────────────────── */
  async function fetchProfile() {
    if (!isLoggedIn()) return null;
    const cached = window.LoomCache?.get('user_profile');
    if (cached) return cached;
    const data = await LoomAPI.Auth.me().catch(() => null);
    if (data && window.LoomCache) LoomCache.set('user_profile', data, LoomCache.TTL?.user_profile || 300000);
    return data;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     TOKEN EXPIRY listener (fired by LoomAPI on 401)
  ───────────────────────────────────────────────────────────────────────── */
  window.addEventListener('loom:auth:expired', () => {
    clearSession();
    emit('loom:auth:logout');
    toast('Your session has expired. Please sign in again.', 'info');
    setTimeout(() => requireAuth(location.href), 1500);
  });

  /* ─────────────────────────────────────────────────────────────────────────
     INIT — wire up logout buttons wherever they exist on the page
  ───────────────────────────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    // Logout buttons
    document.querySelectorAll('.loom-logout-btn, [data-action="logout"]').forEach(btn => {
      btn.addEventListener('click', e => { e.preventDefault(); logout(); });
    });

    // Update header user state
    updateHeaderUserState();

    // Sign-in page
    if (document.getElementById('loom-signin-form') || document.getElementById('loom-register-form')) {
      initSignInPage();
    }
  });

  function updateHeaderUserState() {
    const user = getUser();
    // Update any "My Account" text if user is logged in
    document.querySelectorAll('.loom-user-name').forEach(el => {
      if (user?.first_name) el.textContent = user.first_name;
    });
    // Toggle login/logout visibility
    document.querySelectorAll('[data-show-if-auth]').forEach(el => {
      el.style.display = isLoggedIn() ? '' : 'none';
    });
    document.querySelectorAll('[data-show-if-guest]').forEach(el => {
      el.style.display = isLoggedIn() ? 'none' : '';
    });
  }

  return {
    login,
    register,
    logout,
    isLoggedIn,
    getToken,
    getUser,
    requireAuth,
    fetchProfile,
    initSignInPage,
    redirectAfterLogin,
  };
})();

window.LoomAuth = LoomAuth;