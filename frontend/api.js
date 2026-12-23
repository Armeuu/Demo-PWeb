// =========================================================================
// FlipPlay Frontend API Client (Terpusat) - Demo Modul 6
// =========================================================================
const API_BASE_URL = (window.FLIPPLAY_CONFIG && window.FLIPPLAY_CONFIG.API_BASE_URL)
    ? window.FLIPPLAY_CONFIG.API_BASE_URL.replace(/\/$/, '')
    : 'http://127.0.0.1:8000/api';

function getToken() {
    return localStorage.getItem('token');
}

function getUserRole() {
    return localStorage.getItem('userRole');
}

function getUserName() {
    return localStorage.getItem('userName');
}

function clearAuthSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
}

function handleExpiredSession(message = 'Sesi kamu telah berakhir, silakan login kembali.') {
    clearAuthSession();
    sessionStorage.setItem('authFlashError', message);
    window.location.href = 'login.html';
}

/**
 * Fungsi fetch terpusat untuk seluruh request ke backend Laravel API.
 * - Otomatis melampirkan Bearer token JWT dari localStorage
 * - Otomatis men-set Content-Type: application/json jika body bukan FormData
 * - Menangani 401 (sesi berakhir / token tidak valid) secara global
 */
async function apiFetch(endpoint, options = {}) {
    const token = getToken();

    const headers = {
        Accept: 'application/json',
        ...options.headers,
    };

    if (!(options.body instanceof FormData) && options.body) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    if (response.status === 401 && !options.skipAuthRedirect) {
        handleExpiredSession();
        throw new Error('Sesi berakhir, silakan login ulang.');
    }

    if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const error = new Error(errorBody?.message || 'Terjadi kesalahan pada server.');
        error.status = response.status;
        error.body = errorBody;
        throw error;
    }

    if (response.status === 204) return null;

    return response.json();
}

/**
 * Logout: memanggil endpoint backend agar token masuk blacklist,
 * lalu menghapus token di localStorage dan redirect ke halaman login.
 */
async function logoutUser() {
    try {
        if (getToken()) {
            await apiFetch('/auth/logout', { method: 'POST', skipAuthRedirect: true });
        }
    } catch (_) {
        // Tetap bersihkan sesi client meskipun request logout gagal
    } finally {
        clearAuthSession();
        window.location.href = 'login.html';
    }
}

/**
 * Menyesuaikan navigasi berdasarkan status login & role pengguna.
 * Catatan: penyembunyian menu ini hanya untuk UX; proteksi asli ada di backend middleware.
 */
function renderNavigation() {
    const token = getToken();
    const role = getUserRole();
    const name = getUserName();

    const creatorMenuEl = document.querySelector('#creator-studio-menu');
    const loginMenuEl = document.querySelector('#login-menu');
    const registerMenuEl = document.querySelector('#register-menu');
    const logoutBtnEl = document.querySelector('#logout-btn');
    const userInfoEl = document.querySelector('#user-info');

    if (creatorMenuEl) {
        if (token && role === 'creator') {
            creatorMenuEl.classList.remove('hidden');
        } else {
            creatorMenuEl.classList.add('hidden');
        }
    }

    if (token) {
        if (loginMenuEl) loginMenuEl.classList.add('hidden');
        if (registerMenuEl) registerMenuEl.classList.add('hidden');
        if (logoutBtnEl) {
            logoutBtnEl.classList.remove('hidden');
            logoutBtnEl.onclick = logoutUser;
        }
        if (userInfoEl) {
            userInfoEl.classList.remove('hidden');
            userInfoEl.textContent = `${name || 'User'} (${role || 'user'})`;
        }
    } else {
        if (loginMenuEl) loginMenuEl.classList.remove('hidden');
        if (registerMenuEl) registerMenuEl.classList.remove('hidden');
        if (logoutBtnEl) logoutBtnEl.classList.add('hidden');
        if (userInfoEl) userInfoEl.classList.add('hidden');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
}

function showFieldErrors(form, errors) {
    if (!errors) return;
    Object.entries(errors).forEach(([field, messages]) => {
        const errorEl = form.querySelector(`#error-${field}`);
        if (errorEl) {
            errorEl.textContent = Array.isArray(messages) ? messages[0] : String(messages);
        }
    });
}

function clearFieldErrors(form) {
    form.querySelectorAll('[id^="error-"]').forEach((el) => {
        el.textContent = '';
    });
}

function tipeBadgeClass(tipe) {
    if (tipe === 'Anime') return 'badge-anime';
    if (tipe === 'Manga') return 'badge-manga';
    if (tipe === 'Drama') return 'badge-drama';
    return 'badge-role';
}
