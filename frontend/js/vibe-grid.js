// =========================================================================
// FlipPlay Discover • The Vibe Grid Module (Modul 2: Jikan API + DOM + ES6)
// =========================================================================
import {
  JIKAN_API_URL,
  initAppShell,
  escapeHtml,
  renderSkeletonCards,
} from '../api.js';

let animeDataset = [];
let activeAura = 'all';
let searchKeyword = '';

const AURA_RULES = {
  all: {
    label: 'All',
    hint: 'Menampilkan seluruh dataset anime dari Jikan API.',
    matches: () => true,
  },
  'high-energy': {
    label: 'High Energy',
    hint: 'Klasifikasi data: Anime dengan genre Action, Adventure, atau Sports pada Jikan API.',
    matches: (item) => item.genres.some((g) => ['Action', 'Adventure', 'Sports'].includes(g)),
  },
  melancholy: {
    label: 'Melancholy',
    hint: 'Klasifikasi data: Anime dengan genre Drama, Romance, Slice of Life, atau Supernatural pada Jikan API.',
    matches: (item) => item.genres.some((g) => ['Drama', 'Romance', 'Slice of Life', 'Supernatural'].includes(g)),
  },
  'binge-mode': {
    label: 'Binge Mode',
    hint: 'Klasifikasi data: Anime dengan episode >= 24, skor >= 8.8, atau genre Mystery / Suspense pada Jikan API.',
    matches: (item) =>
      (item.episodes && item.episodes >= 24) ||
      item.score >= 8.8 ||
      item.genres.some((g) => ['Mystery', 'Suspense'].includes(g)),
  },
};

function getPrimaryAuraBadge(item) {
  if (AURA_RULES['high-energy'].matches(item)) {
    return { text: '⚡ High Energy', cls: 'border-amber-500/40 bg-amber-500/20 text-amber-200' };
  }
  if (AURA_RULES.melancholy.matches(item)) {
    return { text: '🌧️ Melancholy', cls: 'border-sky-500/40 bg-sky-500/20 text-sky-200' };
  }
  if (AURA_RULES['binge-mode'].matches(item)) {
    return { text: '🍿 Binge Mode', cls: 'border-purple-500/40 bg-purple-500/20 text-purple-200' };
  }
  return { text: '✦ Featured', cls: 'border-pink-500/40 bg-pink-500/20 text-pink-200' };
}

function normalizeJikanAnime(raw) {
  const genres = [
    ...(raw.genres || []).map((g) => g.name),
    ...(raw.themes || []).map((t) => t.name),
  ];

  return {
    mal_id: raw.mal_id,
    title: raw.title || 'Untitled Anime',
    title_english: raw.title_english || '',
    image: raw.images?.webp?.large_image_url || raw.images?.jpg?.large_image_url || raw.images?.jpg?.image_url || '',
    score: typeof raw.score === 'number' ? raw.score : 0,
    episodes: raw.episodes || null,
    type: raw.type || 'TV',
    status: raw.status || '-',
    year: raw.year || raw.aired?.prop?.from?.year || '-',
    genres: Array.from(new Set(genres)),
    synopsis: raw.synopsis || 'Sinopsis tidak tersedia pada data Jikan.',
    url: raw.url || 'https://myanimelist.net',
  };
}

async function fetchJikanDataset() {
  const loadingEl = document.querySelector('#vibe-loading');
  const errorEl = document.querySelector('#vibe-error');
  const errorMsgEl = document.querySelector('#vibe-error-msg');
  const emptyEl = document.querySelector('#vibe-empty');
  const gridEl = document.querySelector('#vibe-grid');
  const badgeEl = document.querySelector('#jikan-status-badge');

  errorEl?.classList.add('hidden');
  emptyEl?.classList.add('hidden');
  gridEl?.classList.add('hidden');
  if (loadingEl) {
    loadingEl.innerHTML = renderSkeletonCards(8);
    loadingEl.classList.remove('hidden');
  }

  try {
    const response = await fetch(`${JIKAN_API_URL}?order_by=score&sort=desc&limit=24`);
    if (!response.ok) {
      throw new Error(`Jikan API merespons dengan status HTTP ${response.status}.`);
    }

    const json = await response.json();
    const list = Array.isArray(json?.data) ? json.data : [];

    // Deduplicate by mal_id using Map & Array.map
    const uniqueMap = new Map();
    list.map(normalizeJikanAnime).forEach((item) => {
      if (!uniqueMap.has(item.mal_id)) {
        uniqueMap.set(item.mal_id, item);
      }
    });

    animeDataset = Array.from(uniqueMap.values());

    if (badgeEl) {
      badgeEl.className = 'inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300';
      badgeEl.innerHTML = `<span class="h-2 w-2 rounded-full bg-emerald-400"></span> Jikan API Connected (${animeDataset.length} Anime Loaded)`;
    }

    loadingEl?.classList.add('hidden');
    filterAndRenderVibeGrid();
  } catch (error) {
    loadingEl?.classList.add('hidden');
    if (badgeEl) {
      badgeEl.className = 'inline-flex items-center gap-2 rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1 text-xs font-semibold text-rose-300';
      badgeEl.innerHTML = '<span class="h-2 w-2 rounded-full bg-rose-400"></span> Jikan API Offline / Rate Limited';
    }
    if (errorMsgEl) {
      errorMsgEl.textContent = error.message || 'Tidak dapat menghubungi server api.jikan.moe.';
    }
    errorEl?.classList.remove('hidden');
  }
}

function filterAndRenderVibeGrid() {
  const gridEl = document.querySelector('#vibe-grid');
  const emptyEl = document.querySelector('#vibe-empty');
  const countEl = document.querySelector('#vibe-count');
  const avgEl = document.querySelector('#vibe-avg-score');
  if (!gridEl) return;

  const q = searchKeyword.toLowerCase();
  const rule = AURA_RULES[activeAura] || AURA_RULES.all;

  const filtered = animeDataset.filter((item) => {
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.title_english.toLowerCase().includes(q);
    const matchesAura = rule.matches(item);
    return matchesQuery && matchesAura;
  });

  if (countEl) countEl.textContent = String(filtered.length);

  if (avgEl) {
    if (filtered.length === 0) {
      avgEl.textContent = '-';
    } else {
      const sum = filtered.reduce((acc, item) => acc + (item.score || 0), 0);
      avgEl.textContent = `★ ${(sum / filtered.length).toFixed(2)}`;
    }
  }

  if (filtered.length === 0) {
    gridEl.innerHTML = '';
    gridEl.classList.add('hidden');
    emptyEl?.classList.remove('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');
  gridEl.classList.remove('hidden');

  gridEl.innerHTML = filtered
    .map((item) => {
      const auraBadge = getPrimaryAuraBadge(item);
      const genreChips = item.genres
        .slice(0, 3)
        .map((g) => `<span class="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-zinc-300">${escapeHtml(g)}</span>`)
        .join('');

      return `
        <article class="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface transition duration-300 hover:-translate-y-1 hover:border-purple-500/50 hover:shadow-2xl hover:shadow-purple-950/30">
          <div class="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900 cursor-pointer vibe-open-detail" data-mal-id="${item.mal_id}">
            <img
              src="${escapeHtml(item.image)}"
              alt="${escapeHtml(item.title)}"
              loading="lazy"
              class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            >
            <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25"></div>
            <div class="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
              <span class="rounded-full border border-amber-500/40 bg-black/75 px-2.5 py-1 text-xs font-bold text-amber-300 backdrop-blur-md">
                ★ ${item.score ? item.score.toFixed(2) : 'N/A'}
              </span>
              <span class="rounded-full border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${auraBadge.cls}">
                ${escapeHtml(auraBadge.text)}
              </span>
            </div>
            <div class="absolute bottom-3 left-3">
              <span class="rounded-md border border-white/15 bg-black/70 px-2 py-0.5 text-[11px] font-bold text-zinc-200 backdrop-blur-sm">
                ${escapeHtml(item.type)} &bull; ${item.episodes ? `${item.episodes} Eps` : 'Ongoing'}
              </span>
            </div>
          </div>

          <div class="flex flex-1 flex-col p-5">
            <div class="mb-2.5 flex flex-wrap gap-1.5">${genreChips}</div>
            <h3 class="text-base font-bold text-white transition group-hover:text-purple-300 line-clamp-1" title="${escapeHtml(item.title)}">
              ${escapeHtml(item.title)}
            </h3>
            <p class="mt-2 text-xs leading-relaxed text-zinc-400 line-clamp-3 flex-1">
              ${escapeHtml(item.synopsis)}
            </p>
            <div class="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
              <button
                type="button"
                data-mal-id="${item.mal_id}"
                class="vibe-open-detail text-xs font-bold text-purple-400 transition hover:text-purple-300 cursor-pointer"
              >
                Detail Anime →
              </button>
              <a
                href="${escapeHtml(item.url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:bg-white/15 hover:text-white"
              >
                MAL ↗
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  gridEl.querySelectorAll('.vibe-open-detail').forEach((el) => {
    el.addEventListener('click', () => {
      const id = Number(el.getAttribute('data-mal-id'));
      const found = animeDataset.find((a) => a.mal_id === id);
      if (found) openAnimeModal(found);
    });
  });
}

function openAnimeModal(item) {
  const modal = document.querySelector('#vibe-modal');
  if (!modal) return;

  document.querySelector('#vibe-modal-img').src = item.image;
  document.querySelector('#vibe-modal-img').alt = item.title;
  document.querySelector('#vibe-modal-score').textContent = `★ ${item.score ? item.score.toFixed(2) : 'N/A'} / 10`;
  document.querySelector('#vibe-modal-type').textContent = `${item.type} • ${item.episodes ? `${item.episodes} Episode` : 'Ongoing'}`;
  document.querySelector('#vibe-modal-title').textContent = item.title;
  document.querySelector('#vibe-modal-sub').textContent = `${item.title_english || item.title} • ${item.status} (${item.year})`;
  document.querySelector('#vibe-modal-synopsis').textContent = item.synopsis;
  document.querySelector('#vibe-modal-url').href = item.url;
  document.querySelector('#vibe-modal-genres').innerHTML = item.genres
    .map((g) => `<span class="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200">${escapeHtml(g)}</span>`)
    .join('');

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeAnimeModal() {
  const modal = document.querySelector('#vibe-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

function setActiveAura(auraKey) {
  activeAura = auraKey;
  const hintEl = document.querySelector('#aura-rule-hint');
  if (hintEl && AURA_RULES[auraKey]) {
    hintEl.textContent = AURA_RULES[auraKey].hint;
  }

  document.querySelectorAll('.aura-btn').forEach((btn) => {
    const isCurrent = btn.getAttribute('data-aura') === auraKey;
    btn.className = isCurrent
      ? 'aura-btn inline-flex items-center gap-2 rounded-full border border-primary bg-primary px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-purple-900/40 transition cursor-pointer'
      : 'aura-btn inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer';
  });

  filterAndRenderVibeGrid();
}

document.addEventListener('DOMContentLoaded', () => {
  initAppShell({ activePage: 'discover' });
  fetchJikanDataset();

  const searchInput = document.querySelector('#vibe-search-input');
  const clearBtn = document.querySelector('#vibe-clear-btn');

  // Event 1: 'input' for real-time Unified Search
  searchInput?.addEventListener('input', (e) => {
    searchKeyword = e.target.value.trim();
    clearBtn?.classList.toggle('hidden', searchKeyword.length === 0);
    filterAndRenderVibeGrid();
  });

  // Event 2: 'click' on clear, aura buttons, retry, refresh, modal
  clearBtn?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    searchKeyword = '';
    clearBtn.classList.add('hidden');
    filterAndRenderVibeGrid();
  });

  document.querySelectorAll('.aura-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveAura(btn.getAttribute('data-aura') || 'all');
    });
  });

  document.querySelector('#vibe-reset-btn')?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    searchKeyword = '';
    clearBtn?.classList.add('hidden');
    setActiveAura('all');
  });

  document.querySelector('#vibe-refresh-btn')?.addEventListener('click', fetchJikanDataset);
  document.querySelector('#vibe-retry-btn')?.addEventListener('click', fetchJikanDataset);
  document.querySelector('#vibe-modal-close')?.addEventListener('click', closeAnimeModal);
  document.querySelector('#vibe-modal-backdrop')?.addEventListener('click', closeAnimeModal);

  // Event 3: 'keydown' Escape closes modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAnimeModal();
  });
});
