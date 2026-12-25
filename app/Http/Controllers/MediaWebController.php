<?php

namespace App\Http\Controllers;

use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\Request;
use Illuminate\View\View;

class MediaWebController extends Controller
{
    /**
     * Menampilkan daftar seluruh media/buku FlipPlay pada halaman web (Blade)
     * menggunakan MediaResource yang sama dengan REST API.
     */
    public function index(Request $request): View
    {
        $rawSearch = $request->query('search');
        $search = is_string($rawSearch) ? $rawSearch : null;
        $rawTipe = $request->query('tipe');
        $tipe = is_string($rawTipe) ? $rawTipe : null;

        $mediaCollection = Media::query()
            ->search($search)
            ->tipe($tipe)
            ->with('users')
            ->latest()
            ->get();

        $items = MediaResource::collection($mediaCollection)->resolve($request);

        return view('books.index', [
            'items' => $items,
            'search' => $search,
            'tipe' => $tipe,
        ]);
    }
}
