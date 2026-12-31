// =========================================================================
// FlipPlay Media Detail, Personal Collection & Reviews Module
// =========================================================================
import {
  apiFetch,
  initAppShell,
  isAuthenticated,
  isCreator,
  getUserId,
  syncCurrentUser,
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
let reviewsList = [];
let editingReviewId = null;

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

// -------------------------------------------------------------------------
// Personal Collection Controls
// -------------------------------------------------------------------------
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

// -------------------------------------------------------------------------
// Reviews / Ulasan Pengguna (Public Read, Auth Create, Owner Edit/Delete)
// -------------------------------------------------------------------------
function updateCharCounter(textarea, counterEl) {
  if (!textarea || !counterEl) return;
  const len = textarea.value.trim().length;
  counterEl.textContent = `${len} / 500`;
  if (len === 0) {
    counterEl.className = 'text-xs font-semibold text-zinc-400';
  } else if (len < 10) {
    counterEl.className = 'text-xs font-semibold text-amber-400';
  } else {
    counterEl.className = 'text-xs font-semibold text-emerald-400';
  }
}

function getCurrentUserIdNumber() {
  const raw = getUserId();
  return raw ? Number(raw) : null;
}

function syncReviewFormVisibility() {
  const guestBox = document.querySelector('#review-guest-box');
  const alreadyBox = document.querySelector('#review-already-box');
  const createForm = document.querySelector('#review-create-form');
  const countBadge = document.querySelector('#review-count-badge');

  if (countBadge) {
    countBadge.textContent = String(reviewsList.length);
  }

  if (!isAuthenticated()) {
    guestBox?.classList.remove('hidden');
    alreadyBox?.classList.add('hidden');
    createForm?.classList.add('hidden');
    return;
  }

  guestBox?.classList.add('hidden');
  const currentUserId = getCurrentUserIdNumber();
  const myReview = currentUserId
    ? reviewsList.find((r) => Number(r.user_id) === currentUserId)
    : null;

  if (myReview) {
    alreadyBox?.classList.remove('hidden');
    createForm?.classList.add('hidden');
  } else {
    alreadyBox?.classList.add('hidden');
    createForm?.classList.remove('hidden');
  }
}

function renderReviewsList() {
  const listEl = document.querySelector('#review-list');
  const emptyEl = document.querySelector('#review-empty');
  if (!listEl) return;

  syncReviewFormVisibility();

  if (reviewsList.length === 0) {
    listEl.innerHTML = '';
    emptyEl?.classList.remove('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');
  const currentUserId = getCurrentUserIdNumber();

  listEl.innerHTML = reviewsList
    .map((review) => {
      const authorName = review.user?.name || 'Pengguna FlipPlay';
      const authorRole = review.user?.role || 'user';
      const isOwner = isAuthenticated() && currentUserId !== null && Number(review.user_id) === currentUserId;
      const isEditingThis = isOwner && editingReviewId === review.id;

      const timestampText = review.is_edited
        ? `Dibuat: ${review.created_at || '-'} • Diedit: ${review.updated_at || '-'}`
        : `Dibuat: ${review.created_at || '-'}`;

      const roleBadgeCls =
        authorRole === 'creator'
          ? 'border-pink-500/40 bg-secondary/20 text-pink-200'
          : 'border-white/15 bg-white/10 text-zinc-300';

      const ownerControlsHtml =
        isOwner && !isEditingThis
          ? `
            <div class="flex items-center gap-2">
              <button
                type="button"
                data-edit-review-id="${review.id}"
                class="review-edit-btn rounded-lg border border-purple-500/40 bg-purple-500/15 px-3 py-1.5 text-xs font-bold text-purple-200 transition hover:bg-purple-500/30 cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                data-delete-review-id="${review.id}"
                class="review-delete-btn rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white cursor-pointer"
              >
                Hapus
              </button>
            </div>
          `
          : '';

      const bodyHtml = isEditingThis
        ? `
          <form class="review-edit-form mt-4 space-y-3" data-review-id="${review.id}" novalidate>
            <div class="flex items-center justify-between gap-2">
              <label class="text-[11px] font-bold uppercase tracking-wider text-purple-300">Edit Ulasan Anda</label>
              <span class="review-edit-counter text-xs font-semibold text-zinc-400">${(review.content || '').trim().length} / 500</span>
            </div>
            <textarea
              name="content"
              rows="3"
              maxlength="500"
              class="w-full rounded-xl border border-purple-500/50 bg-zinc-950 px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-primary"
            >${escapeHtml(review.content || '')}</textarea>
            <p class="review-edit-error hidden text-xs font-medium text-rose-400"></p>
            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                class="review-cancel-edit-btn rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                class="review-save-edit-btn rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white transition hover:bg-primary-dark cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        `
        : `<p class="mt-3 text-sm sm:text-base leading-relaxed text-zinc-200 whitespace-pre-line break-words">${escapeHtml(review.content || '')}</p>`;

      return `
        <article class="rounded-2xl border ${isOwner ? 'border-purple-500/40 bg-purple-500/[0.06]' : 'border-white/10 bg-black/25'} p-5 transition">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-sm font-black text-white uppercase">
                ${escapeHtml(authorName.charAt(0))}
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm font-bold text-white truncate">${escapeHtml(authorName)}</h3>
                  <span class="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${roleBadgeCls}">
                    ${escapeHtml(authorRole)}
                  </span>
                  ${isOwner ? '<span class="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">Ulasan Anda</span>' : ''}
                </div>
                <p class="mt-0.5 text-[11px] text-zinc-400">${escapeHtml(timestampText)}</p>
              </div>
            </div>
            ${ownerControlsHtml}
          </div>
          ${bodyHtml}
        </article>
      `;
    })
    .join('');

  // Bind Edit buttons
  listEl.querySelectorAll('.review-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingReviewId = Number(btn.getAttribute('data-edit-review-id'));
      renderReviewsList();
    });
  });

  // Bind Delete buttons
  listEl.querySelectorAll('.review-delete-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const reviewId = Number(btn.getAttribute('data-delete-review-id'));
      const ok = await confirmDialog({
        title: 'Hapus Ulasan?',
        message: 'Apakah Anda yakin ingin menghapus ulasan Anda pada media ini?',
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true,
      });
      if (!ok) return;

      setButtonLoading(btn, true, '...');
      try {
        await apiFetch(`/reviews/${reviewId}`, { method: 'DELETE' });
        reviewsList = reviewsList.filter((r) => r.id !== reviewId);
        if (editingReviewId === reviewId) editingReviewId = null;
        showToast('Ulasan Anda berhasil dihapus.', 'info');
        renderReviewsList();
      } catch (error) {
        setButtonLoading(btn, false, '...', 'Hapus');
        showToast(error.message || 'Gagal menghapus ulasan.', 'error');
      }
    });
  });

  // Bind inline Edit form
  const editForm = listEl.querySelector('.review-edit-form');
  if (editForm) {
    const textarea = editForm.querySelector('textarea[name="content"]');
    const counter = editForm.querySelector('.review-edit-counter');
    const errorEl = editForm.querySelector('.review-edit-error');
    const saveBtn = editForm.querySelector('.review-save-edit-btn');
    const cancelBtn = editForm.querySelector('.review-cancel-edit-btn');

    updateCharCounter(textarea, counter);
    textarea?.addEventListener('input', () => {
      updateCharCounter(textarea, counter);
      if (errorEl) errorEl.classList.add('hidden');
    });

    cancelBtn?.addEventListener('click', () => {
      editingReviewId = null;
      renderReviewsList();
    });

    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const reviewId = Number(editForm.getAttribute('data-review-id'));
      const content = textarea ? textarea.value : '';

      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }

      setButtonLoading(saveBtn, true, 'Menyimpan...');
      try {
        const res = await apiFetch(`/reviews/${reviewId}`, {
          method: 'PATCH',
          body: { content },
        });
        const updated = res?.data;
        if (updated) {
          reviewsList = reviewsList.map((r) => (r.id === reviewId ? updated : r));
        }
        editingReviewId = null;
        showToast('Ulasan berhasil diperbarui!', 'success');
        renderReviewsList();
      } catch (error) {
        const msg =
          error.errors?.content?.[0] ||
          error.message ||
          'Gagal memperbarui ulasan.';
        if (errorEl) {
          errorEl.textContent = msg;
          errorEl.classList.remove('hidden');
        }
        showToast(msg, 'error');
        setButtonLoading(saveBtn, false, 'Menyimpan...', 'Simpan Perubahan');
      }
    });
  }
}

async function fetchReviews(mediaId) {
  const loadingEl = document.querySelector('#review-loading');
  const errorEl = document.querySelector('#review-error');
  const emptyEl = document.querySelector('#review-empty');
  const listEl = document.querySelector('#review-list');

  errorEl?.classList.add('hidden');
  emptyEl?.classList.add('hidden');
  loadingEl?.classList.remove('hidden');
  if (listEl) listEl.innerHTML = '';

  try {
    const res = await apiFetch(`/media/${mediaId}/reviews`, { skipAuthRedirect: true });
    reviewsList = Array.isArray(res?.data) ? res.data : [];
    loadingEl?.classList.add('hidden');
    renderReviewsList();
  } catch (error) {
    loadingEl?.classList.add('hidden');
    if (errorEl) {
      errorEl.textContent = error.message || 'Gagal memuat daftar ulasan.';
      errorEl.classList.remove('hidden');
    }
  }
}

function setupReviewSection(mediaId) {
  const guestLoginBtn = document.querySelector('#review-guest-login-btn');
  const createForm = document.querySelector('#review-create-form');
  const contentInput = document.querySelector('#review-content');
  const charCountEl = document.querySelector('#review-char-count');
  const errorEl = document.querySelector('#error-review-content');
  const submitBtn = document.querySelector('#review-submit-btn');

  guestLoginBtn?.addEventListener('click', () => {
    sessionStorage.setItem('flipplayReturnTo', `detail.html?id=${mediaId}#reviews-section`);
    setFlashMessage('warning', 'Silakan login terlebih dahulu untuk menulis ulasan.');
    window.location.href = 'login.html';
  });

  contentInput?.addEventListener('input', () => {
    updateCharCounter(contentInput, charCountEl);
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
    contentInput.classList.remove('border-rose-500');
  });

  createForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
    contentInput?.classList.remove('border-rose-500');

    const rawContent = contentInput ? contentInput.value : '';
    setButtonLoading(submitBtn, true, 'Mengirim...');

    try {
      const res = await apiFetch(`/media/${mediaId}/reviews`, {
        method: 'POST',
        body: { content: rawContent },
      });
      const created = res?.data;
      if (created) {
        reviewsList.unshift(created);
      }
      if (contentInput) contentInput.value = '';
      updateCharCounter(contentInput, charCountEl);
      showToast('Ulasan Anda berhasil ditambahkan!', 'success');
      renderReviewsList();
    } catch (error) {
      const msg =
        error.errors?.content?.[0] ||
        error.message ||
        'Gagal menambahkan ulasan.';
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.classList.remove('hidden');
      }
      contentInput?.classList.add('border-rose-500');
      if (error.status === 409) {
        await fetchReviews(mediaId);
      }
      showToast(msg, 'error');
    } finally {
      setButtonLoading(submitBtn, false, 'Mengirim...', 'Kirim Ulasan');
    }
  });

  fetchReviews(mediaId);
}

// -------------------------------------------------------------------------
// Page Bootstrap
// -------------------------------------------------------------------------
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

  // Pastikan userId di localStorage sinkron agar tombol Edit/Hapus review milik sendiri akurat
  if (isAuthenticated() && !getUserId()) {
    await syncCurrentUser();
  }

  try {
    const res = await apiFetch(`/media/${mediaId}`, { skipAuthRedirect: true });
    const item = res?.data || res;

    loadingEl?.classList.add('hidden');
    contentEl?.classList.remove('hidden');
    renderMediaDetail(item);
    setupReviewSection(item.id);
    await setupCollectionControls(item.id, item.tipe);
  } catch (error) {
    loadingEl?.classList.add('hidden');
    if (errorMsgEl) errorMsgEl.textContent = error.message || 'Media tidak ditemukan di server.';
    errorEl?.classList.remove('hidden');
  }
});
