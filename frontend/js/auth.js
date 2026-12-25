// =========================================================================
// FlipPlay Authentication Page Module (Login & Register - Modul 5 & 6)
// =========================================================================
import {
  apiFetch,
  initAppShell,
  isAuthenticated,
  getUserRole,
  saveAuthSession,
  setFlashMessage,
  clearFieldErrors,
  showFieldErrors,
  setButtonLoading,
  showToast,
} from '../api.js';

function showInlineAlert(box, type, message) {
  if (!box) return;
  const styles = {
    error: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
    success: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    warning: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
  };
  box.className = `mb-5 rounded-2xl border px-4 py-3.5 text-sm font-medium ${styles[type] || styles.error}`;
  box.textContent = message;
  box.classList.remove('hidden');
}

function initLoginPage() {
  const form = document.querySelector('#login-form');
  if (!form) return;

  initAppShell({ activePage: 'login' });

  if (isAuthenticated()) {
    window.location.replace(getUserRole() === 'creator' ? 'creator.html' : 'index.html');
    return;
  }

  const alertBox = document.querySelector('#alert-box');
  const submitBtn = document.querySelector('#submit-btn');

  // Quick-fill demo credential buttons
  document.querySelectorAll('[data-demo-email]').forEach((btn) => {
    btn.addEventListener('click', () => {
      form.email.value = btn.getAttribute('data-demo-email') || '';
      form.password.value = btn.getAttribute('data-demo-password') || '';
      clearFieldErrors(form);
      alertBox?.classList.add('hidden');
      showToast('Kredensial akun demo telah diisi. Klik "Masuk ke FlipPlay".', 'info', 2500);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    alertBox?.classList.add('hidden');

    const email = form.email.value.trim();
    const password = form.password.value;

    if (!email || !password) {
      showFieldErrors(form, {
        ...(!email ? { email: ['Email wajib diisi.'] } : {}),
        ...(!password ? { password: ['Password wajib diisi.'] } : {}),
      });
      return;
    }

    setButtonLoading(submitBtn, true, 'Memverifikasi...');

    try {
      const result = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password },
        skipAuthRedirect: true,
      });

      saveAuthSession(result.token, result.user);
      setFlashMessage('success', `Selamat datang kembali, ${result.user.name}!`);

      const returnTo = sessionStorage.getItem('flipplayReturnTo');
      sessionStorage.removeItem('flipplayReturnTo');

      if (returnTo && !(returnTo.startsWith('creator.html') && result.user.role !== 'creator')) {
        window.location.href = returnTo;
      } else if (result.user.role === 'creator') {
        window.location.href = 'creator.html';
      } else {
        window.location.href = 'index.html';
      }
    } catch (error) {
      if (error.status === 422 && error.errors) {
        showFieldErrors(form, error.errors);
      } else {
        showInlineAlert(alertBox, 'error', error.message || 'Email atau password tidak sesuai.');
      }
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

function initRegisterPage() {
  const form = document.querySelector('#register-form');
  if (!form) return;

  initAppShell({ activePage: 'register' });

  if (isAuthenticated()) {
    window.location.replace('index.html');
    return;
  }

  const alertBox = document.querySelector('#alert-box');
  const submitBtn = document.querySelector('#submit-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    alertBox?.classList.add('hidden');

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const passwordConfirm = form.password_confirmation ? form.password_confirmation.value : password;

    const clientErrors = {};
    if (name.length < 2) clientErrors.name = ['Nama lengkap minimal 2 karakter.'];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) clientErrors.email = ['Masukkan format alamat email yang valid.'];
    if (password.length < 6) clientErrors.password = ['Password minimal terdiri dari 6 karakter.'];
    if (password !== passwordConfirm) clientErrors.password_confirmation = ['Konfirmasi password tidak cocok.'];

    if (Object.keys(clientErrors).length > 0) {
      showFieldErrors(form, clientErrors);
      return;
    }

    setButtonLoading(submitBtn, true, 'Mendaftarkan Akun...');

    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: { name, email, password },
        skipAuthRedirect: true,
      });

      form.reset();
      setFlashMessage('success', 'Registrasi berhasil! Silakan login menggunakan akun baru Anda.');
      window.location.href = 'login.html';
    } catch (error) {
      if (error.status === 422 && error.errors) {
        showFieldErrors(form, error.errors);
      } else {
        showInlineAlert(alertBox, 'error', error.message || 'Registrasi gagal diproses.');
      }
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initLoginPage();
  initRegisterPage();
});
