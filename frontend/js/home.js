// =========================================================================
// FlipPlay Landing Page, Curated Categories & Main Catalog Module
// =========================================================================
import {
  apiFetch,
  initAppShell,
  isAuthenticated,
  isCreator,
  getUserName,
  getUserRole,
  syncCurrentUser,
  setFlashMessage,
  escapeHtml,
  getMediaTypeStyle,
  formatMediaDuration,
  renderCoverVisual,
  renderSkeletonCards,
  showToast,
} from '../api.js';

let allCuratedMedia = [];
let collectedMediaIds = new Set();
let activeShelf = 'recommended';
let currentPage = 1;
let searchTimer = null;

// -------------------------------------------------------------------------
// 1. Render Media Card (Shared by Curated Shelf & Full Catalog)
// -------------------------------------------------------------------------
function buildMediaCardHtml(item) {
  const style = getMediaTypeStyle(item.tipe);
  const duration = formatMediaDuration(item);
  const inCollection = collectedMediaIds.has(item.id);
  const creatorName = item.creator?.name ? `Creator: ${item.creator.name}` : null;

  const collectBtnHtml = inCollection
    ? `<a href="collection.html" class="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25">
        <span>✓</span>
        <span>Di Koleksi</span>
      </a>`
    : `<button type="button" data-collect-id="${item.id}" data-collect-tipe="${escapeHtml(item.tipe)}" class="quick-collect-btn inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:border-purple-500/50 hover:bg-purple-500/20 hover:text-white cursor-pointer">
        <span>+</span>
        <span>Koleksi</span>
      </button>`;

  return `
    <article class="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface transition duration-300 hover:-translate-y-1 hover:border-purple-500/50 hover:shadow-2xl hover:shadow-purple-950/30">
      <a href="detail.html?id=${item.id}" class="relative block overflow-hidden">
        ${renderCoverVisual(item)}
        <div class="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span class="rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase backdrop-blur-md ${style.badge}">
            ${escapeHtml(item.tipe)}
          </span>
          <span class="rounded-full border border-amber-500/40 bg-black/75 px-2.5 py-1 text-xs font-bold text-amber-300 backdrop-blur-md">
            ★ ${Number(item.rating ?? 0).toFixed(1)}
          </span>
        </div>
      </a>

      <div class="flex flex-1 flex-col p-5">
        <div class="flex items-center justify-between gap-2 text-[11px] font-medium text-zinc-400">
          <span>${escapeHtml(item.tahun || '-')} &bull; ${escapeHtml(duration)}</span>
          <span class="text-emerald-400 font-semibold">${escapeHtml(item.status || 'Rilis')}</span>
        </div>

        <a href="detail.html?id=${item.id}" class="mt-2 block">
          <h3 class="text-base font-bold text-white transition group-hover:text-purple-300 line-clamp-1" title="${escapeHtml(item.judul)}">
            ${escapeHtml(item.judul)}
          </h3>
        </a>

        <p class="mt-1 text-xs font-medium text-purple-300/80 line-clamp-1">
          ${escapeHtml(item.genre || 'General Entertainment')}
        </p>

        <p class="mt-2.5 text-xs leading-relaxed text-zinc-400 line-clamp-2 flex-1">
          ${escapeHtml(item.deskripsi || 'Klik Lihat Detail untuk membaca informasi lengkap media ini.')}
        </p>

        ${creatorName ? `<p class="mt-2 text-[11px] text-zinc-500 truncate">${escapeHtml(creatorName)}</p>` : ''}

        <div class="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
          <a href="detail.html?id=${item.id}" class="text-xs font-bold text-purple-400 transition hover:text-purple-300">
            Lihat Detail →
          </a>
          ${collectBtnHtml}
        </div>
      </div>
    </article>
  `;
}

// -------------------------------------------------------------------------
// 2. Quick Add to Personal Collection Handler
// -------------------------------------------------------------------------
function bindQuickCollectButtons(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll('.quick-collect-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const mediaId = Number(btn.getAttribute('data-collect-id'));
      const tipe = btn.getAttribute('data-collect-tipe') || 'Anime';

      if (!isAuthenticated()) {
        sessionStorage.setItem('flipplayReturnTo', `detail.html?id=${mediaId}`);
        setFlashMessage('warning', 'Silakan login terlebih dahulu untuk menyimpan media ke koleksi pribadi Anda.');
        window.location.href = 'login.html';
        return;
      }

      const defaultStatus = tipe === 'Manga' || tipe === 'Light Novel' ? 'Sedang Dibaca' : 'Sedang Ditonton';
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      try {
        await apiFetch('/me/collection', {
          method: 'POST',
          body: {
            media_id: mediaId,
            status: defaultStatus,
          },
        });
        collectedMediaIds.add(mediaId);
        const countEl = document.querySelector('#my-collection-count');
        if (countEl) countEl.textContent = String(collectedMediaIds.size);
        showToast(`Berhasil ditambahkan ke Koleksi Saya (${defaultStatus}).`, 'success');
        renderCuratedShelf(activeShelf);
        loadCatalog(currentPage);
      } catch (error) {
        if (error.status === 409) {
          collectedMediaIds.add(mediaId);
          showToast('Media ini sudah ada di dalam koleksi pribadi Anda.', 'info');
          renderCuratedShelf(activeShelf);
          loadCatalog(currentPage);
        } else {
          btn.disabled = false;
          btn.textContent = '+ Koleksi';
          showToast(error.message || 'Gagal menambahkan ke koleksi.', 'error');
        }
      }
    });
  });
}

// -------------------------------------------------------------------------
// 3. Curated Shelves (Recommended, Trending Anime, Drama, Manga, Light Novel)
// -------------------------------------------------------------------------
const shelfMeta = {
  recommended: {
    title: 'Recommended For You',
    subtitle: 'Pilihan media dengan rating tertinggi langsung dari database FlipPlay.',
  },
  Anime: {
    title: 'Trending Anime',
    subtitle: 'Koleksi serial Anime populer di katalog FlipPlay.',
  },
  Drama: {
    title: 'Popular Drama',
    subtitle: 'Serial Drama pilihan dengan cerita emosional dan memikat.',
  },
  Manga: {
    title: 'Manga Collection',
    subtitle: 'Bacaan komik dan Manga terbaik di FlipPlay.',
  },
  'Light Novel': {
    title: 'Light Novel',
    subtitle: 'Koleksi Light Novel pilihan dengan narasi mendalam.',
  },
};

function renderCuratedShelf(shelfKey) {
  activeShelf = shelfKey;
  const gridEl = document.querySelector('#shelf-grid');
  const headingEl = document.querySelector('#shelf-heading');
  const subtitleEl = document.querySelector('#shelf-subtitle');
  if (!gridEl) return;

  const meta = shelfMeta[shelfKey] || shelfMeta.recommended;
  if (headingEl) headingEl.textContent = meta.title;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;

  document.querySelectorAll('.shelf-tab-btn').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-shelf') === shelfKey;
    btn.className = isCurrent
      ? 'shelf-tab-btn rounded-full border border-primary bg-primary px-4 py-1.5 text-xs font-bold text-white transition cursor-pointer'
      : 'shelf-tab-btn rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 cursor-pointer';
  });

  let items = [];
  if (shelfKey === 'recommended') {
    items = [...allCuratedMedia]
      .sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0))
      .slice(0, 4);
  } else {
    items = allCuratedMedia.filter((m) => m.tipe === shelfKey).slice(0, 4);
  }

  if (items.length === 0) {
    gridEl.innerHTML = `
      <div class="sm:col-span-2 lg:col-span-4 rounded-2xl border border-white/10 bg-black/30 p-8 text-center">
        <p class="text-sm font-bold text-white">Belum ada konten pada rak ${escapeHtml(meta.title)}</p>
        <p class="mt-1 text-xs text-zinc-400">
          ${isCreator() ? 'Tambahkan konten baru melalui Creator Studio.' : 'Jelajahi kategori lainnya di katalog FlipPlay.'}
        </p>
      </div>
    `;
    return;
  }

  gridEl.innerHTML = items.map(buildMediaCardHtml).join('');
  bindQuickCollectButtons(gridEl);
}

async function fetchCuratedPool() {
  const shelfGrid = document.querySelector('#shelf-grid');
  if (shelfGrid) shelfGrid.innerHTML = renderSkeletonCards(4);

  try {
    const res = await apiFetch('/media?per_page=50', { skipAuthRedirect: true });
    allCuratedMedia = res?.data || [];
    renderCuratedShelf(activeShelf);
  } catch (err) {
    if (shelfGrid) {
      shelfGrid.innerHTML = `
        <div class="sm:col-span-2 lg:col-span-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm text-rose-200">
          Gagal memuat rak rekomendasi: ${escapeHtml(err.message)}
        </div>
      `;
    }
  }
}

// -------------------------------------------------------------------------
// 4. Main Paginated & Filterable Catalog
// -------------------------------------------------------------------------
async function loadCatalog(page = 1) {
  currentPage = page;
  const gridEl = document.querySelector('#catalog-grid');
  const errorBox = document.querySelector('#catalog-error');
  const errorMsg = document.querySelector('#catalog-error-msg');
  const emptyBox = document.querySelector('#catalog-empty');
  const paginationEl = document.querySelector('#catalog-pagination');
  const metaInfoEl = document.querySelector('#catalog-meta-info');

  const search = document.querySelector('#catalog-search')?.value.trim() || '';
  const tipe = document.querySelector('#catalog-tipe')?.value || '';
  const genre = document.querySelector('#catalog-genre')?.value || '';

  errorBox?.classList.add('hidden');
  emptyBox?.classList.add('hidden');
  if (paginationEl) paginationEl.innerHTML = '';
  if (gridEl) gridEl.innerHTML = renderSkeletonCards(8);

  const params = new URLSearchParams({ page: String(page), per_page: '8' });
  if (search) params.set('search', search);
  if (tipe) params.set('tipe', tipe);
  if (genre) params.set('genre', genre);

  try {
    const result = await apiFetch(`/media?${params.toString()}`, { skipAuthRedirect: true });
    const items = result?.data || [];
    const meta = result?.meta;

    if (metaInfoEl && meta) {
      metaInfoEl.textContent = `Menampilkan ${items.length} dari ${meta.total} judul media`;
    }

    if (items.length === 0) {
      if (gridEl) gridEl.innerHTML = '';
      emptyBox?.classList.remove('hidden');
      return;
    }

    if (gridEl) {
      gridEl.innerHTML = items.map(buildMediaCardHtml).join('');
      bindQuickCollectButtons(gridEl);
    }

    renderPagination(meta);
  } catch (error) {
    if (gridEl) gridEl.innerHTML = '';
    if (errorMsg) errorMsg.textContent = error.message || 'Server tidak merespons.';
    errorBox?.classList.remove('hidden');
  }
}

function renderPagination(meta) {
  const paginationEl = document.querySelector('#catalog-pagination');
  if (!paginationEl || !meta || meta.last_page <= 1) return;

  const createBtn = (label, targetPage, active = false, disabled = false) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = disabled;
    btn.textContent = label;
    btn.className = active
      ? 'rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white'
      : disabled
        ? 'rounded-xl border border-white/5 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-600 cursor-not-allowed'
        : 'rounded-xl border border-white/15 bg-surface px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 cursor-pointer';
    if (!disabled && !active) {
      btn.addEventListener('click', () => {
        loadCatalog(targetPage);
        document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    return btn;
  };

  paginationEl.appendChild(createBtn('← Sebelumnya', meta.current_page - 1, false, meta.current_page <= 1));

  for (let p = 1; p <= meta.last_page; p += 1) {
    paginationEl.appendChild(createBtn(String(p), p, p === meta.current_page));
  }

  paginationEl.appendChild(createBtn('Berikutnya →', meta.current_page + 1, false, meta.current_page >= meta.last_page));
}

// -------------------------------------------------------------------------
// 5. Authenticated User Context & Collection Sync
// -------------------------------------------------------------------------
async function initAuthenticatedState() {
  const getStartedBtn = document.querySelector('#hero-get-started-btn');
  const dashboardBar = document.querySelector('#user-dashboard-bar');
  const welcomeText = document.querySelector('#welcome-user-text');
  const creatorBtn = document.querySelector('#hero-creator-btn');
  const countEl = document.querySelector('#my-collection-count');

  if (!isAuthenticated()) return;

  if (getStartedBtn) {
    getStartedBtn.href = 'collection.html';
    getStartedBtn.textContent = 'My Collection';
  }

  dashboardBar?.classList.remove('hidden');
  if (welcomeText) {
    welcomeText.textContent = `Halo, ${getUserName() || 'Pengguna'} (${(getUserRole() || 'user').toUpperCase()})`;
  }
  if (isCreator()) {
    creatorBtn?.classList.remove('hidden');
  }

  try {
    const [user, collectionRes] = await Promise.all([
      syncCurrentUser(),
      apiFetch('/me/collection', { skipAuthRedirect: true }),
    ]);

    if (user && welcomeText) {
      welcomeText.textContent = `Halo, ${user.name} (${(user.role || 'user').toUpperCase()})`;
    }
    const items = collectionRes?.data || [];
    collectedMediaIds = new Set(items.map((m) => m.id));
    if (countEl) countEl.textContent = String(collectedMediaIds.size);
  } catch (_) {
    // Biarkan halaman utama tetap berjalan meskipun koleksi gagal disinkronkan
  }
}

// -------------------------------------------------------------------------
// 6. Contact Form Validation & Honest Feedback (Modul 1.D)
// -------------------------------------------------------------------------
function initContactForm() {
  const form = document.querySelector('#contact-form');
  if (!form) return;

  const feedbackEl = document.querySelector('#contact-feedback');
  const fields = {
    name: {
      input: document.querySelector('#contact-name'),
      error: document.querySelector('#error-contact-name'),
      validate: (v) => (v.length >= 3 ? '' : 'Nama wajib diisi minimal 3 karakter.'),
    },
    email: {
      input: document.querySelector('#contact-email'),
      error: document.querySelector('#error-contact-email'),
      validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Masukkan format email yang valid (contoh: nama@domain.com).'),
    },
    subject: {
      input: document.querySelector('#contact-subject'),
      error: document.querySelector('#error-contact-subject'),
      validate: (v) => (v.length >= 4 ? '' : 'Subjek pesan wajib diisi minimal 4 karakter.'),
    },
    message: {
      input: document.querySelector('#contact-message'),
      error: document.querySelector('#error-contact-message'),
      validate: (v) => (v.length >= 10 ? '' : 'Isi pesan wajib diisi minimal 10 karakter.'),
    },
  };

  const setFieldState = (key, msg) => {
    const f = fields[key];
    if (!f?.input || !f?.error) return;
    if (msg) {
      f.input.classList.add('border-rose-500');
      f.error.textContent = msg;
      f.error.classList.remove('hidden');
    } else {
      f.input.classList.remove('border-rose-500');
      f.error.textContent = '';
      f.error.classList.add('hidden');
    }
  };

  Object.keys(fields).forEach((key) => {
    fields[key].input?.addEventListener('input', () => {
      const val = fields[key].input.value.trim();
      if (!fields[key].validate(val)) setFieldState(key, '');
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let hasError = false;

    const values = {};
    Object.keys(fields).forEach((key) => {
      const val = fields[key].input?.value.trim() || '';
      values[key] = val;
      const err = fields[key].validate(val);
      setFieldState(key, err);
      if (err) hasError = true;
    });

    if (hasError) {
      if (feedbackEl) {
        feedbackEl.className = 'mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-4 text-xs sm:text-sm font-medium text-rose-200';
        feedbackEl.textContent = 'Mohon lengkapi seluruh kolom formulir kontak sesuai ketentuan.';
        feedbackEl.classList.remove('hidden');
      }
      return;
    }

    const mailtoHref = `mailto:support@flipplay.id?subject=${encodeURIComponent(`[FlipPlay] ${values.subject}`)}&body=${encodeURIComponent(
      `Nama: ${values.name}\nEmail: ${values.email}\n\n${values.message}`
    )}`;

    if (feedbackEl) {
      feedbackEl.className = 'mb-5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs sm:text-sm text-emerald-100';
      feedbackEl.innerHTML = `
        <p class="font-bold text-emerald-300">✓ Formulir Valid &amp; Draf Pesan Siap</p>
        <p class="mt-1 text-zinc-300 leading-relaxed">
          Data dari <strong>${escapeHtml(values.name)}</strong> (subjek: <em>${escapeHtml(values.subject)}</em>) telah tervalidasi di sisi klien. Karena formulir ini tidak terhubung ke layanan SMTP server otomatis, klik tombol di bawah apabila ingin meneruskannya melalui aplikasi email Anda:
        </p>
        <a href="${mailtoHref}" class="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-500">
          <span>Buka Aplikasi Email (support@flipplay.id)</span>
          <span>↗</span>
        </a>
      `;
      feedbackEl.classList.remove('hidden');
    }
    showToast('Input formulir kontak valid dan draf email siap dibuka.', 'success');
    form.reset();
  });
}

// -------------------------------------------------------------------------
// 7. Page Bootstrap
// -------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  initAppShell({ activePage: 'home' });

  // Deep-link URL query parameters (?tipe=Anime / ?search=...)
  const urlParams = new URLSearchParams(window.location.search);
  const initialTipe = urlParams.get('tipe');
  const initialSearch = urlParams.get('search');
  if (initialTipe && document.querySelector('#catalog-tipe')) {
    document.querySelector('#catalog-tipe').value = initialTipe;
  }
  if (initialSearch && document.querySelector('#catalog-search')) {
    document.querySelector('#catalog-search').value = initialSearch;
  }

  await initAuthenticatedState();
  await Promise.all([fetchCuratedPool(), loadCatalog(1)]);

  // Shelf switcher tabs
  document.querySelectorAll('.shelf-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderCuratedShelf(btn.getAttribute('data-shelf') || 'recommended');
    });
  });

  // Visual category pillar cards jump straight to filtered catalog
  document.querySelectorAll('.jump-category-card').forEach((card) => {
    card.addEventListener('click', () => {
      const tipe = card.getAttribute('data-jump-tipe') || '';
      const selectEl = document.querySelector('#catalog-tipe');
      if (selectEl) selectEl.value = tipe;
      loadCatalog(1);
      document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Catalog filter events (submit, real-time input, dropdown change, reset, retry)
  document.querySelector('#catalog-filter-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    loadCatalog(1);
  });

  document.querySelector('#catalog-search')?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadCatalog(1), 350);
  });

  document.querySelector('#catalog-tipe')?.addEventListener('change', () => loadCatalog(1));
  document.querySelector('#catalog-genre')?.addEventListener('change', () => loadCatalog(1));

  document.querySelector('#catalog-reset-btn')?.addEventListener('click', () => {
    const s = document.querySelector('#catalog-search');
    const t = document.querySelector('#catalog-tipe');
    const g = document.querySelector('#catalog-genre');
    if (s) s.value = '';
    if (t) t.value = '';
    if (g) g.value = '';
    loadCatalog(1);
  });

  document.querySelector('#catalog-retry-btn')?.addEventListener('click', () => loadCatalog(currentPage));

  initContactForm();
});
