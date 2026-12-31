<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - FlipPlay REST API (Demo Modul 5)
|--------------------------------------------------------------------------
*/

// =========================================================================
// 1. PUBLIC ROUTES (Dapat diakses tanpa autentikasi JWT)
// =========================================================================
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);
});

Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'media']);

// Seluruh user (termasuk guest) dapat melihat daftar ulasan sebuah media
Route::get('media/{media}/reviews', [ReviewController::class, 'index']);

// =========================================================================
// 2. PROTECTED ROUTES (Wajib membawa Bearer Token JWT yang valid: auth:api)
// =========================================================================
Route::middleware('auth:api')->group(function () {

    // Auth Profile & Logout (untuk semua role: user & creator)
    Route::prefix('auth')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::patch('profile', [AuthController::class, 'updateProfile']);
        Route::post('logout', [AuthController::class, 'logout']);
    });

    // Koleksi pribadi pengguna aktif (/api/me/collection)
    Route::prefix('me')->group(function () {
        Route::get('collection', [UserController::class, 'myCollection']);
        Route::post('collection', [UserController::class, 'addToMyCollection']);
        Route::patch('collection/{media}', [UserController::class, 'updateMyCollectionStatus']);
        Route::delete('collection/{media}', [UserController::class, 'removeFromMyCollection']);
    });

    // Ulasan / Review Media (create wajib login; edit & delete hanya pemilik ulasan)
    Route::post('media/{media}/reviews', [ReviewController::class, 'store']);
    Route::match(['put', 'patch'], 'reviews/{review}', [ReviewController::class, 'update']);
    Route::delete('reviews/{review}', [ReviewController::class, 'destroy']);

    // Manajemen Watchlist / Koleksi Pengguna (untuk semua role: user & creator)
    Route::apiResource('users', UserController::class)->only(['index', 'store', 'show']);
    Route::prefix('users/{user}')->group(function () {
        Route::get('collection', [UserController::class, 'getCollection']);
        Route::post('collection', [UserController::class, 'addToCollection']);
        Route::patch('collection/{media}', [UserController::class, 'updateCollectionStatus']);
        Route::delete('collection/{media}', [UserController::class, 'removeFromCollection']);
    });

    // =====================================================================
    // 3. CREATOR STUDIO (RBAC: Hanya dapat diakses oleh role 'creator')
    // =====================================================================
    Route::middleware('role:creator')->group(function () {
        // Area Creator Studio: Statistik + CRUD penuh konten media + File Upload
        Route::prefix('creator')->group(function () {
            Route::get('stats', [MediaController::class, 'stats'])->name('creator.stats');
            Route::apiResource('media', MediaController::class)
                ->parameters(['media' => 'media'])
                ->names('creator.media');
        });

        // Proteksi endpoint write /api/media agar tetap hanya bisa diakses creator
        Route::apiResource('media', MediaController::class)
            ->except(['index', 'show'])
            ->parameters(['media' => 'media']);
    });
});
