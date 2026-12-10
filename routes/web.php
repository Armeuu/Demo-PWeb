<?php

use App\Http\Controllers\MediaWebController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Halaman Web Blade untuk melihat daftar media/buku (sesuai Modul 5 Bab 5.2)
Route::get('/books', [MediaWebController::class, 'index'])->name('books.index');
Route::get('/media', [MediaWebController::class, 'index'])->name('media.web.index');
