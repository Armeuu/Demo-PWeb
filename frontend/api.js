// =========================================================================
// FlipPlay Core Frontend Module (ES6 Modular Architecture - Modul 2 & 6)
// =========================================================================

export const API_BASE_URL = (window.FLIPPLAY_CONFIG?.API_BASE_URL || 'https://demo-pweb-production.up.railway.app/api').replace(/\/$/, '');
export const JIKAN_API_URL = (window.FLIPPLAY_CONFIG?.JIKAN_API_URL || 'https://api.jikan.moe/v4/anime').replace(/\/$/, '');

// -------------------------------------------------------------------------
// 1. Session & Auth Storage Helpers
// -------------------------------------------------------------------------
export function getToken() {
  return localStorage.getItem('token');
}

export function getUserRole() {
  return localStorage.getItem('userRole');
}

export function getUserName() {
  return localStorage.getItem('userName');
}

export function getUserId() {
  return localStorage.getItem('userId');
}

export function getUserEmail() {
  return localStorage.getItem('userEmail');
}

export function isAuthenticated() {
  return Boolean(getToken());
}

export function isCreator() {
  return isAuthenticated() && getUserRole() === 'creator';
}

export function saveAuthSession(token, user) {
  if (token) localStorage.setItem('token', token);
  if (user) {
    if (user.id != null) localStorage.setItem('userId', String(user.id));
    if (user.role) localStorage.setItem('userRole', user.role);
    if (user.name) localStorage.setItem('userName', user.name);
    if (user.email) localStorage.setItem('userEmail', user.email);
  }
}

export function clearAuthSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userId');
  localStorage.removeItem('userEmail');
}

export function setFlashMessage(type, message) {
  sessionStorage.setItem('flipplayFlash', JSON.stringify({ type, message }));
}

export function consumeFlashMessage() {
  const raw = sessionStorage.getItem('flipplayFlash');
  const legacyError = sessionStorage.getItem('authFlashError');
  sessionStorage.removeItem('flipplayFlash');
  sessionStorage.removeItem('authFlashError');

  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }
  if (legacyError) {
    return { type: 'error', message: legacyError };
  }
  return null;
}

export function handleExpiredSession(message = 'Sesi login Anda telah berakhir atau tidak valid. Silakan login kembali.') {
  clearAuthSession();
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  if (currentPath !== 'login.html' && currentPath !== 'register.html') {
    sessionStorage.setItem('flipplayReturnTo', currentPath + window.location.search);
  }
  setFlashMessage('error', message);
  window.location.href = 'login.html';
}

/**
 * Route Guard Frontend (Modul 5 & 6)
 * Memastikan halaman terproteksi hanya dapat dibuka oleh user yang berhak.
 */
export function requireAuth({ creatorOnly = false } = {}) {
  const token = getToken();
  const role = getUserRole();
  const currentPath = (window.location.pathname.split('/').pop() || 'index.html') + window.location.search;

  if (!token) {
    sessionStorage.setItem('flipplayReturnTo', currentPath);
    setFlashMessage('warning', 'Silakan login terlebih dahulu untuk mengakses halaman tersebut.');
    window.location.replace('login.html');
    return false;
  }

  if (creatorOnly && role !== 'creator') {
    setFlashMessage('error', 'Akses ditolak (403): Halaman Creator Studio hanya dapat diakses oleh akun dengan role Creator.');
    window.location.replace('index.html');
    return false;
  }

  return true;
}

// -------------------------------------------------------------------------
// 2. Centralized apiFetch (Modul 6.B)
// -------------------------------------------------------------------------
/**
 * Fungsi fetch terpusat untuk seluruh komunikasi dengan Backend Laravel REST API.
 * - Otomatis menyertakan Base URL & header Authorization Bearer Token
 * - Tidak memaksakan Content-Type pada FormData agar multipart boundary diatur browser
 * - Menangani status HTTP 401, 403, 404, 422, 409, dan jaringan offline
 */
export async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  let body = options.body;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (body && !isFormData) {
    if (typeof body === 'object' && typeof body !== 'string') {
      body = JSON.stringify(body);
    }
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
  }

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${normalizedEndpoint}`, {
      ...options,
      headers,
      body,
    });
  } catch (networkErr) {
    const err = new Error('Tidak dapat terhubung ke server API FlipPlay. Periksa koneksi internet Anda.');
    err.status = 0;
    err.cause = networkErr;
    throw err;
  }

  if (response.status === 401 && !options.skipAuthRedirect) {
    handleExpiredSession();
    const err = new Error('Sesi telah berakhir (401 Unauthorized).');
    err.status = 401;
    throw err;
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    let defaultMsg = 'Terjadi kesalahan pada permintaan ke server.';
    if (response.status === 403) defaultMsg = 'Akses ditolak (403 Forbidden). Anda tidak memiliki izin.';
    if (response.status === 404) defaultMsg = 'Data yang diminta tidak ditemukan (404).';
    if (response.status === 422) defaultMsg = 'Validasi input gagal. Periksa kembali kolom formulir.';

    const error = new Error(payload?.message || defaultMsg);
    error.status = response.status;
    error.body = payload;
    error.errors = payload?.errors || null;
    throw error;
  }

  return payload;
}

/**
 * Sinkronisasi sesi pengguna aktif dengan endpoint GET /api/auth/me
 */
export async function syncCurrentUser() {
  if (!isAuthenticated()) return null;
  try {
    const res = await apiFetch('/auth/me');
    if (res?.user) {
      saveAuthSession(null, res.user);
      return res.user;
    }
    return null;
  } catch (_) {
    return null;
  }
}

/**
 * Logout pengguna: mem-blacklist JWT di backend & membersihkan localStorage
 */
export async function logoutUser() {
  try {
    if (getToken()) {
      await apiFetch('/auth/logout', { method: 'POST', skipAuthRedirect: true });
    }
  } catch (_) {
    // Abaikan kegagalan jaringan saat logout agar sesi lokal tetap bersih
  } finally {
    clearAuthSession();
    setFlashMessage('success', 'Anda telah berhasil logout dari FlipPlay.');
    window.location.href = 'login.html';
  }
}

// -------------------------------------------------------------------------
// 3. UI Helpers: Escape, Validation, Loading, Badges, Skeleton
// -------------------------------------------------------------------------
export function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = String(value ?? '');
  return div.innerHTML;
}

export function showFieldErrors(form, errors) {
  if (!form || !errors) return;
  Object.entries(errors).forEach(([field, messages]) => {
    const msg = Array.isArray(messages) ? messages[0] : String(messages);
    const errorEl = form.querySelector(`#error-${field}`);
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.classList.remove('hidden');
    }
    const inputEl = form.querySelector(`[name="${field}"]`);
    if (inputEl) {
      inputEl.classList.add('border-rose-500');
    }
  });
}

export function clearFieldErrors(form) {
  if (!form) return;
  form.querySelectorAll('[id^="error-"]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });
  form.querySelectorAll('.border-rose-500').forEach((el) => {
    el.classList.remove('border-rose-500');
  });
}

export function setButtonLoading(btn, isLoading, loadingText = 'Memproses...', defaultText = null) {
  if (!btn) return;
  if (isLoading) {
    if (!btn.dataset.originalHtml) {
      btn.dataset.originalHtml = btn.innerHTML;
    }
    btn.disabled = true;
    btn.classList.add('opacity-70', 'cursor-not-allowed');
    btn.innerHTML = `
      <span class="inline-flex items-center justify-center gap-2">
        <span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
        <span>${escapeHtml(loadingText)}</span>
      </span>
    `;
  } else {
    btn.disabled = false;
    btn.classList.remove('opacity-70', 'cursor-not-allowed');
    if (defaultText !== null) {
      btn.textContent = defaultText;
      delete btn.dataset.originalHtml;
    } else if (btn.dataset.originalHtml) {
      btn.innerHTML = btn.dataset.originalHtml;
      delete btn.dataset.originalHtml;
    }
  }
}

export function getMediaTypeStyle(tipe) {
  switch (tipe) {
    case 'Anime':
      return {
        badge: 'border-purple-500/40 bg-purple-500/20 text-purple-200',
        gradient: 'from-purple-900/80 via-indigo-950 to-zinc-950',
        icon: '▶',
      };
    case 'Drama':
      return {
        badge: 'border-pink-500/40 bg-pink-500/20 text-pink-200',
        gradient: 'from-pink-900/80 via-rose-950 to-zinc-950',
        icon: '🎬',
      };
    case 'Manga':
      return {
        badge: 'border-amber-500/40 bg-amber-500/20 text-amber-200',
        gradient: 'from-amber-900/80 via-orange-950 to-zinc-950',
        icon: '📖',
      };
    case 'Light Novel':
      return {
        badge: 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200',
        gradient: 'from-emerald-900/80 via-teal-950 to-zinc-950',
        icon: '✦',
      };
    default:
      return {
        badge: 'border-white/20 bg-white/10 text-zinc-200',
        gradient: 'from-zinc-800 via-zinc-900 to-zinc-950',
        icon: '◈',
      };
  }
}

export function formatMediaDuration(item) {
  if (!item) return '-';
  if (item.tipe === 'Manga') {
    return item.chapter ? `${item.chapter} Chapter` : 'Ongoing';
  }
  if (item.tipe === 'Light Novel') {
    return item.chapter ? `${item.chapter} Vol/Ch` : 'Ongoing';
  }
  return item.episode ? `${item.episode} Episode` : 'Ongoing';
}

export function renderCoverVisual(item, heightClass = 'aspect-[3/4]') {
  const style = getMediaTypeStyle(item?.tipe);
  const title = escapeHtml(item?.judul || 'FlipPlay Media');
  const tipe = escapeHtml(item?.tipe || 'Media');

  if (item?.file_url) {
    return `
      <div class="relative ${heightClass} w-full overflow-hidden bg-zinc-900">
        <img
          src="${escapeHtml(item.file_url)}"
          alt="${title}"
          loading="lazy"
          class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          onerror="this.style.display='none'; this.nextElementSibling.classList.remove('hidden');"
        />
        <div class="hidden h-full w-full bg-gradient-to-br ${style.gradient} p-6 flex flex-col justify-between">
          <span class="text-2xl opacity-60">${style.icon}</span>
          <div>
            <p class="text-[10px] font-bold uppercase tracking-widest text-white/60">${tipe}</p>
            <p class="mt-1 text-base font-black leading-snug text-white line-clamp-2">${title}</p>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="relative ${heightClass} w-full overflow-hidden bg-gradient-to-br ${style.gradient} p-6 flex flex-col justify-between">
      <div class="flex items-center justify-between">
        <span class="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-lg text-white">${style.icon}</span>
        <span class="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">FlipPlay</span>
      </div>
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-white/60">${tipe} &bull; ${escapeHtml(item?.tahun || '')}</p>
        <p class="mt-1 text-lg font-black leading-snug text-white line-clamp-3">${title}</p>
      </div>
    </div>
  `;
}

export function renderSkeletonCards(count = 4) {
  return Array.from({ length: count })
    .map(
      () => `
      <div class="animate-pulse overflow-hidden rounded-2xl border border-white/10 bg-surface p-4">
        <div class="aspect-[3/4] w-full rounded-xl bg-white/5 mb-4"></div>
        <div class="h-4 w-3/4 rounded bg-white/10 mb-2.5"></div>
        <div class="h-3 w-1/2 rounded bg-white/5 mb-4"></div>
        <div class="h-3 w-full rounded bg-white/5 mb-2"></div>
        <div class="h-9 w-full rounded-xl bg-white/5 mt-4"></div>
      </div>
    `
    )
    .join('');
}

// -------------------------------------------------------------------------
// 4. Toast Notification System
// -------------------------------------------------------------------------
export function showToast(message, type = 'info', duration = 4200) {
  let container = document.querySelector('#fp-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'fp-toast-container';
    container.className = 'fixed bottom-5 right-5 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none';
    document.body.appendChild(container);
  }

  const palette = {
    success: 'border-emerald-500/40 bg-zinc-900/95 text-emerald-200 shadow-emerald-950/30',
    error: 'border-rose-500/40 bg-zinc-900/95 text-rose-200 shadow-rose-950/30',
    warning: 'border-amber-500/40 bg-zinc-900/95 text-amber-200 shadow-amber-950/30',
    info: 'border-purple-500/40 bg-zinc-900/95 text-purple-200 shadow-purple-950/30',
  };
  const icons = {
    success: '✓',
    error: '✕',
    warning: '!',
    info: '✦',
  };

  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.className = `pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm shadow-2xl backdrop-blur-xl transition-all duration-300 ${palette[type] || palette.info}`;
  toast.innerHTML = `
    <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black">${icons[type] || '✦'}</span>
    <p class="flex-1 text-xs sm:text-sm font-medium leading-relaxed text-zinc-100">${escapeHtml(message)}</p>
    <button type="button" class="fp-toast-close text-zinc-400 hover:text-white text-xs font-bold px-1 cursor-pointer" aria-label="Tutup notifikasi">✕</button>
  `;

  container.appendChild(toast);

  const removeToast = () => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 220);
  };

  toast.querySelector('.fp-toast-close')?.addEventListener('click', removeToast);
  if (duration > 0) {
    setTimeout(removeToast, duration);
  }
}

// -------------------------------------------------------------------------
// 5. Custom Confirmation Modal (Replaces native confirm())
// -------------------------------------------------------------------------
export function confirmDialog({
  title = 'Konfirmasi Tindakan',
  message = 'Apakah Anda yakin ingin melanjutkan?',
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    const existing = document.querySelector('#fp-confirm-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'fp-confirm-modal';
    modal.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');

    const btnClass = danger
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : 'bg-primary hover:bg-primary-dark text-white';

    modal.innerHTML = `
      <div class="fp-confirm-backdrop fixed inset-0 bg-black/80 backdrop-blur-sm"></div>
      <div class="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-zinc-900 p-6 shadow-2xl">
        <h3 class="text-lg font-bold text-white">${escapeHtml(title)}</h3>
        <p class="mt-2.5 text-sm leading-relaxed text-zinc-400">${escapeHtml(message)}</p>
        <div class="mt-6 flex items-center justify-end gap-3">
          <button type="button" id="fp-confirm-cancel" class="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-200 transition hover:bg-white/10 cursor-pointer">
            ${escapeHtml(cancelText)}
          </button>
          <button type="button" id="fp-confirm-accept" class="rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold transition cursor-pointer ${btnClass}">
            ${escapeHtml(confirmText)}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cleanup = (result) => {
      document.removeEventListener('keydown', onKey);
      modal.remove();
      resolve(result);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };

    document.addEventListener('keydown', onKey);
    modal.querySelector('.fp-confirm-backdrop')?.addEventListener('click', () => cleanup(false));
    modal.querySelector('#fp-confirm-cancel')?.addEventListener('click', () => cleanup(false));
    modal.querySelector('#fp-confirm-accept')?.addEventListener('click', () => cleanup(true));
  });
}

// -------------------------------------------------------------------------
// 6. Unified Responsive Navbar (with Hamburger) & Semantic Footer (Modul 1 & 2)
// -------------------------------------------------------------------------
export function initAppShell({ activePage = 'home' } = {}) {
  renderUnifiedNavbar(activePage);
  renderUnifiedFooter();

  const flash = consumeFlashMessage();
  if (flash?.message) {
    showToast(flash.message, flash.type || 'info');
  }
}

export function renderUnifiedNavbar(activePage = 'home') {
  const headerEl = document.querySelector('#app-navbar');
  if (!headerEl) return;

  const authed = isAuthenticated();
  const role = getUserRole() || 'user';
  const name = getUserName() || 'Pengguna';
  const creator = isCreator();

  const navItems = [
    { id: 'home', label: 'Home', href: 'index.html#home' },
    { id: 'explore', label: 'Explore', href: 'index.html#catalog' },
    { id: 'discover', label: 'Discover', href: 'explore.html' },
    { id: 'categories', label: 'Categories', href: 'index.html#categories' },
    { id: 'about', label: 'About', href: 'index.html#about' },
    { id: 'contact', label: 'Contact', href: 'index.html#contact' },
  ];

  const desktopLinksHtml = navItems
    .map((item) => {
      const isActive = activePage === item.id;
      const cls = isActive
        ? 'text-white font-bold after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-secondary'
        : 'text-zinc-300 font-medium hover:text-white';
      return `
        <li>
          <a href="${item.href}" data-nav-id="${item.id}" class="fp-nav-link relative py-1 text-sm transition ${cls}">
            ${escapeHtml(item.label)}
          </a>
        </li>
      `;
    })
    .join('');

  const mobileLinksHtml = navItems
    .map((item) => {
      const isActive = activePage === item.id;
      const cls = isActive
        ? 'bg-primary/15 border-primary/40 text-white font-bold'
        : 'border-transparent text-zinc-300 hover:bg-white/5 hover:text-white font-medium';
      return `
        <li>
          <a href="${item.href}" data-nav-id="${item.id}" class="fp-mobile-link block rounded-xl border px-3.5 py-2.5 text-sm transition ${cls}">
            ${escapeHtml(item.label)}
          </a>
        </li>
      `;
    })
    .join('');

  const authDesktopHtml = authed
    ? `
      <a href="collection.html" class="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
        activePage === 'collection'
          ? 'border-purple-400 bg-purple-500/25 text-white'
          : 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10'
      }">
        My Collection
      </a>
      ${
        creator
          ? `<a href="creator.html" id="creator-studio-menu" class="rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              activePage === 'creator'
                ? 'border-secondary bg-secondary text-white shadow-lg shadow-pink-900/30'
                : 'border-purple-500/50 bg-purple-500/20 text-purple-200 hover:bg-purple-500/30'
            }">
              ✦ Creator Studio
            </a>`
          : ''
      }
      <a href="profile.html" class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        activePage === 'profile'
          ? 'border-white/40 bg-white/15 text-white'
          : 'border-white/10 bg-zinc-900 text-zinc-200 hover:border-white/25'
      }">
        <span class="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-black text-white uppercase">
          ${escapeHtml(name.charAt(0))}
        </span>
        <span class="max-w-[100px] truncate">${escapeHtml(name)}</span>
        <span class="rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase ${
          creator ? 'bg-secondary/25 text-pink-300' : 'bg-white/10 text-zinc-300'
        }">${escapeHtml(role)}</span>
      </a>
      <button type="button" id="desktop-logout-btn" class="rounded-full border border-rose-500/30 bg-rose-500/15 px-3.5 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white cursor-pointer">
        Logout
      </button>
    `
    : `
      <a href="login.html" id="login-menu" class="rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold transition ${
        activePage === 'login'
          ? 'border-white/40 bg-white/15 text-white'
          : 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15 hover:text-white'
      }">
        Login
      </a>
      <a href="register.html" id="register-menu" class="rounded-full bg-primary px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg shadow-purple-900/30 transition hover:bg-primary-dark">
        Register
      </a>
    `;

  const authMobileHtml = authed
    ? `
      <div class="mt-3 border-t border-white/10 pt-4 space-y-2.5">
        <div class="flex items-center justify-between px-2 pb-1">
          <div class="flex items-center gap-2.5">
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-black text-white uppercase">
              ${escapeHtml(name.charAt(0))}
            </span>
            <div>
              <p class="text-sm font-bold text-white">${escapeHtml(name)}</p>
              <p class="text-[11px] uppercase tracking-wider text-zinc-400">Role: ${escapeHtml(role)}</p>
            </div>
          </div>
        </div>
        <a href="collection.html" class="fp-mobile-link block rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-white/10">
          My Collection
        </a>
        ${
          creator
            ? `<a href="creator.html" class="fp-mobile-link block rounded-xl border border-purple-500/40 bg-purple-500/20 px-4 py-2.5 text-center text-sm font-bold text-purple-200 transition hover:bg-purple-500/30">
                ✦ Creator Studio
              </a>`
            : ''
        }
        <a href="profile.html" class="fp-mobile-link block rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-center text-sm font-semibold text-zinc-200 transition hover:bg-white/10">
          Profile & Settings
        </a>
        <button type="button" id="mobile-logout-btn" class="w-full rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white cursor-pointer">
          Logout
        </button>
      </div>
    `
    : `
      <div class="mt-3 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
        <a href="login.html" class="fp-mobile-link rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-white/10">
          Login
        </a>
        <a href="register.html" class="fp-mobile-link rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-bold text-white transition hover:bg-primary-dark">
          Register
        </a>
      </div>
    `;

  headerEl.className = 'sticky top-0 z-50 w-full border-b border-white/10 bg-background/90 backdrop-blur-xl';
  headerEl.innerHTML = `
    <nav class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8" aria-label="Navigasi Utama FlipPlay">
      <a href="index.html" class="flex items-center gap-2 text-2xl font-black tracking-tight text-white">
        <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-sm font-black text-white shadow-md shadow-purple-950/50">F</span>
        <span>Flip<span class="text-secondary">Play</span></span>
      </a>

      <ul class="hidden lg:flex items-center gap-6">
        ${desktopLinksHtml}
      </ul>

      <div class="hidden lg:flex items-center gap-2.5">
        ${authDesktopHtml}
      </div>

      <button
        type="button"
        id="mobile-burger-btn"
        class="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-200 transition hover:bg-white/10 hover:text-white cursor-pointer"
        aria-label="Toggle Menu Navigasi"
        aria-expanded="false"
        aria-controls="mobile-menu-drawer"
      >
        <svg id="burger-icon-open" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <svg id="burger-icon-close" class="hidden h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </nav>

    <div id="mobile-menu-drawer" class="hidden lg:hidden border-t border-white/10 bg-zinc-950/98 px-5 py-4 backdrop-blur-2xl">
      <ul class="flex flex-col gap-1">
        ${mobileLinksHtml}
      </ul>
      ${authMobileHtml}
    </div>
  `;

  // Event listeners: Hamburger toggle, close after navigation, Escape key, Logout
  const burgerBtn = headerEl.querySelector('#mobile-burger-btn');
  const mobileDrawer = headerEl.querySelector('#mobile-menu-drawer');
  const openIcon = headerEl.querySelector('#burger-icon-open');
  const closeIcon = headerEl.querySelector('#burger-icon-close');

  const setDrawerOpen = (open) => {
    if (!mobileDrawer || !burgerBtn) return;
    mobileDrawer.classList.toggle('hidden', !open);
    burgerBtn.setAttribute('aria-expanded', String(open));
    openIcon?.classList.toggle('hidden', open);
    closeIcon?.classList.toggle('hidden', !open);
  };

  burgerBtn?.addEventListener('click', () => {
    const isCurrentlyOpen = !mobileDrawer.classList.contains('hidden');
    setDrawerOpen(!isCurrentlyOpen);
  });

  headerEl.querySelectorAll('.fp-mobile-link').forEach((link) => {
    link.addEventListener('click', () => setDrawerOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileDrawer && !mobileDrawer.classList.contains('hidden')) {
      setDrawerOpen(false);
    }
  });

  // Active nav highlight on same-page hash navigation
  headerEl.querySelectorAll('.fp-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      const href = link.getAttribute('href') || '';
      if (href.includes('#') && (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/'))) {
        headerEl.querySelectorAll('.fp-nav-link').forEach((l) => {
          l.classList.remove('text-white', 'font-bold');
          l.classList.add('text-zinc-300', 'font-medium');
        });
        link.classList.remove('text-zinc-300', 'font-medium');
        link.classList.add('text-white', 'font-bold');
      }
    });
  });

  headerEl.querySelector('#desktop-logout-btn')?.addEventListener('click', logoutUser);
  headerEl.querySelector('#mobile-logout-btn')?.addEventListener('click', logoutUser);
}

export function renderUnifiedFooter() {
  const footerEl = document.querySelector('#app-footer');
  if (!footerEl) return;

  footerEl.className = 'border-t border-white/10 bg-zinc-950 text-zinc-400';
  footerEl.innerHTML = `
    <div class="mx-auto max-w-7xl px-5 py-14 lg:px-8">
      <div class="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <a href="index.html" class="inline-flex items-center gap-2 text-2xl font-black tracking-tight text-white">
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-sm font-black text-white">F</span>
            <span>Flip<span class="text-secondary">Play</span></span>
          </a>
          <p class="mt-4 text-sm leading-relaxed text-zinc-400">
            Platform hiburan digital terpadu untuk streaming Anime &amp; Drama, membaca Manga &amp; Light Novel, serta mengelola koleksi favoritmu dalam satu pengalaman modern.
          </p>
        </div>

        <div>
          <h3 class="text-xs font-bold uppercase tracking-widest text-white">Navigasi</h3>
          <ul class="mt-4 space-y-2.5 text-sm">
            <li><a href="index.html#home" class="transition hover:text-white">Home</a></li>
            <li><a href="index.html#catalog" class="transition hover:text-white">Explore Catalog</a></li>
            <li><a href="explore.html" class="transition hover:text-white">Discover (The Vibe Grid)</a></li>
            <li><a href="index.html#categories" class="transition hover:text-white">Categories</a></li>
            <li><a href="index.html#about" class="transition hover:text-white">About FlipPlay</a></li>
            <li><a href="index.html#contact" class="transition hover:text-white">Contact</a></li>
          </ul>
        </div>

        <div>
          <h3 class="text-xs font-bold uppercase tracking-widest text-white">Kategori Konten</h3>
          <ul class="mt-4 space-y-2.5 text-sm">
            <li><a href="index.html?tipe=Anime#catalog" class="transition hover:text-purple-300">Trending Anime</a></li>
            <li><a href="index.html?tipe=Drama#catalog" class="transition hover:text-pink-300">Popular Drama</a></li>
            <li><a href="index.html?tipe=Manga#catalog" class="transition hover:text-amber-300">Manga Collection</a></li>
            <li><a href="index.html?tipe=Light+Novel#catalog" class="transition hover:text-emerald-300">Light Novel</a></li>
          </ul>
        </div>

        <div>
          <h3 class="text-xs font-bold uppercase tracking-widest text-white">Kontak &amp; Sosial Media</h3>
          <ul class="mt-4 space-y-2.5 text-sm">
            <li>Email: <a href="mailto:support@flipplay.id" class="text-zinc-300 hover:text-white">support@flipplay.id</a></li>
            <li>Lokasi: Malang, Jawa Timur, Indonesia</li>
            <li>Kampus: Informatika — Universitas Muhammadiyah Malang</li>
          </ul>
          <div class="mt-5 flex items-center gap-2.5">
            <a href="https://github.com/Armeuu/Demo-PWeb" target="_blank" rel="noopener noreferrer" aria-label="GitHub FlipPlay" class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xs font-bold text-zinc-300 transition hover:border-purple-500/50 hover:bg-purple-500/20 hover:text-white">
              GH
            </a>
            <a href="https://myanimelist.net" target="_blank" rel="noopener noreferrer" aria-label="MyAnimeList Reference" class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xs font-bold text-zinc-300 transition hover:border-pink-500/50 hover:bg-pink-500/20 hover:text-white">
              MAL
            </a>
            <a href="mailto:support@flipplay.id" aria-label="Email Support" class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xs font-bold text-zinc-300 transition hover:border-amber-500/50 hover:bg-amber-500/20 hover:text-white">
              @
            </a>
          </div>
        </div>
      </div>

      <div class="mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-zinc-500">
        <p>&copy; 2026 FlipPlay Digital Entertainment Platform. All rights reserved.</p>
        <p>Praktikum Pemrograman Web (Modul 1–6) &bull; Laravel REST API + Tailwind CSS v4</p>
      </div>
    </div>
  `;
}

// Expose global reference for debugging/inspection if needed
window.FlipPlay = {
  API_BASE_URL,
  JIKAN_API_URL,
  apiFetch,
  isAuthenticated,
  isCreator,
  logoutUser,
  showToast,
  confirmDialog,
};
