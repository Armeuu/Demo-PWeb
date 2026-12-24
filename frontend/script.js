let mediaData = [];
let activeCategory = "all";
let activeAura = "all";
let currentSearchTerm = "";
let searchDebounceTimer = null;

const categoryCards = document.querySelectorAll(".category-card");
const activeCategoryIndicator = document.querySelector("#active-category-indicator");
const vibeSearchInput = document.querySelector("#vibe-search-input");
const clearSearchBtn = document.querySelector("#clear-search-btn");
const auraFilterButtons = document.querySelectorAll(".aura-filter-btn");
const vibeGridContainer = document.querySelector("#vibe-grid-container");
const vibeLoading = document.querySelector("#vibe-loading");
const vibeError = document.querySelector("#vibe-error");
const vibeErrorMsg = document.querySelector("#vibe-error-msg");
const vibeRetryBtn = document.querySelector("#vibe-retry-btn");
const vibeEmpty = document.querySelector("#vibe-empty");
const vibeCount = document.querySelector("#vibe-count");
const vibeAvgScore = document.querySelector("#vibe-avg-score");
const refreshApiBtn = document.querySelector("#refresh-api-btn");
const resetFiltersBtn = document.querySelector("#reset-filters-btn");
const apiStatusBadge = document.querySelector("#api-status-badge");

const animeModal = document.querySelector("#anime-modal");
const closeModalBtn = document.querySelector("#close-modal-btn");
const modalBackdrop = document.querySelector("#modal-backdrop");
const modalPoster = document.querySelector("#modal-poster");
const modalTitle = document.querySelector("#modal-title");
const modalEnglishTitle = document.querySelector("#modal-english-title");
const modalScore = document.querySelector("#modal-score");
const modalType = document.querySelector("#modal-type");
const modalEpisodes = document.querySelector("#modal-episodes");
const modalStatus = document.querySelector("#modal-status");
const modalGenres = document.querySelector("#modal-genres");
const modalSynopsis = document.querySelector("#modal-synopsis");
const modalLink = document.querySelector("#modal-link");
const modalAuraBadge = document.querySelector("#modal-aura-badge");

const mobileMenuBtn = document.querySelector("#mobile-menu-btn");
const mobileMenu = document.querySelector("#mobile-menu");
const mobileNavLinks = document.querySelectorAll(".mobile-nav-link");

const contactForm = document.querySelector("#contact-form");
const nameInput = document.querySelector("#name");
const emailInput = document.querySelector("#email");
const messageInput = document.querySelector("#message");
const nameError = document.querySelector("#name-error");
const emailError = document.querySelector("#email-error");
const messageError = document.querySelector("#message-error");
const formFeedback = document.querySelector("#form-feedback");

const getAuraMetadata = (item) => {
  const text = `${item.name || ""} ${item.summary || ""} ${(item.genres || []).join(" ")}`.toLowerCase();
  const score = item.score || 0;

  if (score >= 8.35 || /thriller|suspense|crime|detective|investigation|prison|escape/i.test(text)) {
    return {
      id: "binge-mode",
      name: "Binge Mode",
      icon: "🍿",
      badgeClass: "bg-purple-500/20 text-purple-300 border-purple-500/30"
    };
  }

  if (/sci-fi|supernatural|psychological|space|time travel|magic|death|demon|spirit|ghost|monster|horror/i.test(text)) {
    return {
      id: "mind-bending",
      name: "Mind Bending",
      icon: "🔮",
      badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
    };
  }

  if (/action|adventure|battle|fight|hero|ninja|sports|shounen|pirate|tournament|soldier|warrior/i.test(text)) {
    return {
      id: "high-energy",
      name: "High Energy",
      icon: "⚡",
      badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/30"
    };
  }

  if (/drama|romance|school|tragedy|love|sad|life|heart|friendship/i.test(text)) {
    return {
      id: "melancholy",
      name: "Melancholy",
      icon: "🌧️",
      badgeClass: "bg-blue-500/20 text-blue-300 border-blue-500/30"
    };
  }

  return {
    id: "chill-fun",
    name: "Chill & Fun",
    icon: "🌈",
    badgeClass: "bg-pink-500/20 text-pink-300 border-pink-500/30"
  };
};

const fetchMediaData = async () => {
  showLoading(true);
  hideError();
  hideEmpty();
  vibeGridContainer.classList.add("hidden");

  const requests = [
    fetch("https://kitsu.io/api/edge/anime?page[offset]=0&page[limit]=20&sort=popularityRank"),
    fetch("https://kitsu.io/api/edge/anime?page[offset]=20&page[limit]=20&sort=popularityRank"),
    fetch("https://kitsu.io/api/edge/anime?page[offset]=40&page[limit]=20&sort=popularityRank"),
    fetch("https://kitsu.io/api/edge/manga?page[offset]=0&page[limit]=20&sort=popularityRank"),
    fetch("https://kitsu.io/api/edge/manga?page[offset]=20&page[limit]=20&sort=popularityRank"),
    fetch("https://kitsu.io/api/edge/anime?filter[categories]=drama&page[limit]=20&sort=popularityRank")
  ];

  try {
    const responses = await Promise.all(requests);

    for (const res of responses) {
      if (!res.ok) {
        throw new Error(`Koneksi Kitsu API merespon dengan status: ${res.status}`);
      }
    }

    const [a1, a2, a3, m1, m2, d1] = await Promise.all(responses.map((r) => r.json()));

    const parseKitsuItem = (item, defaultCategory) => {
      const a = item.attributes;
      const rawScore = parseFloat(a.averageRating || "80");
      const normalizedScore = parseFloat((rawScore / 10).toFixed(1));

      return {
        id: `kitsu-${defaultCategory}-${item.id}`,
        name: a.canonicalTitle || a.titles?.en || "Media",
        category: defaultCategory,
        type: a.subtype ? a.subtype.toUpperCase() : defaultCategory.toUpperCase(),
        genres: [defaultCategory.toUpperCase(), a.subtype || "Featured"],
        score: normalizedScore,
        episodes: a.episodeCount ? `${a.episodeCount} Eps` : a.chapterCount ? `${a.chapterCount} Ch` : "Ongoing",
        status: a.status ? a.status.charAt(0).toUpperCase() + a.status.slice(1) : "Finished",
        year: a.startDate ? a.startDate.split("-")[0] : "2023",
        image: a.posterImage?.medium || a.posterImage?.original || "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=700&q=85",
        summary: a.synopsis ? a.synopsis.slice(0, 190) + "..." : "Deskripsi cerita belum tersedia.",
        url: `https://kitsu.io/${defaultCategory === "manga" ? "manga" : "anime"}/${item.id}`
      };
    };

    const animeList = [...(a1.data || []), ...(a2.data || []), ...(a3.data || [])].map((i) => parseKitsuItem(i, "anime"));
    const mangaList = [...(m1.data || []), ...(m2.data || [])].map((i) => parseKitsuItem(i, "manga"));
    const dramaList = (d1.data || []).map((i) => parseKitsuItem(i, "drama"));

    const mediaMap = new Map();
    [...animeList, ...mangaList, ...dramaList].forEach((item) => {
      const key = item.name.toLowerCase().trim();
      if (!mediaMap.has(key)) {
        mediaMap.set(key, item);
      }
    });

    mediaData = Array.from(mediaMap.values());

    if (apiStatusBadge) {
      apiStatusBadge.className = "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300";
      apiStatusBadge.innerHTML = `<span class="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span> 🟢 Kitsu API Full Connected (${mediaData.length} Media Tersedia)`;
    }

    showLoading(false);
    vibeGridContainer.classList.remove("hidden");
    filterAndRender();

  } catch (error) {
    showLoading(false);
    vibeGridContainer.classList.add("hidden");
    hideEmpty();
    if (apiStatusBadge) {
      apiStatusBadge.className = "inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-300";
      apiStatusBadge.innerHTML = `<span class="h-2 w-2 rounded-full bg-rose-500"></span> 🔴 Koneksi API Gagal / Offline`;
    }
    showError("Gagal mengambil data dari API Kitsu. Periksa koneksi internet Anda lalu klik tombol 'Coba Request Ulang'.");
  }
};

const performLiveSearch = async (query) => {
  if (!query || query.length < 3) return;

  try {
    const searchUrl = `https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(query)}&page[limit]=10`;
    const res = await fetch(searchUrl);
    if (!res.ok) return;

    const result = await res.json();
    if (!result.data || result.data.length === 0) return;

    let hasNew = false;
    result.data.forEach((item) => {
      const a = item.attributes;
      const key = (a.canonicalTitle || "").toLowerCase().trim();
      const exists = mediaData.some((m) => m.name.toLowerCase().trim() === key);

      if (!exists && key) {
        const rawScore = parseFloat(a.averageRating || "80");
        const newItem = {
          id: `kitsu-search-${item.id}`,
          name: a.canonicalTitle,
          category: "anime",
          type: a.subtype ? a.subtype.toUpperCase() : "ANIME",
          genres: ["Anime", "Live Search"],
          score: parseFloat((rawScore / 10).toFixed(1)),
          episodes: a.episodeCount ? `${a.episodeCount} Eps` : "Ongoing",
          status: a.status || "Finished",
          year: a.startDate ? a.startDate.split("-")[0] : "2023",
          image: a.posterImage?.medium || a.posterImage?.original || "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=700&q=85",
          summary: a.synopsis ? a.synopsis.slice(0, 190) + "..." : "Deskripsi cerita belum tersedia.",
          url: `https://kitsu.io/anime/${item.id}`
        };

        mediaData.push(newItem);
        hasNew = true;
      }
    });

    if (hasNew) {
      filterAndRender();
    }
  } catch (err) {

    console.debug("Live search query caught:", err.message);
  }
};

const filterAndRender = () => {
  const searchTerm = currentSearchTerm.toLowerCase();

  const filteredData = mediaData.filter((item) => {

    const title = (item.name || "").toLowerCase();
    const matchesSearch = !searchTerm || title.includes(searchTerm);

    let matchesCategory = true;
    if (activeCategory !== "all") {
      matchesCategory = item.category === activeCategory;
    }

    const aura = getAuraMetadata(item);
    const matchesAura = activeAura === "all" || aura.id === activeAura;

    return matchesSearch && matchesCategory && matchesAura;
  });

  renderCards(filteredData);

  updateStatistics(filteredData);
};

const updateStatistics = (items) => {
  if (vibeCount) {
    vibeCount.textContent = items.length;
  }

  if (vibeAvgScore) {
    if (items.length === 0) {
      vibeAvgScore.textContent = "-";
      return;
    }

    const totalScore = items.reduce((acc, curr) => acc + (curr.score || 0), 0);
    const avg = (totalScore / items.length).toFixed(1);
    vibeAvgScore.textContent = `⭐ ${avg}`;
  }
};

const renderCards = (items) => {
  if (items.length === 0) {
    vibeGridContainer.innerHTML = "";
    showEmpty();
    return;
  }

  hideEmpty();

  const cardsHtml = items
    .map((item) => {
      const {
        id,
        name,
        category,
        image,
        score,
        genres = [],
        type,
        episodes,
        summary
      } = item;

      const aura = getAuraMetadata(item);
      const displayScore = score ? `⭐ ${score.toFixed(1)}` : "⭐ N/A";
      const displayEpisodes = episodes || "Ongoing";
      const snippet = summary ? summary.slice(0, 110) + "..." : "Deskripsi cerita belum tersedia.";

      const categoryBadges = {
        anime: "bg-purple-500/20 text-purple-300 border-purple-500/30",
        drama: "bg-pink-500/20 text-pink-300 border-pink-500/30",
        manga: "bg-orange-500/20 text-orange-300 border-orange-500/30"
      };

      const catBadge = categoryBadges[category] || "bg-white/10 text-zinc-300 border-white/20";

      const genreTags = genres
        .slice(0, 2)
        .map((g) => `<span class="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-zinc-300">${typeof g === "string" ? g : g.name}</span>`)
        .join("");

      return `
        <article
          class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-surface/90 transition-all duration-300 hover:-translate-y-1.5 hover:border-purple-500/60 hover:shadow-2xl hover:shadow-purple-950/40 backdrop-blur-xs"
          data-id="${id}"
        >

          <figure class="relative aspect-3/4 w-full overflow-hidden bg-black/50 m-0 p-0">
            <img
              src="${image}"
              alt="${name}"
              loading="lazy"
              class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
            />
            <div class="absolute inset-0 bg-linear-to-t from-surface via-transparent to-black/30"></div>

            <div class="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-black/70 px-2.5 py-1 text-xs font-bold text-amber-300 backdrop-blur-md">
                ${displayScore}
              </span>
              <span class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur-md ${aura.badgeClass}">
                ${aura.icon} ${aura.name}
              </span>
            </div>

            <figcaption class="absolute bottom-3 left-3 flex items-center gap-2">
              <span class="rounded-md border px-2 py-0.5 text-xs font-bold tracking-wider backdrop-blur-sm ${catBadge}">
                ${category.toUpperCase()} • ${displayEpisodes}
              </span>
            </figcaption>
          </figure>

          <div class="flex flex-1 flex-col p-5">
            <header class="mb-2.5 flex flex-wrap gap-1.5">
              ${genreTags}
            </header>

            <h3 class="text-lg font-bold text-white transition group-hover:text-purple-300 line-clamp-1" title="${name}">
              ${name}
            </h3>

            <p class="mt-2 text-xs leading-relaxed text-zinc-400 line-clamp-3">
              ${snippet}
            </p>

            <footer class="mt-5 pt-3 border-t border-white/5 flex items-center justify-between gap-2">
              <button
                type="button"
                class="detail-btn inline-flex items-center gap-1.5 text-xs font-bold text-purple-400 transition hover:text-purple-300 cursor-pointer"
                data-id="${id}"
              >
                <span>Lihat Detail</span>
                <span>→</span>
              </button>

              <a
                href="${item.url || '#'}"
                target="_blank"
                rel="noopener noreferrer"
                class="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                Link Resmi ↗
              </a>
            </footer>
          </div>
        </article>
      `;
    })
    .join("");

  vibeGridContainer.innerHTML = cardsHtml;
  attachDetailButtonListeners();
};

const attachDetailButtonListeners = () => {
  const detailButtons = document.querySelectorAll(".detail-btn");

  detailButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const itemId = btn.getAttribute("data-id");

      const selectedItem = mediaData.find((item) => String(item.id) === String(itemId));

      if (selectedItem) {
        openModal(selectedItem);
      }
    });
  });
};

const openModal = (item) => {
  if (!animeModal) return;

  const aura = getAuraMetadata(item);

  modalPoster.src = item.image || "";
  modalPoster.alt = item.name || "Poster";
  modalTitle.textContent = item.name || "Tanpa Judul";
  modalEnglishTitle.textContent = `${item.category.toUpperCase()} • ${item.type || "Media"}`;
  modalScore.textContent = item.score ? `⭐ ${item.score.toFixed(1)} / 10` : "⭐ N/A";
  modalType.textContent = item.category ? item.category.toUpperCase() : "-";
  modalEpisodes.textContent = item.episodes || "-";
  modalStatus.textContent = item.status || "-";
  modalSynopsis.textContent = item.summary || "Deskripsi cerita tidak tersedia.";
  modalLink.href = item.url || "#";

  modalAuraBadge.className = `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${aura.badgeClass}`;
  modalAuraBadge.textContent = `${aura.icon} Aura: ${aura.name}`;

  modalGenres.innerHTML = (item.genres || [])
    .map((g) => `<span class="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200">${typeof g === "string" ? g : g.name}</span>`)
    .join("");

  animeModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
};

const closeModal = () => {
  if (!animeModal) return;
  animeModal.classList.add("hidden");
  document.body.style.overflow = "";
};

const showLoading = (isLoading) => {
  if (vibeLoading) {
    if (isLoading) vibeLoading.classList.remove("hidden");
    else vibeLoading.classList.add("hidden");
  }
};

const showError = (message) => {
  if (vibeError && vibeErrorMsg) {
    vibeErrorMsg.textContent = message;
    vibeError.classList.remove("hidden");
  }
};

const hideError = () => {
  if (vibeError) vibeError.classList.add("hidden");
};

const showEmpty = () => {
  if (vibeEmpty) vibeEmpty.classList.remove("hidden");
};

const hideEmpty = () => {
  if (vibeEmpty) vibeEmpty.classList.add("hidden");
};

const initFlipPlayEvents = () => {

  categoryCards.forEach((card) => {
    card.addEventListener("click", () => {
      const selectedCategory = card.getAttribute("data-category");
      activeCategory = selectedCategory;

      categoryCards.forEach((c) => {
        c.classList.remove("border-primary", "ring-2", "ring-primary", "shadow-xl", "shadow-purple-950/40");
        c.classList.add("border-white/10");
      });

      card.classList.remove("border-white/10");
      card.classList.add("border-primary", "ring-2", "ring-primary", "shadow-xl", "shadow-purple-950/40");

      if (activeCategoryIndicator) {
        const catLabels = {
          all: "Semua Media (Anime, Drama, Manga)",
          anime: "Anime Collection",
          drama: "Drama Series",
          manga: "Manga Library"
        };
        activeCategoryIndicator.textContent = `Kategori Aktif: ${catLabels[selectedCategory] || selectedCategory}`;
      }

      filterAndRender();

      const searchEl = document.querySelector("#vibe-search-input");
      if (searchEl) {
        searchEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });

  if (vibeSearchInput) {
    vibeSearchInput.addEventListener("input", (event) => {
      currentSearchTerm = event.target.value.trim();

      if (clearSearchBtn) {
        if (currentSearchTerm.length > 0) clearSearchBtn.classList.remove("hidden");
        else clearSearchBtn.classList.add("hidden");
      }

      filterAndRender();

      clearTimeout(searchDebounceTimer);
      if (currentSearchTerm.length >= 3) {
        searchDebounceTimer = setTimeout(() => {
          performLiveSearch(currentSearchTerm);
        }, 400);
      }
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
      vibeSearchInput.value = "";
      currentSearchTerm = "";
      clearSearchBtn.classList.add("hidden");
      vibeSearchInput.focus();
      filterAndRender();
    });
  }

  auraFilterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedAura = button.getAttribute("data-aura");
      activeAura = selectedAura;

      auraFilterButtons.forEach((btn) => {
        btn.classList.remove("bg-primary", "text-white", "border-primary", "shadow-lg", "shadow-purple-900/40");
        btn.classList.add("bg-white/5", "text-zinc-300", "border-white/10");
      });

      button.classList.remove("bg-white/5", "text-zinc-300", "border-white/10");
      button.classList.add("bg-primary", "text-white", "border-primary", "shadow-lg", "shadow-purple-900/40");

      filterAndRender();
    });
  });

  if (refreshApiBtn) {
    refreshApiBtn.addEventListener("click", () => {
      fetchMediaData();
    });
  }

  if (vibeRetryBtn) {
    vibeRetryBtn.addEventListener("click", () => {
      fetchMediaData();
    });
  }

  
  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
      if (vibeSearchInput) vibeSearchInput.value = "";
      currentSearchTerm = "";
      if (clearSearchBtn) clearSearchBtn.classList.add("hidden");

      activeCategory = "all";
      categoryCards.forEach((c) => {
        const isAll = c.getAttribute("data-category") === "all";
        if (isAll) {
          c.classList.add("border-primary", "ring-2", "ring-primary", "shadow-xl", "shadow-purple-950/40");
          c.classList.remove("border-white/10");
        } else {
          c.classList.remove("border-primary", "ring-2", "ring-primary", "shadow-xl", "shadow-purple-950/40");
          c.classList.add("border-white/10");
        }
      });
      if (activeCategoryIndicator) activeCategoryIndicator.textContent = "Kategori Aktif: Semua Media (Anime, Drama, Manga)";

      activeAura = "all";
      auraFilterButtons.forEach((btn) => {
        const isAll = btn.getAttribute("data-aura") === "all";
        if (isAll) {
          btn.classList.add("bg-primary", "text-white", "border-primary", "shadow-lg", "shadow-purple-900/40");
          btn.classList.remove("bg-white/5", "text-zinc-300", "border-white/10");
        } else {
          btn.classList.remove("bg-primary", "text-white", "border-primary", "shadow-lg", "shadow-purple-900/40");
          btn.classList.add("bg-white/5", "text-zinc-300", "border-white/10");
        }
      });

      filterAndRender();
    });
  }

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);
  if (modalBackdrop) modalBackdrop.addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && animeModal && !animeModal.classList.contains("hidden")) {
      closeModal();
    }
  });
};

const initMobileNavbar = () => {
  if (!mobileMenuBtn || !mobileMenu) return;

  mobileMenuBtn.addEventListener("click", () => {
    mobileMenu.classList.toggle("hidden");
  });

  mobileNavLinks.forEach((link) => {
    link.addEventListener("click", () => {
      mobileMenu.classList.add("hidden");
    });
  });
};

const initContactFormValidation = () => {
  if (!contactForm) return;

  nameInput?.addEventListener("input", () => {
    if (nameInput.value.trim().length >= 3) hideInputError(nameInput, nameError);
  });

  emailInput?.addEventListener("input", () => {
    if (isValidEmail(emailInput.value.trim())) hideInputError(emailInput, emailError);
  });

  messageInput?.addEventListener("input", () => {
    if (messageInput.value.trim().length >= 10) hideInputError(messageInput, messageError);
  });

  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    let isValid = true;
    const nameVal = nameInput ? nameInput.value.trim() : "";
    const emailVal = emailInput ? emailInput.value.trim() : "";
    const messageVal = messageInput ? messageInput.value.trim() : "";

    if (nameVal.length < 3) {
      showInputError(nameInput, nameError, "Nama lengkap harus diisi (minimal 3 karakter).");
      isValid = false;
    } else {
      hideInputError(nameInput, nameError);
    }

    if (!isValidEmail(emailVal)) {
      showInputError(emailInput, emailError, "Masukkan format email yang valid (contoh: user@mail.com).");
      isValid = false;
    } else {
      hideInputError(emailInput, emailError);
    }

    if (messageVal.length < 10) {
      showInputError(messageInput, messageError, "Pesan tidak boleh kosong (minimal 10 karakter).");
      isValid = false;
    } else {
      hideInputError(messageInput, messageError);
    }

    if (isValid) {
      if (formFeedback) {
        formFeedback.className = "mb-5 p-4 rounded-xl text-sm font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
        formFeedback.innerHTML = `
          <div class="flex items-center gap-2">
            <span>✓</span>
            <span>Terima kasih, <strong>${nameVal}</strong>! Pesan Anda berhasil terkirim ke tim FlipPlay.</span>
          </div>
        `;
        formFeedback.classList.remove("hidden");
      }
      contactForm.reset();
      setTimeout(() => {
        if (formFeedback) formFeedback.classList.add("hidden");
      }, 5000);
    } else {
      if (formFeedback) {
        formFeedback.className = "mb-5 p-4 rounded-xl text-sm font-medium border border-rose-500/30 bg-rose-500/10 text-rose-300";
        formFeedback.textContent = "Silakan perbaiki kolom yang belum sesuai sebelum mengirim.";
        formFeedback.classList.remove("hidden");
      }
    }
  });
};

const showInputError = (inputEl, errorEl, message) => {
  if (inputEl) {
    inputEl.classList.add("border-rose-500", "focus:border-rose-500");
    inputEl.classList.remove("border-white/10");
  }
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.remove("hidden");
  }
};

const hideInputError = (inputEl, errorEl) => {
  if (inputEl) {
    inputEl.classList.remove("border-rose-500", "focus:border-rose-500");
    inputEl.classList.add("border-white/10");
  }
  if (errorEl) {
    errorEl.classList.add("hidden");
  }
};

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

document.addEventListener("DOMContentLoaded", () => {
  console.log("FlipPlay Web App initialized.");

  initMobileNavbar();
  initContactFormValidation();
  initFlipPlayEvents();

  fetchMediaData();
});
