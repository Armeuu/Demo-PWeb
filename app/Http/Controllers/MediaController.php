<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

class MediaController extends Controller
{
    /**
     * Display a listing of the resource.
     * Mendukung query filter search (?search=), tipe (?tipe=), genre (?genre=), serta pagination.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $rawSearch = $request->query('search') ?? $request->query('judul');
        $keyword = is_string($rawSearch) ? $rawSearch : null;
        $rawTipe = $request->query('tipe');
        $tipe = is_string($rawTipe) ? $rawTipe : null;
        $rawGenre = $request->query('genre');
        $genre = is_string($rawGenre) ? $rawGenre : null;
        $rawPerPage = $request->query('per_page', '12');
        $perPage = min(max((int) (is_scalar($rawPerPage) ? $rawPerPage : 12), 1), 100);

        $media = Media::query()
            ->search($keyword)
            ->tipe($tipe)
            ->genre($genre)
            ->with(['users', 'creator'])
            ->latest()
            ->paginate($perPage);

        return MediaResource::collection($media);
    }

    /**
     * Statistik ringkas konten untuk Dashboard Creator Studio.
     */
    public function stats(): JsonResponse
    {
        $totalMedia = Media::count();
        $avgRating = round((float) (Media::avg('rating') ?? 0), 2);
        $withCover = Media::whereNotNull('file_path')->where('file_path', '!=', '')->count();

        $byTipe = [
            'Anime' => Media::where('tipe', 'Anime')->count(),
            'Drama' => Media::where('tipe', 'Drama')->count(),
            'Manga' => Media::where('tipe', 'Manga')->count(),
            'Light Novel' => Media::where('tipe', 'Light Novel')->count(),
        ];

        return response()->json([
            'data' => [
                'total_media' => $totalMedia,
                'avg_rating' => $avgRating,
                'with_cover_count' => $withCover,
                'by_tipe' => $byTipe,
            ],
        ], 200);
    }

    /**
     * Store a newly created resource in storage (beserta file upload thumbnail jika ada).
     */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $data = $request->validated();

        if (auth('api')->check()) {
            $data['user_id'] = auth('api')->id();
        }

        if ($request->hasFile('file_path')) {
            $data['file_path'] = $request->file('file_path')->store('media', 'public');
        }

        $media = Media::create($data);
        $media->load(['users', 'creator']);

        return (new MediaResource($media))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified resource.
     * Menggunakan Route Model Binding & eager loading relasi users dan creator.
     */
    public function show(Media $media): MediaResource
    {
        $media->load(['users', 'creator']);

        return new MediaResource($media);
    }

    /**
     * Update the specified resource in storage.
     * Mendukung penggantian file thumbnail pada disk public.
     */
    public function update(StoreMediaRequest $request, Media $media): MediaResource
    {
        $data = $request->validated();

        if (!$media->user_id && auth('api')->check()) {
            $data['user_id'] = auth('api')->id();
        }

        if ($request->hasFile('file_path')) {
            if ($media->file_path && Storage::disk('public')->exists($media->file_path)) {
                Storage::disk('public')->delete($media->file_path);
            }
            $data['file_path'] = $request->file('file_path')->store('media', 'public');
        }

        $media->update($data);
        $media->load(['users', 'creator']);

        return new MediaResource($media);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Media $media): JsonResponse
    {
        if ($media->file_path && Storage::disk('public')->exists($media->file_path)) {
            Storage::disk('public')->delete($media->file_path);
        }

        $media->delete();

        return response()->json([
            'message' => 'Media berhasil dihapus dari sistem'
        ], 200);
    }
}
