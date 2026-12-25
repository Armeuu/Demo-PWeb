// =========================================================================
// FlipPlay Creator Studio Module (Dashboard, CRUD, Multipart Upload & Preview)
// =========================================================================
import {
  apiFetch,
  requireAuth,
  initAppShell,
  escapeHtml,
  getMediaTypeStyle,
  clearFieldErrors,
  showFieldErrors,
  setButtonLoading,
  showToast,
  confirmDialog,
} from '../api.js';

let studioItems = [];
let currentEditingCoverUrl = null;
let previewObjectUrl = null;

// -------------------------------------------------------------------------
// 1. Live Image Preview Helpers
// -------------------------------------------------------------------------
function revokePreviewUrl() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
}

function updateCoverPreview(srcUrl, badgeLabel = '') {
  const imgEl = document.querySelector('#cover-preview-img');
  const placeholderEl = document.querySelector('#cover-preview-placeholder');
  const badgeEl = document.querySelector('#cover-preview-badge');

  if (srcUrl) {
    if (imgEl) {
      imgEl.src = srcUrl;
      imgEl.classList.remove('hidden');
    }
    placeholderEl?.classList.add('hidden');
    if (badgeEl && badgeLabel) {
      badgeEl.textContent = badgeLabel;
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl?.classList.add('hidden');
    }
  } else {
    if (imgEl) {
      imgEl.src = '';
      imgEl.classList.add('hidden');
    }
    placeholderEl?.classList.remove('hidden');
    badgeEl?.classList.add('hidden');
  }
}

function handleFileInputChange(e) {
  const fileInput = e.target;
  const clearBtn = document.querySelector('#clear-file-btn');
  const errorEl = document.querySelector('#error-file_path');

  revokePreviewUrl();
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }

  const file = fileInput.files?.[0];
  if (!file) {
    clearBtn?.classList.add('hidden');
    updateCoverPreview(currentEditingCoverUrl, currentEditingCoverUrl ? 'Cover Saat Ini' : '');
    return;
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    fileInput.value = '';
    if (errorEl) {
      errorEl.textContent = 'Format file tidak didukung. Gunakan JPG, PNG, atau WEBP.';
      errorEl.classList.remove('hidden');
    }
    updateCoverPreview(currentEditingCoverUrl, currentEditingCoverUrl ? 'Cover Saat Ini' : '');
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    fileInput.value = '';
    if (errorEl) {
      errorEl.textContent = 'Ukuran gambar melebihi batas maksimal 10 MB.';
      errorEl.classList.remove('hidden');
    }
    updateCoverPreview(currentEditingCoverUrl, currentEditingCoverUrl ? 'Cover Saat Ini' : '');
    return;
  }

  previewObjectUrl = URL.createObjectURL(file);
  const sizeKb = (file.size / 1024).toFixed(0);
  updateCoverPreview(previewObjectUrl, `File Baru (${sizeKb} KB)`);
  clearBtn?.classList.remove('hidden');
}

// -------------------------------------------------------------------------
// 2. Dashboard Statistics
// -------------------------------------------------------------------------
async function loadCreatorStats() {
  try {
    const res = await apiFetch('/creator/stats');
    const d = res?.data;
    if (!d) return;

    document.querySelector('#stat-total-media').textContent = String(d.total_media ?? 0);
    document.querySelector('#stat-avg-rating').textContent = `★ ${Number(d.avg_rating ?? 0).toFixed(2)}`;
    document.querySelector('#stat-count-anime').textContent = String(d.by_tipe?.Anime ?? 0);
    document.querySelector('#stat-count-drama').textContent = String(d.by_tipe?.Drama ?? 0);
    document.querySelector('#stat-count-manga').textContent = String(d.by_tipe?.Manga ?? 0);
    document.querySelector('#stat-count-ln').textContent = String(d.by_tipe?.['Light Novel'] ?? 0);
  } catch (_) {
    // Fallback dihitung dari daftar konten apabila endpoint stats belum merespons
  }
}

function updateStatsFallbackFromList() {
  const total = studioItems.length;
  const avg = total
    ? (studioItems.reduce((acc, i) => acc + Number(i.rating ?? 0), 0) / total).toFixed(2)
    : '0.00';

  const setIfDash = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && el.textContent === '-') el.textContent = String(val);
  };

  setIfDash('#stat-total-media', total);
  setIfDash('#stat-avg-rating', `★ ${avg}`);
  setIfDash('#stat-count-anime', studioItems.filter((i) => i.tipe === 'Anime').length);
  setIfDash('#stat-count-drama', studioItems.filter((i) => i.tipe === 'Drama').length);
  setIfDash('#stat-count-manga', studioItems.filter((i) => i.tipe === 'Manga').length);
  setIfDash('#stat-count-ln', studioItems.filter((i) => i.tipe === 'Light Novel').length);
}

// -------------------------------------------------------------------------
// 3. Form Mode Management (Add vs Edit)
// -------------------------------------------------------------------------
function updateTypeHint(tipe) {
  const hintEl = document.querySelector('#tipe-field-hint');
  if (!hintEl) return;
  const hints = {
    Anime: 'Tipe Anime dipilih: disarankan mengisi kolom Episode dan Studio.',
    Drama: 'Tipe Drama dipilih: disarankan mengisi kolom Episode dan Network.',
    Manga: 'Tipe Manga dipilih: disarankan mengisi kolom Chapter dan Penulis.',
    'Light Novel': 'Tipe Light Novel dipilih: disarankan mengisi kolom Chapter/Volume dan Penulis.',
  };
  hintEl.textContent = hints[tipe] || 'Metadata Tambahan (isi kolom yang relevan dengan tipe media):';
}

function resetFormMode() {
  const form = document.querySelector('#creator-form');
  if (!form) return;
  form.reset();
  clearFieldErrors(form);
  revokePreviewUrl();
  currentEditingCoverUrl = null;

  document.querySelector('#media-id').value = '';
  document.querySelector('#form-mode-badge').textContent = 'Mode: Tambah Konten';
  document.querySelector('#form-title').textContent = 'Tambah Konten Media Baru';
  document.querySelector('#submit-btn').textContent = 'Simpan Konten ke Katalog';
  document.querySelector('#cancel-edit-btn')?.classList.add('hidden');
  document.querySelector('#clear-file-btn')?.classList.add('hidden');
  updateCoverPreview(null);
  updateTypeHint('');
}

function startEditItem(item) {
  const form = document.querySelector('#creator-form');
  if (!form || !item) return;

  clearFieldErrors(form);
  revokePreviewUrl();
  form.file_path.value = '';
  document.querySelector('#clear-file-btn')?.classList.add('hidden');

  document.querySelector('#media-id').value = String(item.id);
  form.judul.value = item.judul || '';
  form.tipe.value = item.tipe || '';
  form.tahun.value = item.tahun || '';
  form.genre.value = item.genre || '';
  form.rating.value = item.rating ?? '';
  form.status.value = item.status || 'Ongoing';
  form.episode.value = item.episode ?? '';
  form.chapter.value = item.chapter ?? '';
  form.studio.value = item.studio || '';
  form.penulis.value = item.penulis || '';
  form.network.value = item.network || '';
  form.deskripsi.value = item.deskripsi || '';

  currentEditingCoverUrl = item.file_url || null;
  updateCoverPreview(currentEditingCoverUrl, currentEditingCoverUrl ? 'Cover Saat Ini' : '');
  updateTypeHint(item.tipe);

  document.querySelector('#form-mode-badge').textContent = `Mode: Edit Konten #${item.id}`;
  document.querySelector('#form-title').textContent = `Edit: ${item.judul}`;
  document.querySelector('#submit-btn').textContent = 'Perbarui Konten Media';
  document.querySelector('#cancel-edit-btn')?.classList.remove('hidden');

  document.querySelector('#creator-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// -------------------------------------------------------------------------
// 4. Content List Rendering & Filtering
// -------------------------------------------------------------------------
function renderCreatorTable() {
  const tbodyEl = document.querySelector('#media-tbody');
  const tableWrap = document.querySelector('#creator-table-wrap');
  const emptyEl = document.querySelector('#creator-list-empty');
  if (!tbodyEl) return;

  const q = (document.querySelector('#creator-search')?.value || '').trim().toLowerCase();
  const filterTipe = document.querySelector('#creator-filter-tipe')?.value || '';

  const filtered = studioItems.filter((item) => {
    const matchesQ = !q || (item.judul || '').toLowerCase().includes(q) || (item.genre || '').toLowerCase().includes(q);
    const matchesTipe = !filterTipe || item.tipe === filterTipe;
    return matchesQ && matchesTipe;
  });

  if (filtered.length === 0) {
    tbodyEl.innerHTML = '';
    tableWrap?.classList.add('hidden');
    emptyEl?.classList.remove('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');
  tableWrap?.classList.remove('hidden');

  tbodyEl.innerHTML = filtered
    .map((item) => {
      const style = getMediaTypeStyle(item.tipe);
      const thumbHtml = item.file_url
        ? `<img src="${escapeHtml(item.file_url)}" alt="${escapeHtml(item.judul)}" class="h-16 w-12 rounded-lg object-cover border border-white/10">`
        : `<div class="flex h-16 w-12 items-center justify-center rounded-lg border border-white/10 bg-gradient-to-br ${style.gradient} text-xs font-bold text-white">${style.icon}</div>`;

      return `
        <tr class="transition hover:bg-white/[0.03]">
          <td class="py-3.5 pr-4">${thumbHtml}</td>
          <td class="py-3.5 px-4">
            <a href="detail.html?id=${item.id}" class="font-bold text-white hover:text-purple-300">${escapeHtml(item.judul)}</a>
            <p class="mt-0.5 text-xs text-zinc-400">${escapeHtml(item.tahun || '-')} &bull; ${escapeHtml(item.genre || '-')}</p>
          </td>
          <td class="py-3.5 px-4">
            <span class="rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${style.badge}">
              ${escapeHtml(item.tipe)}
            </span>
          </td>
          <td class="py-3.5 px-4 font-bold text-amber-300">★ ${Number(item.rating ?? 0).toFixed(1)}</td>
          <td class="py-3.5 px-4 text-xs font-semibold text-emerald-300">${escapeHtml(item.status || '-')}</td>
          <td class="py-3.5 pl-4 text-right">
            <div class="inline-flex items-center justify-end gap-2">
              <a href="detail.html?id=${item.id}" class="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:bg-white/15 hover:text-white">
                Detail
              </a>
              <button type="button" data-edit-id="${item.id}" class="creator-edit-btn rounded-lg border border-purple-500/40 bg-purple-500/15 px-3 py-1.5 text-xs font-bold text-purple-200 transition hover:bg-purple-500/30 cursor-pointer">
                Edit
              </button>
              <button type="button" data-del-id="${item.id}" data-del-title="${escapeHtml(item.judul)}" class="creator-del-btn rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white cursor-pointer">
                Hapus
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbodyEl.querySelectorAll('.creator-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-edit-id'));
      const found = studioItems.find((i) => i.id === id);
      if (found) startEditItem(found);
    });
  });

  tbodyEl.querySelectorAll('.creator-del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-del-id'));
      const title = btn.getAttribute('data-del-title') || 'konten ini';

      const confirmed = await confirmDialog({
        title: 'Hapus Konten dari Katalog?',
        message: `Apakah Anda yakin ingin menghapus "${title}" secara permanen beserta file cover-nya dari server?`,
        confirmText: 'Ya, Hapus Permanen',
        cancelText: 'Batal',
        danger: true,
      });
      if (!confirmed) return;

      setButtonLoading(btn, true, '...');
      try {
        await apiFetch(`/creator/media/${id}`, { method: 'DELETE' });
        if (Number(document.querySelector('#media-id')?.value) === id) {
          resetFormMode();
        }
        showToast(`Konten "${title}" berhasil dihapus.`, 'success');
        await Promise.all([loadCreatorMedia(), loadCreatorStats()]);
      } catch (error) {
        setButtonLoading(btn, false, '...', 'Hapus');
        showToast(error.message || 'Gagal menghapus konten.', 'error');
      }
    });
  });
}

async function loadCreatorMedia() {
  const loadingEl = document.querySelector('#creator-list-loading');
  const tableWrap = document.querySelector('#creator-table-wrap');
  const emptyEl = document.querySelector('#creator-list-empty');

  loadingEl?.classList.remove('hidden');
  tableWrap?.classList.add('hidden');
  emptyEl?.classList.add('hidden');

  try {
    const res = await apiFetch('/creator/media?per_page=100');
    studioItems = res?.data || [];
    loadingEl?.classList.add('hidden');
    updateStatsFallbackFromList();
    renderCreatorTable();

    // Check URL query ?edit=<id> on initial load
    const params = new URLSearchParams(window.location.search);
    const editParam = Number(params.get('edit'));
    if (editParam) {
      const itemToEdit = studioItems.find((i) => i.id === editParam);
      if (itemToEdit) {
        startEditItem(itemToEdit);
        window.history.replaceState({}, '', 'creator.html');
      }
    }
  } catch (error) {
    loadingEl?.classList.add('hidden');
    showToast(error.message || 'Gagal memuat daftar konten Creator Studio.', 'error');
  }
}

// -------------------------------------------------------------------------
// 5. Submit Create / Update via FormData
// -------------------------------------------------------------------------
async function handleFormSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const submitBtn = document.querySelector('#submit-btn');
  const editId = document.querySelector('#media-id')?.value;

  clearFieldErrors(form);

  const clientErrors = {};
  if (!form.judul.value.trim()) clientErrors.judul = ['Judul media wajib diisi.'];
  if (!form.tipe.value) clientErrors.tipe = ['Pilih tipe media terlebih dahulu.'];
  if (!form.tahun.value) clientErrors.tahun = ['Tahun rilis wajib diisi.'];

  if (Object.keys(clientErrors).length > 0) {
    showFieldErrors(form, clientErrors);
    showToast('Mohon lengkapi kolom wajib yang ditandai.', 'warning');
    return;
  }

  const formData = new FormData(form);
  const fileInput = form.querySelector('#file_path');
  if (!fileInput?.files || fileInput.files.length === 0) {
    formData.delete('file_path');
  }

  // Bersihkan field opsional kosong agar validasi integer/numeric nullable di Laravel bersih
  ['rating', 'episode', 'chapter', 'genre', 'studio', 'penulis', 'network', 'deskripsi'].forEach((field) => {
    const val = formData.get(field);
    if (typeof val === 'string' && val.trim() === '') {
      formData.delete(field);
    }
  });

  setButtonLoading(submitBtn, true, editId ? 'Memperbarui Konten...' : 'Mengunggah & Menyimpan...');

  try {
    if (editId) {
      formData.append('_method', 'PATCH');
      await apiFetch(`/creator/media/${editId}`, {
        method: 'POST',
        body: formData,
      });
      showToast('Konten media berhasil diperbarui!', 'success');
    } else {
      await apiFetch('/creator/media', {
        method: 'POST',
        body: formData,
      });
      showToast('Konten media baru berhasil ditambahkan ke katalog!', 'success');
    }

    resetFormMode();
    await Promise.all([loadCreatorMedia(), loadCreatorStats()]);
  } catch (error) {
    if (error.status === 422 && error.errors) {
      showFieldErrors(form, error.errors);
      showToast('Validasi gagal (422). Periksa pesan kesalahan pada formulir.', 'error');
    } else {
      showToast(error.message || 'Gagal menyimpan konten media.', 'error');
    }
  } finally {
    const stillEditing = Boolean(document.querySelector('#media-id')?.value);
    setButtonLoading(
      submitBtn,
      false,
      'Menyimpan...',
      stillEditing ? 'Perbarui Konten Media' : 'Simpan Konten ke Katalog'
    );
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth({ creatorOnly: true })) return;
  initAppShell({ activePage: 'creator' });

  await Promise.all([loadCreatorStats(), loadCreatorMedia()]);

  document.querySelector('#creator-form')?.addEventListener('submit', handleFormSubmit);
  document.querySelector('#cancel-edit-btn')?.addEventListener('click', resetFormMode);
  document.querySelector('#refresh-btn')?.addEventListener('click', () => {
    loadCreatorStats();
    loadCreatorMedia();
  });

  document.querySelector('#tipe')?.addEventListener('change', (e) => updateTypeHint(e.target.value));
  document.querySelector('#file_path')?.addEventListener('change', handleFileInputChange);
  document.querySelector('#clear-file-btn')?.addEventListener('click', () => {
    const fileInput = document.querySelector('#file_path');
    if (fileInput) fileInput.value = '';
    revokePreviewUrl();
    document.querySelector('#clear-file-btn')?.classList.add('hidden');
    updateCoverPreview(currentEditingCoverUrl, currentEditingCoverUrl ? 'Cover Saat Ini' : '');
  });

  document.querySelector('#creator-search')?.addEventListener('input', renderCreatorTable);
  document.querySelector('#creator-filter-tipe')?.addEventListener('change', renderCreatorTable);
});
