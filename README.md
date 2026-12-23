# FlipPlay - Fullstack REST API & Frontend (Modul 4, 5 & 6)

Aplikasi katalog & manajemen media **FlipPlay** yang terdiri dari **Backend REST API (Laravel 12 + JWT Auth + RBAC + File Storage)** dan **Frontend JavaScript Murni** (`frontend/`) yang siap di-deploy ke **Vercel**.

---

## 🛠️ Teknologi yang Digunakan
- **Backend**: Laravel 12, PHP 8.2+, Eloquent ORM, MySQL / SQLite
- **Autentikasi**: JWT (`php-open-source-saver/jwt-auth`)
- **Otorisasi**: Role-Based Access Control (`user` & `creator`)
- **File Storage**: Laravel Filesystem (`disk: public` + `storage:link`)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (`fetch` API + `FormData`)
- **Pengujian**: PHPUnit & Postman Collection

---

## 📁 Struktur Folder
```text
├── app/                     # Controller, Model, Middleware (CheckRole), Request, Resource
├── config/                  # Konfigurasi auth, jwt, cors, filesystems
├── database/                # Migrations, Seeders (DatabaseSeeder), Factories
├── routes/                  # api.php (REST API) & web.php (/books Blade view)
├── frontend/                # Frontend Demo Modul 6 (siap deploy ke Vercel)
│   ├── index.html           # Halaman utama katalog FlipPlay (publik)
│   ├── login.html           # Halaman login JWT
│   ├── register.html        # Halaman registrasi user baru (role default: user)
│   ├── creator.html         # Creator Studio (route guard role:creator + FormData upload)
│   ├── api.js               # Fungsi apiFetch terpusat & helper auth/UI
│   ├── config.js            # Konfigurasi terpusat API_BASE_URL
│   ├── style.css            # Styling responsif dark mode
│   └── vercel.json          # Konfigurasi deploy statis Vercel
├── codelab-frontend/        # Frontend Codelab Modul 6
├── modul3-cli/              # Arsip simulasi PHP OOP Modul 3
├── FlipPlay_API_Postman_Collection.json
└── .env.example
```

---

## 👤 Akun Demo (Hasil Seeder)

| Role | Email | Password | Hak Akses |
|---|---|---|---|
| **Creator** | `creator@flipplay.id` | `password123` | Akses penuh Creator Studio (CRUD & Upload Cover) |
| **User** | `rizqi@student.umm.ac.id` | `password123` | Katalog publik, profile `/me`, & koleksi/watchlist |

---

## 🚀 Cara Menjalankan di Lokal

### 1. Menjalankan Backend (Laravel API)
```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve
```
*(Di Windows jika `php` default masih 8.1, gunakan `.\artisan.bat` sebagai pengganti `php artisan`.)*

Server backend berjalan di: **`http://127.0.0.1:8000`**

### 2. Menjalankan Frontend (`frontend/`)
- **Via Live Server VS Code**: Klik kanan `frontend/index.html` → **Open with Live Server** (`http://127.0.0.1:5500/frontend/index.html`).
- **Via PHP Built-in Server**:
  ```bash
  php -S 127.0.0.1:5500 -t frontend
  ```
  Buka **`http://127.0.0.1:5500`** di browser.

> **Konfigurasi Base URL API**: Ubah nilai `API_BASE_URL` di `frontend/config.js` tanpa perlu mengubah file JS lain.

---

## 📚 Dokumentasi Endpoint API

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Tidak | Public | Registrasi pengguna baru (role default `user`) |
| `POST` | `/api/auth/login` | Tidak | Public | Login dan mendapatkan token JWT |
| `GET` | `/api/auth/me` | Ya (Bearer) | `user`, `creator` | Mengambil profil pengguna yang sedang login |
| `POST` | `/api/auth/logout` | Ya (Bearer) | `user`, `creator` | Logout & blacklist token JWT |
| `GET` | `/api/media` | Tidak | Public | Menampilkan daftar katalog (filter `?search=`, `?tipe=`, pagination) |
| `GET` | `/api/media/{media}` | Tidak | Public | Menampilkan detail satu media beserta pengguna yang mengoleksinya |
| `POST` | `/api/media` | Ya (Bearer) | `creator` | Menambah media baru (+ opsional upload cover `file_path`) |
| `PATCH` | `/api/media/{media}` | Ya (Bearer) | `creator` | Memperbarui data/cover media (`_method=PATCH` jika via `FormData`) |
| `DELETE` | `/api/media/{media}` | Ya (Bearer) | `creator` | Menghapus media beserta file cover di storage |
| `GET` | `/api/creator/media` | Ya (Bearer) | `creator` | Menampilkan daftar konten di Creator Studio |
| `POST` | `/api/creator/media` | Ya (Bearer) | `creator` | Menambah konten baru via Creator Studio (`FormData`) |
| `GET` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Detail konten di Creator Studio |
| `PATCH` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Edit konten/cover di Creator Studio (`_method=PATCH` jika via `FormData`) |
| `DELETE` | `/api/creator/media/{media}` | Ya (Bearer) | `creator` | Hapus konten di Creator Studio |
| `GET` | `/api/users` | Ya (Bearer) | `user`, `creator` | Daftar pengguna beserta jumlah koleksinya |
| `POST` | `/api/users` | Ya (Bearer) | `user`, `creator` | Membuat pengguna baru |
| `GET` | `/api/users/{user}` | Ya (Bearer) | `user`, `creator` | Profil pengguna beserta koleksi media (eager loading) |
| `GET` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Daftar media di koleksi/watchlist pengguna |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menambahkan media ke koleksi (cek duplikat `409`) |
| `PATCH` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | `user`, `creator` | Memperbarui status/catatan di koleksi pengguna |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | `user`, `creator` | Menghapus media dari koleksi pengguna |

---

## 📮 Postman Collection
Impor file **`FlipPlay_API_Postman_Collection.json`** di root project ke dalam aplikasi Postman untuk menguji seluruh skenario *Happy Path* dan *Failure Path* (termasuk automated test scripts).

---

## ☁️ Deploy Frontend ke Vercel
1. Login ke [vercel.com](https://vercel.com) → **Add New → Project** → Import repository GitHub **`Armeuu/Demo-PWeb`**.
2. Pada bagian **Root Directory**, klik **Edit** lalu pilih folder **`frontend`**.
3. **Framework Preset**: pilih **`Other`**.
4. Klik **Deploy**.
5. Setelah backend juga online (misalnya di Railway), ubah `API_BASE_URL` di `frontend/config.js` menjadi URL backend production (`https://*.up.railway.app/api`) dan pastikan domain Vercel terdaftar di `allowed_origins` pada `config/cors.php`.
