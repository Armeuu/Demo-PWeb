// =========================================================================
// 1. Base URL API terpusat (tidak hardcode di setiap fungsi)
// =========================================================================
const API_BASE_URL = 'http://127.0.0.1:8000/api';

// =========================================================================
// 2. Fungsi Fetch Terpusat (apiFetch)
// =========================================================================
async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem('token');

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

    if (response.status === 401) {
        handleExpiredSession();
        throw new Error('Sesi berakhir atau belum login. Silakan login terlebih dahulu.');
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

function handleExpiredSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    updateAuthUI();
}

// =========================================================================
// 3. Menampilkan Data Katalog (GET /media) dengan Loading State
// =========================================================================
async function getMedia() {
    const listEl = document.querySelector('#media-list');
    const statusEl = document.querySelector('#status-message');

    statusEl.className = 'status-message';
    statusEl.textContent = 'Memuat data dari server...';
    listEl.innerHTML = '';

    try {
        const result = await apiFetch('/media');
        const items = result.data || [];

        if (items.length === 0) {
            statusEl.textContent = 'Belum ada data media di database.';
            return;
        }

        statusEl.textContent = '';
        listEl.innerHTML = items
            .map((item) => `
                <div class="media-card">
                    <div>
                        <h3>${escapeHtml(item.judul)}</h3>
                        <p class="media-meta">
                            <strong>${escapeHtml(item.tipe)}</strong> &middot;
                            Tahun ${item.tahun} &middot;
                            Rating ${item.rating ?? 0}/10
                        </p>
                        <p class="media-meta">${escapeHtml(item.genre || '-')}</p>
                    </div>
                    <div class="media-actions">
                        <button type="button" class="btn btn-danger" onclick="deleteMedia(${item.id})">
                            Hapus
                        </button>
                    </div>
                </div>
            `)
            .join('');
    } catch (error) {
        statusEl.className = 'status-message error';
        statusEl.textContent = `Gagal memuat data: ${error.message}`;
    }
}

// =========================================================================
// 4. Menambah Data (POST /media) + Error Validasi 422 Per Field
// =========================================================================
async function submitMedia(event) {
    event.preventDefault();

    const form = event.target;
    const submitBtn = form.querySelector('#submit-btn');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan...';
    clearFieldErrors(form);

    const payload = {
        judul: form.judul.value.trim(),
        tipe: form.tipe.value,
        tahun: form.tahun.value ? Number(form.tahun.value) : '',
        genre: form.genre.value.trim() || null,
        rating: form.rating.value ? Number(form.rating.value) : null,
        status: form.status.value.trim() || 'Selesai',
    };

    try {
        await apiFetch('/media', {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        form.reset();
        await getMedia();
    } catch (error) {
        if (error.status === 422 && error.body?.errors) {
            showFieldErrors(form, error.body.errors);
        } else if (error.status === 403) {
            alert('Akses ditolak (403): Hanya akun dengan role creator yang dapat menambah media.');
        } else {
            alert(`Gagal menyimpan: ${error.message}`);
        }
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Simpan Media';
    }
}

function showFieldErrors(form, errors) {
    Object.entries(errors).forEach(([field, messages]) => {
        const errorEl = form.querySelector(`#error-${field}`);
        if (errorEl) {
            errorEl.textContent = messages[0];
        }
    });
}

function clearFieldErrors(form) {
    form.querySelectorAll('[id^="error-"]').forEach((el) => {
        el.textContent = '';
    });
}

// =========================================================================
// 5. Menghapus Data (DELETE /media/{id}) dengan Konfirmasi
// =========================================================================
async function deleteMedia(mediaId) {
    const confirmed = confirm('Yakin ingin menghapus media ini? Tindakan ini tidak dapat dibatalkan.');
    if (!confirmed) return;

    try {
        await apiFetch(`/media/${mediaId}`, { method: 'DELETE' });
        await getMedia();
    } catch (error) {
        if (error.status === 403) {
            alert('Akses ditolak (403): Hanya akun dengan role creator yang dapat menghapus media.');
        } else if (error.status === 404) {
            alert('Data tidak ditemukan, mungkin sudah terhapus sebelumnya.');
            await getMedia();
        } else {
            alert(`Gagal menghapus: ${error.message}`);
        }
    }
}

// =========================================================================
// 6. Helper Login Creator Demo & Logout untuk Pengujian RBAC di Codelab
// =========================================================================
async function loginCreatorDemo() {
    try {
        const result = await apiFetch('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: 'creator@flipplay.id',
                password: 'password123',
            }),
        });

        localStorage.setItem('token', result.token);
        localStorage.setItem('userRole', result.user.role);
        updateAuthUI();
    } catch (error) {
        alert(`Login gagal: ${error.message}`);
    }
}

async function logout() {
    try {
        await apiFetch('/auth/logout', { method: 'POST' });
    } catch (_) {
        // Abaikan error jika token sudah kedaluwarsa
    } finally {
        handleExpiredSession();
    }
}

function updateAuthUI() {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('userRole');
    const statusEl = document.querySelector('#auth-status');
    const loginBtn = document.querySelector('#btn-login-creator');
    const logoutBtn = document.querySelector('#btn-logout');

    if (token) {
        statusEl.textContent = `Login (${role || 'user'})`;
        statusEl.className = 'badge badge-success';
        loginBtn.classList.add('hidden');
        logoutBtn.classList.remove('hidden');
    } else {
        statusEl.textContent = 'Belum Login';
        statusEl.className = 'badge badge-muted';
        loginBtn.classList.remove('hidden');
        logoutBtn.classList.add('hidden');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = String(text ?? '');
    return div.innerHTML;
}

// =========================================================================
// Inisialisasi Event Listeners saat halaman dimuat
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    getMedia();

    document.querySelector('#media-form').addEventListener('submit', submitMedia);
    document.querySelector('#btn-refresh').addEventListener('click', getMedia);
    document.querySelector('#btn-login-creator').addEventListener('click', loginCreatorDemo);
    document.querySelector('#btn-logout').addEventListener('click', logout);
});
