// =========================================================================
// FlipPlay Centralized Environment Configuration (Modul 6)
// =========================================================================
// Base URL API disimpan terpusat di satu tempat.
// Untuk pengembangan lokal, developer dapat men-set localStorage.setItem('FLIPPLAY_API_URL', 'http://127.0.0.1:8000/api')
// tanpa perlu mengubah kode production yang mengarah ke Railway.
(function initFlipPlayConfig() {
  const overrideUrl = typeof window !== 'undefined' && window.localStorage
    ? window.localStorage.getItem('FLIPPLAY_API_URL')
    : null;

  window.FLIPPLAY_CONFIG = {
    APP_NAME: 'FlipPlay',
    API_BASE_URL: (overrideUrl || 'https://demo-pweb-production.up.railway.app/api').replace(/\/$/, ''),
    JIKAN_API_URL: 'https://api.jikan.moe/v4/anime',
  };
})();
