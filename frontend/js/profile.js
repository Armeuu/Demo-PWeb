// =========================================================================
// FlipPlay User Profile & Account Settings Module
// =========================================================================
import {
  apiFetch,
  requireAuth,
  initAppShell,
  renderUnifiedNavbar,
  saveAuthSession,
  logoutUser,
  clearFieldErrors,
  showFieldErrors,
  setButtonLoading,
  showToast,
} from '../api.js';

function populateProfileView(user) {
  if (!user) return;
  saveAuthSession(null, user);

  const avatarEl = document.querySelector('#profile-avatar');
  if (avatarEl) avatarEl.textContent = (user.name || 'U').charAt(0).toUpperCase();

  document.querySelector('#profile-display-name').textContent = user.name || 'Pengguna';
  document.querySelector('#profile-display-email').textContent = user.email || '-';

  const roleBadge = document.querySelector('#profile-role-badge');
  if (roleBadge) {
    roleBadge.textContent = user.role || 'user';
    roleBadge.className =
      user.role === 'creator'
        ? 'rounded-full border border-pink-500/40 bg-secondary/25 px-3 py-0.5 text-xs font-bold uppercase text-pink-200'
        : 'rounded-full border border-purple-500/40 bg-purple-500/20 px-3 py-0.5 text-xs font-bold uppercase text-purple-200';
  }

  const joinedEl = document.querySelector('#profile-joined');
  if (joinedEl && user.created_at) {
    joinedEl.textContent = `Terdaftar sejak: ${user.created_at}`;
  }

  document.querySelector('#profile-col-count').textContent = String(user.koleksi_count ?? 0);

  if (user.role === 'creator') {
    const creatorLink = document.querySelector('#profile-creator-link');
    creatorLink?.classList.remove('hidden');
    document.querySelector('#profile-created-count').textContent = String(user.created_media_count ?? 0);
  }

  const form = document.querySelector('#profile-form');
  if (form) {
    form.name.value = user.name || '';
    form.email.value = user.email || '';
  }
}

async function loadProfile() {
  try {
    const res = await apiFetch('/auth/me');
    if (res?.user) {
      populateProfileView(res.user);
    }
  } catch (err) {
    showToast(err.message || 'Gagal memuat data profil.', 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  initAppShell({ activePage: 'profile' });
  loadProfile();

  const form = document.querySelector('#profile-form');
  const saveBtn = document.querySelector('#profile-save-btn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const passwordConfirmation = form.password_confirmation.value;

    const payload = { name, email };
    if (password || passwordConfirmation) {
      if (password.length < 6) {
        showFieldErrors(form, { password: ['Password baru minimal 6 karakter.'] });
        return;
      }
      if (password !== passwordConfirmation) {
        showFieldErrors(form, { password_confirmation: ['Konfirmasi password baru tidak cocok.'] });
        return;
      }
      payload.password = password;
      payload.password_confirmation = passwordConfirmation;
    }

    setButtonLoading(saveBtn, true, 'Menyimpan...');
    try {
      const res = await apiFetch('/auth/profile', {
        method: 'PATCH',
        body: payload,
      });
      populateProfileView(res.user);
      renderUnifiedNavbar('profile');
      form.password.value = '';
      form.password_confirmation.value = '';
      showToast('Profil akun berhasil diperbarui!', 'success');
    } catch (error) {
      if (error.status === 422 && error.errors) {
        showFieldErrors(form, error.errors);
      } else {
        showToast(error.message || 'Gagal memperbarui profil.', 'error');
      }
    } finally {
      setButtonLoading(saveBtn, false, 'Menyimpan...', 'Simpan Perubahan Profil');
    }
  });

  document.querySelector('#profile-logout-btn')?.addEventListener('click', logoutUser);
});
