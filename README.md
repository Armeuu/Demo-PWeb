# FlipPlay — Digital Entertainment Platform (Modul 1–6)

**FlipPlay** adalah platform hiburan digital modern bertema *Watch, Read, and Discover* yang mengintegrasikan katalog streaming **Anime** & **Drama** dengan layanan bacaan digital **Manga** & **Light Novel**, lengkap dengan pengelolaan koleksi pribadi (*Personal Media Collection*), penemuan anime global (*The Vibe Grid* berbasis public Jikan API), serta **Creator Studio** terproteksi JWT & Role-Based Access Control (RBAC).

Proyek ini merupakan implementasi utuh Praktikum Pemrograman Web **Modul 1 hingga Modul 6**.

---

## 🌐 Live Deployment & API Base URL

- **Backend REST API (Railway)**: `https://demo-pweb-production.up.railway.app`
- **API Base URL Production**: `https://demo-pweb-production.up.railway.app/api`
- **Public API Discovery (Modul 2)**: `https://api.jikan.moe/v4/anime`
- **Frontend Production (Vercel)**: Terhubung otomatis ke repository GitHub `Armeuu/Demo-PWeb` (branch `master`, Root Directory: `frontend`)

---

## 🛠️ Teknologi yang Digunakan

- **Frontend**: HTML5 Semantik, Tailwind CSS v4 (`main.css` → `output.css`), Vanilla JavaScript Modular (ES6 `import`/`export`, `async/await`, `fetch`, `FormData`, DOM Manipulation)
- **Backend**: PHP 8.2+, Laravel 12, Eloquent ORM, Form Request Validation, API Resource
- **Autentikasi & Keamanan**: JWT (`php-open-source-saver/jwt-auth`), Custom Middleware `CheckRole` (`role:creator`), Token Blacklist on Logout, Scoped CORS
- **Penyimpanan File & Database**: MySQL (Railway) / SQLite (Testing), Laravel Public Storage (`storage/app/public/media` + `storage:link`)
- **Simulasi OOP Dasar**: PHP 8.2 OOP CLI (`modul3-cli/`)
- **Pengujian**: PHPUnit Feature & Unit Tests (28 pengujian otomatis) + Postman Collection v2.1

---

## 📁 Struktur Project

```text
├── app/
│   ├── Http/
│   │   ├── Controllers/         # AuthController, MediaController, UserController, MediaWebController
│   │   ├── Middleware/          # CheckRole (proteksi role:creator)
│   │   ├── Requests/            # LoginRequest, RegisterRequest, StoreMediaRequest, UpdateProfileRequest, AddMediaToCollectionRequest
│   │   └── Resources/           # MediaResource, UserResource (format JSON konsisten + whenLoaded)
│   └── Models/                  # User (JWTSubject, media, createdMedia), Media (users, creator, scopes)
├── config/                      # Konfigurasi auth, jwt, cors, filesystems, database
├── database/
│   ├── migrations/              # Tabel users (+role), media (+file_path, +user_id), pivot media_user
│   └── seeders/                 # DatabaseSeeder (akun user, creator, dan katalog awal 4 tipe media)
├── frontend/                    # Aplikasi Frontend Utama FlipPlay (Root Directory Vercel)
│   ├── index.html               # Landing Page, Curated Categories, Live Catalog, About & Contact Form
│   ├── explore.html             # Discover • The Vibe Grid (Jikan API v4 + Unified Search + Aura Filter)
│   ├── detail.html              # Halaman Detail Media & Panel Koleksi Pribadi
│   ├── collection.html          # Halaman My Collection (Route Guard Auth)
│   ├── profile.html             # Halaman Profile & Account Settings (Route Guard Auth)
│   ├── creator.html             # Halaman Creator Studio: Stats, CRUD & Upload Cover + Live Preview (Route Guard Creator)
│   ├── login.html               # Halaman Login JWT + Quick-fill Akun Demo
│   ├── register.html            # Halaman Registrasi Pengguna Baru
│   ├── config.js                # Konfigurasi terpusat API_BASE_URL & JIKAN_API_URL
│   ├── api.js                   # Core ES6 Module: apiFetch terpusat, session, toast, modal, navbar & footer
│   ├── js/                      # Modul halaman ES6 (home.js, vibe-grid.js, detail.js, collection.js, profile.js, creator.js, auth.js)
│   ├── main.css                 # Konfigurasi tema Tailwind CSS v4 (@theme)
│   ├── output.css               # Hasil kompilasi Tailwind CSS v4 teroptimasi
│   └── vercel.json              # Konfigurasi hosting statis Vercel
├── modul3-cli/                  # Simulasi CLI PHP OOP Modul 3 (Media, Anime, Manga, Drama, Katalog, User)
│   ├── index.php                # Entry point CLI simulasi OOP
│   └── src/                     # Class ber-namespace FlipPlay\
├── codelab-frontend/            # Arsip latihan Codelab Modul 6
├── routes/
│   ├── api.php                  # Seluruh endpoint REST API publik, terproteksi JWT, dan khusus creator
│   └── web.php                  # Route web tambahan (/books)
├── tests/Feature/               # 28 pengujian otomatis Auth, RBAC, Upload, CRUD Media & Koleksi
├── Dockerfile                   # Container image PHP 8.2 + GD/MySQL/Zip untuk deployment Railway
├── FlipPlay_API_Postman_Collection.json
└── .env.example
```

---

## ✨ Daftar Fitur (Pemenuhan Modul 1–6)

1. **Landing Page & Responsive UI (Modul 1)**: HTML5 semantik, Tailwind CSS v4 dark entertainment theme, Navbar dinamis sesuai status login & role, Hamburger Menu mobile (`☰` / `✕`), Hero section, rak kategori terkurasi (*Recommended For You*, *Trending Anime*, *Popular Drama*, *Manga Collection*, *Light Novel*), About section, Contact Form tervalidasi dengan draf email jujur, dan Footer lengkap.
2. **JavaScript Interaktif & The Vibe Grid (Modul 2)**: Integrasi Fetch API publik Jikan (`https://api.jikan.moe/v4/anime`), *Unified Search* real-time saat mengetik (`input` event), *Aura-Based Discovery* (`All`, `High Energy`, `Melancholy`, `Binge Mode`) berbasis data genre/skor/episode, statistik skor rata-rata dengan `.reduce()`, skeleton loading, error retry, dan modal detail anime (`click` & `Escape`).
3. **Fondasi PHP OOP CLI (Modul 3)**: 6 class ber-namespace `FlipPlay\` dengan *encapsulation*, *inheritance*, *polymorphism*, *type hinting*, dan *return type* yang tetap dapat dijalankan mandiri melalui CLI `php modul3-cli/index.php`.
4. **Laravel REST API, Eloquent & Relasi (Modul 4)**: Relasi `belongsTo`/`hasMany` (Creator ↔ Media) dan `belongsToMany` dengan atribut pivot `status` & `catatan` (User ↔ Media Collection), filter `?search=`, `?tipe=`, `?genre=`, Form Request Validation, dan API Resource (`whenLoaded`).
5. **JWT Auth, RBAC & File Upload (Modul 5)**: Registrasi aman (otomatis role `user`), login JWT, logout dengan token blacklist, middleware `auth:api` & `role:creator`, unggah cover gambar ke public storage (`jpg/jpeg/png/webp`, maks 10 MB), serta Creator Studio lengkap dengan statistik dan *live image preview*.
6. **Integrasi Frontend Terpusat & Deployment (Modul 6)**: Konfigurasi `API_BASE_URL` terpusat di `frontend/config.js`, fungsi tunggal `apiFetch` di `frontend/api.js` (otomatis Bearer token, penanganan `FormData`, penanganan global `401`, `403`, `404`, `422`), route guard frontend, toast notification, custom confirmation modal, dan deployment CI/CD Railway + Vercel.

---

## 👤 Akun Demo Resmi (Database Seeder)

| Role | Email | Password | Akses Fitur |
|---|---|---|---|
| **User** | `rizqi@student.umm.ac.id` | `password123` | Jelajah katalog, detail media, My Collection (tambah/ubah status/hapus), ubah profil |
| **Creator** | `creator@flipplay.id` | `password123` | Seluruh akses User + **Creator Studio** (statistik, tambah/edit/hapus media, upload cover) |

---

## 🚀 Cara Menjalankan di Lokal

### 1. Simulasi CLI PHP OOP (Modul 3)
```bash
php modul3-cli/index.php
```

### 2. Backend Laravel REST API
Pastikan PHP `>= 8.2`, Composer, dan MySQL/SQLite aktif:
```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
php artisan migrate --seed
php artisan storage:link
php artisan serve
```
*(Catatan Windows dengan multi-PHP: gunakan `.\artisan.bat` jika `php` default di PATH masih versi 8.1).*
Backend lokal aktif di `http://127.0.0.1:8000`.

Untuk menjalankan seluruh pengujian otomatis:
```bash
php artisan test
```

### 3. Frontend (`frontend/`)
Jalankan static server dari folder `frontend/`:
```bash
php -S 127.0.0.1:5500 -t frontend
```
Lalu buka `http://127.0.0.1:5500/index.html` (atau gunakan ekstensi **Live Server** di VS Code).

### 4. Konfigurasi Environment
- **Backend (`.env`)**: Atur `APP_URL`, koneksi `DB_*`, `JWT_SECRET`, `FILESYSTEM_DISK=public`, dan `CORS_ALLOWED_ORIGINS` (lihat `.env.example`).
- **Frontend (`frontend/config.js`)**: Secara default mengarah ke production Railway (`https://demo-pweb-production.up.railway.app/api`). Untuk mengarahkan frontend ke backend lokal tanpa mengedit kode production, jalankan di DevTools Console browser:
  ```js
  localStorage.setItem('FLIPPLAY_API_URL', 'http://127.0.0.1:8000/api');
  ```
  *(Hapus dengan `localStorage.removeItem('FLIPPLAY_API_URL')` untuk kembali ke Railway).*

---

## 📚 Dokumentasi Endpoint REST API

Seluruh request direkomendasikan menyertakan header `Accept: application/json`. Untuk endpoint terproteksi, sertakan header `Authorization: Bearer <jwt_token>`.

### Ringkasan Endpoint

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Tidak | Public | Registrasi akun baru (otomatis `role: user`) |
| `POST` | `/api/auth/login` | Tidak | Public | Autentikasi email & password, menghasilkan JWT |
| `GET` | `/api/auth/me` | Bearer JWT | `user`, `creator` | Mengambil profil & statistik akun aktif |
| `PATCH` | `/api/auth/profile` | Bearer JWT | `user`, `creator` | Memperbarui nama, email, atau password akun aktif |
| `POST` | `/api/auth/logout` | Bearer JWT | `user`, `creator` | Logout & memasukkan token JWT ke blacklist |
| `GET` | `/api/media` | Tidak | Public | Daftar media dengan pagination & filter `?search=`, `?tipe=`, `?genre=` |
| `GET` | `/api/media/{media}` | Tidak | Public | Detail satu media beserta relasi `creator` & `pengguna_koleksi` |
| `GET` | `/api/me/collection` | Bearer JWT | `user`, `creator` | Daftar koleksi pribadi milik pengguna yang sedang login |
| `POST` | `/api/me/collection` | Bearer JWT | `user`, `creator` | Menambahkan media ke koleksi pribadi (`409` jika duplikat) |
| `PATCH` | `/api/me/collection/{media}` | Bearer JWT | `user`, `creator` | Mengubah status progres & catatan pribadi pada koleksi |
| `DELETE` | `/api/me/collection/{media}` | Bearer JWT | `user`, `creator` | Menghapus media dari koleksi pribadi |
| `GET` | `/api/users/{user}/collection` | Bearer JWT | `user`, `creator` | Melihat daftar koleksi berdasarkan ID pengguna |
| `POST` | `/api/users/{user}/collection` | Bearer JWT | Owner / `creator` | Menambah koleksi pengguna tertentu (`403` jika bukan pemilik) |
| `PATCH` | `/api/users/{user}/collection/{media}` | Bearer JWT | Owner / `creator` | Mengubah koleksi pengguna tertentu (`403` jika bukan pemilik) |
| `DELETE` | `/api/users/{user}/collection/{media}` | Bearer JWT | Owner / `creator` | Menghapus koleksi pengguna tertentu (`403` jika bukan pemilik) |
| `GET` | `/api/creator/stats` | Bearer JWT | `creator` | Statistik agregat konten untuk Dashboard Creator Studio |
| `GET` | `/api/creator/media` | Bearer JWT | `creator` | Daftar konten media pada Creator Studio |
| `POST` | `/api/creator/media` | Bearer JWT | `creator` | Menambah konten media baru + upload cover (`multipart/form-data`) |
| `PATCH` | `/api/creator/media/{media}` | Bearer JWT | `creator` | Memperbarui konten/cover media (`POST` + `_method=PATCH` untuk `FormData`) |
| `DELETE` | `/api/creator/media/{media}` | Bearer JWT | `creator` | Menghapus media beserta file gambar dari public storage |

### Contoh Request & Response Utama

#### 1. `POST /api/auth/login` (Public)
**Request Body (`application/json`)**:
```json
{
  "email": "creator@flipplay.id",
  "password": "password123"
}
```
**Response `200 OK`**:
```json
{
  "message": "Login successfully",
  "user": {
    "id": 3,
    "name": "Creator FlipPlay",
    "email": "creator@flipplay.id",
    "role": "creator",
    "created_at": "2026-12-25 08:00:00",
    "updated_at": "2026-12-25 08:00:00"
  },
  "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
}
```

#### 2. `POST /api/auth/register` (Public)
**Request Body (`application/json`)**:
```json
{
  "name": "Pengguna Baru",
  "email": "pengguna@flipplay.id",
  "password": "password123"
}
```
**Response `201 Created`**:
```json
{
  "message": "User registered successfully",
  "user": {
    "id": 4,
    "name": "Pengguna Baru",
    "email": "pengguna@flipplay.id",
    "role": "user",
    "created_at": "2026-12-25 09:00:00",
    "updated_at": "2026-12-25 09:00:00"
  }
}
```

#### 3. `GET /api/media?tipe=Light+Novel&genre=Military` (Public)
**Response `200 OK`**:
```json
{
  "data": [
    {
      "id": 6,
      "user_id": 3,
      "judul": "86 - Eighty-Six",
      "tipe": "Light Novel",
      "genre": "Sci-Fi, Military, Drama",
      "rating": 9,
      "tahun": 2017,
      "status": "Publishing",
      "episode": null,
      "chapter": 13,
      "studio": null,
      "penulis": "Asato Asato",
      "network": null,
      "deskripsi": "Perjuangan skuadron Spearhead di medan perang tanpa awak Republik San Magnolia.",
      "file_path": null,
      "file_url": null,
      "info_singkat": "[Light Novel] 86 - Eighty-Six | Rating: 9 | 13 Volume/Chapter | Penulis: Asato Asato",
      "creator": {
        "id": 3,
        "name": "Creator FlipPlay",
        "email": "creator@flipplay.id",
        "role": "creator"
      }
    }
  ],
  "links": {},
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 12,
    "total": 1
  }
}
```

#### 4. `POST /api/creator/media` (Auth: Bearer JWT, Role: `creator`)
**Request Body (`multipart/form-data`)**:
- `judul`: `Solo Leveling`
- `tipe`: `Anime` (`Anime` | `Drama` | `Manga` | `Light Novel`)
- `tahun`: `2024`
- `genre`: `Action, Fantasy`
- `rating`: `8.8`
- `status`: `Selesai`
- `episode`: `12`
- `studio`: `A-1 Pictures`
- `deskripsi`: `Perjalanan Sung Jinwoo menjadi Shadow Monarch.`
- `file_path`: *(file gambar `.jpg`/`.png`/`.webp`, maks 10 MB)*

**Response `201 Created`**:
```json
{
  "data": {
    "id": 7,
    "user_id": 3,
    "judul": "Solo Leveling",
    "tipe": "Anime",
    "genre": "Action, Fantasy",
    "rating": 8.8,
    "tahun": 2024,
    "status": "Selesai",
    "episode": 12,
    "studio": "A-1 Pictures",
    "file_path": "media/abcd1234.jpg",
    "file_url": "https://demo-pweb-production.up.railway.app/storage/media/abcd1234.jpg",
    "info_singkat": "[Anime] Solo Leveling | Rating: 8.8 | 12 Episode | Studio: A-1 Pictures"
  }
}
```

#### 5. `POST /api/me/collection` (Auth: Bearer JWT, Role: `user` / `creator`)
**Request Body (`application/json`)**:
```json
{
  "media_id": 1,
  "status": "Sedang Ditonton",
  "catatan": "Sampai episode 25"
}
```
**Response `201 Created`**:
```json
{
  "message": "Media berhasil ditambahkan ke dalam koleksi",
  "data": {
    "id": 1,
    "name": "Rizqi Maulana",
    "role": "user"
  }
}
```

---

## ☁️ Panduan Deployment Production

### Backend — Railway
1. Hubungkan repository GitHub `Armeuu/Demo-PWeb` ke Railway (otomatis terdeteksi menggunakan `Dockerfile`).
2. Tambahkan service **MySQL** di project Railway yang sama dan hubungkan variabel `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`.
3. Isi Environment Variables pada service Laravel:
   - `APP_NAME=FlipPlay`
   - `APP_ENV=production`
   - `APP_DEBUG=false`
   - `APP_KEY=<hasil php artisan key:generate --show>`
   - `APP_URL=https://demo-pweb-production.up.railway.app`
   - `JWT_SECRET=<hasil php artisan jwt:secret --show>`
   - `FILESYSTEM_DISK=public`
   - `LOG_CHANNEL=stderr`
4. Pasang **Persistent Volume** dengan Mount Path `/app/storage/app/public` agar gambar cover tetap tersimpan saat redeploy.
5. `Dockerfile` secara otomatis menjalankan `php artisan migrate --force` (tanpa menghapus data lama) dan `php artisan storage:link --force` setiap kali container menyala.

### Frontend — Vercel
1. Import repository GitHub `Armeuu/Demo-PWeb` di Vercel.
2. Atur **Root Directory** ke `frontend` dan **Framework Preset** ke `Other`.
3. Klik **Deploy**. Setiap `git push origin master` akan otomatis memperbarui deployment di Vercel dan Railway.
