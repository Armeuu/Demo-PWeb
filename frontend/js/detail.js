// =========================================================================
// FlipPlay Media Detail & Personal Collection Action Module
// =========================================================================
import {
  apiFetch,
  initAppShell,
  isAuthenticated,
  isCreator,
  setFlashMessage,
  escapeHtml,
  getMediaTypeStyle,
  formatMediaDuration,
  renderCoverVisual,
  setButtonLoading,
  showToast,
  confirmDialog,
} from '../api.js';

let currentMedia = null;
let existingCollectionEntry = null;

function getProductionOrigin(item) {
  return item.studio || item.penulis || item.network || '-';
}

function renderMediaDetail(item) {
  currentMedia = item;
  document.title = `${item.judul} — FlipPlay`;

  const style = getMediaTypeStyle(item.tipe);
  const coverWrap = document.querySelector('#detail-cover-wrap');
  if (coverWrap) coverWrap.innerHTML = renderCoverVisual(item, 'aspect-[3/4]');

  const fileLinkWrap = document.querySelector('#detail-file-link-wrap');
  if (fileLinkWrap) {
    fileLinkWrap.innerHTML = item.file_url
      ? `<a href="${escapeHtml(item.file_url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-semibold text-purple-300 hover:text-purple-200">Buka Gambar Cover Asli ↗</a>`
      : '';
  }

  const tipeBadge = document.querySelector('#detail-tipe-badge');
  if (tipeBadge) {
    tipeBadge.className = `rounded-full border px-3.5 py-1 text-xs font-bold uppercase ${style.badge}`;
    tipeBadge.textContent = item.tipe;
  }

  document.querySelector('#detail-rating-badge').textContent = `★ ${Number(item.rating ?? 0).toFixed(1)} / 10`;
  document.querySelector('#detail-status-badge').textContent = item.status || 'Tersedia';
  document.querySelector('#detail-title').textContent = item.judul;
  document.querySelector('#detail-info-singkat').textContent = item.info_singkat || '';
  document.querySelector('#detail-tahun').textContent = String(item.tahun || '-');
  document.querySelector('#detail-durasi').textContent = formatMediaDuration(item);
  document.querySelector('#detail-produksi').textContent = getProductionOrigin(item);

  const collectorsCount = Array.isArray(item.pengguna_koleksi) ? item.pengguna_koleksi.length : 0;
  document.querySelector('#detail-collectors').textContent = `${collectorsCount} Pengguna`;

  document.querySelector('#detail-deskripsi').textContent =
    item.deskripsi || 'Belum ada deskripsi lengkap untuk media ini.';

  const creatorMeta = document.querySelector('#detail-creator-meta');
  if (creatorMeta) {
    const creatorLabel = item.creator?.name ? `Dikelola oleh ${item.creator.name}` : 'Katalog Resmi FlipPlay';
    creatorMeta.textContent = `${creatorLabel} • Diperbarui: ${item.updated_at || item.created_at || '-'}`;
  }

  const genresWrap = document.querySelector('#detail-genres');
  if (genresWrap) {
    const genres = (item.genre || '')
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);
    genresWrap.innerHTML = genres
      .map((g) => `<span class="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-200">${escapeHtml(g)}</span>`)
      .join('');
  }

  if (isCreator()) {
    const editBtn = document.querySelector('#detail-edit-creator-btn');
    if (editBtn) {
      editBtn.href = `creator.html?edit=${item.id}`;
      editBtn.classList.remove('hidden');
    }
  }
}

async function setupCollectionControls(mediaId, mediaTipe) {
  const guestCta = document.querySelector('#guest-collection-cta');
  const guestBtn = document.querySelector('#guest-login-collect-btn');
  const form = document.querySelector('#collection-action-form');
  const statusSelect = document.querySelector('#col-status');
  const noteInput = document.querySelector('#col-catatan');
  const saveBtn = document.querySelector('#col-save-btn');
  const removeBtn = document.querySelector('#col-remove-btn');
  const savedPill = document.querySelector('#collection-saved-pill');

  if (!isAuthenticated()) {
    guestCta?.classList.remove('hidden');
    guestBtn?.addEventListener('click', () => {
      sessionStorage.setItem('flipplayReturnTo', `detail.html?id=${mediaId}`);
      setFlashMessage('warning', 'Silakan login terlebih dahulu untuk menambahkan media ke koleksi pribadi.');
      window.location.href = 'login.html';
    });
    return;
  }

  form?.classList.remove('hidden');

  if (statusSelect) {
    statusSelect.value = mediaTipe === 'Manga' || mediaTipe === 'Light Novel' ? 'Sedang Dibaca' : 'Sedang Ditonton';
  }

  const syncEntryState = () => {
    if (existingCollectionEntry) {
      savedPill?.classList.remove('hidden');
      removeBtn?.classList.remove('hidden');
      if (saveBtn) saveBtn.textContent = 'Perbarui Status & Catatan';
      if (statusSelect && existingCollectionEntry.koleksi_info?.status_koleksi) {
        statusSelect.value = existingCollectionEntry.koleksi_info.status_koleksi;
      }
      if (noteInput) {
        noteInput.value = existingCollectionEntry.koleksi_info?.catatan || '';
      }
    } else {
      savedPill?.classList.add('hidden');
      removeBtn?.classList.add('hidden');
      if (saveBtn) saveBtn.textContent = '+ Simpan ke Koleksi Saya';
    }
  };

  try {
    const colRes = await apiFetch('/me/collection');
    const list = colRes?.data || [];
    existingCollectionEntry = list.find((m) => m.id === mediaId) || null;
    syncEntryState();
  } catch (_) {
    // Biarkan form tetap aktif jika pengecekan awal gagal
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = statusSelect?.value || 'Sedang Ditonton';
    const catatan = noteInput?.value.trim() || '';

    setButtonLoading(saveBtn, true, 'Menyimpan...');

    try {
      if (existingCollectionEntry) {
        await apiFetch(`/me/collection/${mediaId}`, {
          method: 'PATCH',
          body: { status, catatan },
        });
        existingCollectionEntry.koleksi_info = {
          ...(existingCollectionEntry.koleksi_info || {}),
          status_koleksi: status,
          catatan,
        };
        showToast('Status dan catatan koleksi berhasil diperbarui.', 'success');
      } else {
        await apiFetch('/me/collection', {
          method: 'POST',
          body: { media_id: mediaId, status, catatan },
        });
        existingCollectionEntry = {
          id: mediaId,
          koleksi_info: { status_koleksi: status, catatan },
        };
        showToast('Media berhasil ditambahkan ke Koleksi Saya!', 'success');
      }
    } catch (error) {
      showToast(error.message || 'Gagal memperbarui koleksi.', 'error');
    } finally {
      setButtonLoading(
        saveBtn,
        false,
        'Menyimpan...',
        existingCollectionEntry ? 'Perbarui Status & Catatan' : '+ Simpan ke Koleksi Saya'
      );
      syncEntryState();
    }
  });

  removeBtn?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Hapus dari Koleksi Pribadi?',
      message: `Hapus "${currentMedia?.judul || 'media ini'}" dari daftar Koleksi Saya?`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      danger: true,
    });
    if (!ok) return;

    setButtonLoading(removeBtn, true, 'Menghapus...');
    try {
      await apiFetch(`/me/collection/${mediaId}`, { method: 'DELETE' });
      existingCollectionEntry = null;
      if (noteInput) noteInput.value = '';
      showToast('Media telah dihapus dari Koleksi Saya.', 'info');
    } catch (error) {
      showToast(error.message || 'Gagal menghapus dari koleksi.', 'error');
    } finally {
      setButtonLoading(removeBtn, false, 'Menghapus...', 'Hapus dari Koleksi');
      syncEntryState();
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  initAppShell({ activePage: 'explore' });

  const params = new URLSearchParams(window.location.search);
  const mediaId = Number(params.get('id'));
  const loadingEl = document.querySelector('#detail-loading');
  const errorEl = document.querySelector('#detail-error');
  const errorMsgEl = document.querySelector('#detail-error-msg');
  const contentEl = document.querySelector('#detail-content');

  if (!mediaId) {
    loadingEl?.classList.add('hidden');
    if (errorMsgEl) errorMsgEl.textContent = 'Parameter ID media tidak valid atau tidak disertakan pada URL.';
    errorEl?.classList.remove('hidden');
    return;
  }

  try {
    const res = await apiFetch(`/media/${mediaId}`, { skipAuthRedirect: true });
    const item = res?.data || res;

    loadingEl?.classList.add('hidden');
    contentEl?.classList.remove('hidden');
    renderMediaDetail(item);
    await setupCollectionControls(item.id, item.tipe);
  } catch (error) {
    loadingEl?.classList.add('hidden');
    if (errorMsgEl) errorMsgEl.textContent = error.message || 'Media tidak ditemukan di server.';
    errorEl?.classList.remove('hidden');
  }
});
