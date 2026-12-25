// =========================================================================
// FlipPlay Personal Media Collection Module (Protected User & Creator Page)
// =========================================================================
import {
  apiFetch,
  requireAuth,
  initAppShell,
  escapeHtml,
  getMediaTypeStyle,
  renderCoverVisual,
  renderSkeletonCards,
  setButtonLoading,
  showToast,
  confirmDialog,
} from '../api.js';

let collectionItems = [];
let activeFilter = 'all';
let searchTerm = '';

function classifyStatus(statusStr = '') {
  const s = statusStr.toLowerCase();
  if (s.includes('selesai')) return 'completed';
  if (s.includes('plan')) return 'planned';
  return 'active';
}

function updateStats() {
  const total = collectionItems.length;
  const active = collectionItems.filter((i) => classifyStatus(i.koleksi_info?.status_koleksi) === 'active').length;
  const completed = collectionItems.filter((i) => classifyStatus(i.koleksi_info?.status_koleksi) === 'completed').length;
  const planned = collectionItems.filter((i) => classifyStatus(i.koleksi_info?.status_koleksi) === 'planned').length;

  document.querySelector('#stat-col-total').textContent = String(total);
  document.querySelector('#stat-col-active').textContent = String(active);
  document.querySelector('#stat-col-completed').textContent = String(completed);
  document.querySelector('#stat-col-planned').textContent = String(planned);
}

function renderCollectionList() {
  const gridEl = document.querySelector('#col-grid');
  const emptyEl = document.querySelector('#col-empty');
  if (!gridEl) return;

  const q = searchTerm.toLowerCase();
  const filtered = collectionItems.filter((item) => {
    const matchesSearch = !q || (item.judul || '').toLowerCase().includes(q);
    const group = classifyStatus(item.koleksi_info?.status_koleksi);
    const matchesTab = activeFilter === 'all' || group === activeFilter;
    return matchesSearch && matchesTab;
  });

  if (filtered.length === 0) {
    gridEl.innerHTML = '';
    gridEl.classList.add('hidden');
    emptyEl?.classList.remove('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');
  gridEl.classList.remove('hidden');

  const statusOptions = [
    'Sedang Ditonton',
    'Sedang Dibaca',
    'Plan to Watch',
    'Selesai Ditonton',
    'Selesai Dibaca',
  ];

  gridEl.innerHTML = filtered
    .map((item) => {
      const style = getMediaTypeStyle(item.tipe);
      const currentStatus = item.koleksi_info?.status_koleksi || 'Sedang Ditonton';
      const currentNote = item.koleksi_info?.catatan || '';

      const optionsHtml = statusOptions
        .map(
          (opt) =>
            `<option value="${escapeHtml(opt)}" ${opt === currentStatus ? 'selected' : ''}>${escapeHtml(opt)}</option>`
        )
        .join('');

      return `
        <article class="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-lg">
          <div class="flex gap-4 p-4 border-b border-white/10">
            <a href="detail.html?id=${item.id}" class="w-24 shrink-0 overflow-hidden rounded-xl border border-white/10">
              ${renderCoverVisual(item, 'aspect-[3/4]')}
            </a>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <span class="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${style.badge}">
                  ${escapeHtml(item.tipe)}
                </span>
                <span class="text-xs font-bold text-amber-300">★ ${Number(item.rating ?? 0).toFixed(1)}</span>
              </div>
              <a href="detail.html?id=${item.id}" class="mt-2 block">
                <h2 class="text-base font-bold text-white hover:text-purple-300 truncate">${escapeHtml(item.judul)}</h2>
              </a>
              <p class="mt-0.5 text-xs text-zinc-400">${escapeHtml(item.tahun || '-')} &bull; ${escapeHtml(item.genre || '-')}</p>
              <p class="mt-2 text-[11px] text-zinc-500">
                Ditambahkan: ${escapeHtml(item.koleksi_info?.ditambahkan_pada || '-')}
              </p>
            </div>
          </div>

          <form data-media-id="${item.id}" class="col-item-form flex-1 flex flex-col justify-between p-4 space-y-3 bg-black/20">
            <div class="space-y-2.5">
              <div>
                <label class="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Status Koleksi</label>
                <select name="status" class="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-primary">
                  ${optionsHtml}
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Catatan Pribadi</label>
                <input
                  type="text"
                  name="catatan"
                  value="${escapeHtml(currentNote)}"
                  placeholder="Tulis catatan episode / chapter..."
                  class="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-primary"
                >
              </div>
            </div>

            <div class="flex items-center justify-between gap-2 pt-2">
              <button type="submit" class="save-col-btn flex-1 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white transition hover:bg-primary-dark cursor-pointer">
                Simpan Perubahan
              </button>
              <button type="button" data-remove-id="${item.id}" data-remove-title="${escapeHtml(item.judul)}" class="remove-col-btn rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white cursor-pointer">
                Hapus
              </button>
            </div>
          </form>
        </article>
      `;
    })
    .join('');

  // Bind update & delete events
  gridEl.querySelectorAll('.col-item-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mediaId = Number(form.getAttribute('data-media-id'));
      const status = form.status.value;
      const catatan = form.catatan.value.trim();
      const saveBtn = form.querySelector('.save-col-btn');

      setButtonLoading(saveBtn, true, 'Menyimpan...');
      try {
        await apiFetch(`/me/collection/${mediaId}`, {
          method: 'PATCH',
          body: { status, catatan },
        });
        const target = collectionItems.find((i) => i.id === mediaId);
        if (target) {
          target.koleksi_info = {
            ...(target.koleksi_info || {}),
            status_koleksi: status,
            catatan,
          };
        }
        updateStats();
        showToast('Koleksi berhasil diperbarui.', 'success');
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan perubahan koleksi.', 'error');
      } finally {
        setButtonLoading(saveBtn, false, 'Menyimpan...', 'Simpan Perubahan');
      }
    });
  });

  gridEl.querySelectorAll('.remove-col-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const mediaId = Number(btn.getAttribute('data-remove-id'));
      const title = btn.getAttribute('data-remove-title') || 'media ini';
      const ok = await confirmDialog({
        title: 'Hapus dari Koleksi?',
        message: `Apakah Anda yakin ingin menghapus "${title}" dari koleksi pribadi Anda?`,
        confirmText: 'Ya, Hapus',
        cancelText: 'Batal',
        danger: true,
      });
      if (!ok) return;

      setButtonLoading(btn, true, '...');
      try {
        await apiFetch(`/me/collection/${mediaId}`, { method: 'DELETE' });
        collectionItems = collectionItems.filter((i) => i.id !== mediaId);
        updateStats();
        renderCollectionList();
        showToast(`"${title}" dihapus dari koleksi.`, 'info');
      } catch (err) {
        setButtonLoading(btn, false, '...', 'Hapus');
        showToast(err.message || 'Gagal menghapus media dari koleksi.', 'error');
      }
    });
  });
}

async function fetchMyCollection() {
  const loadingEl = document.querySelector('#col-loading');
  const errorEl = document.querySelector('#col-error');
  const errorMsgEl = document.querySelector('#col-error-msg');
  const gridEl = document.querySelector('#col-grid');
  const emptyEl = document.querySelector('#col-empty');

  errorEl?.classList.add('hidden');
  emptyEl?.classList.add('hidden');
  gridEl?.classList.add('hidden');
  if (loadingEl) {
    loadingEl.innerHTML = renderSkeletonCards(3);
    loadingEl.classList.remove('hidden');
  }

  try {
    const res = await apiFetch('/me/collection');
    collectionItems = res?.data || [];
    loadingEl?.classList.add('hidden');
    updateStats();
    renderCollectionList();
  } catch (err) {
    loadingEl?.classList.add('hidden');
    if (errorMsgEl) errorMsgEl.textContent = err.message || 'Tidak dapat memuat koleksi.';
    errorEl?.classList.remove('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  initAppShell({ activePage: 'collection' });
  fetchMyCollection();

  document.querySelector('#col-search-input')?.addEventListener('input', (e) => {
    searchTerm = e.target.value.trim();
    renderCollectionList();
  });

  document.querySelectorAll('.col-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.getAttribute('data-col-filter') || 'all';
      document.querySelectorAll('.col-tab-btn').forEach((b) => {
        const current = b.getAttribute('data-col-filter') === activeFilter;
        b.className = current
          ? 'col-tab-btn rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-white cursor-pointer'
          : 'col-tab-btn rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer';
      });
      renderCollectionList();
    });
  });

  document.querySelector('#col-retry-btn')?.addEventListener('click', fetchMyCollection);
});
