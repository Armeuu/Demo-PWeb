<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Media;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    /**
     * Menampilkan seluruh ulasan untuk sebuah media (Public).
     * Seluruh user (termasuk guest) dapat melihat ulasan lengkap.
     */
    public function index(Media $media): AnonymousResourceCollection
    {
        $reviews = $media->reviews()
            ->with('user')
            ->latest()
            ->get();

        return ReviewResource::collection($reviews);
    }

    /**
     * Menambahkan ulasan baru pada media tertentu (Protected: auth:api).
     * Identitas user diambil langsung dari token JWT (auth('api')->id()).
     * Setiap user hanya boleh memberi 1 ulasan per media (409 Conflict jika duplikat).
     */
    public function store(StoreReviewRequest $request, Media $media): JsonResponse
    {
        $userId = (int) auth('api')->id();
        $content = (string) $request->validated('content');

        return DB::transaction(function () use ($userId, $media, $content) {
            $exists = Review::where('user_id', $userId)
                ->where('media_id', $media->id)
                ->lockForUpdate()
                ->exists();

            if ($exists) {
                return response()->json([
                    'message' => 'Anda sudah memberikan ulasan untuk media ini. Silakan edit ulasan Anda yang sudah ada.',
                ], 409);
            }

            $review = Review::create([
                'user_id' => $userId,
                'media_id' => $media->id,
                'content' => $content,
            ]);

            $review->load('user');

            return response()->json([
                'message' => 'Ulasan berhasil ditambahkan.',
                'data' => new ReviewResource($review),
            ], 201);
        });
    }

    /**
     * Mengubah ulasan (Protected: auth:api).
     * Hanya pemilik/penulis ulasan yang diizinkan mengedit (403 Forbidden jika bukan pemilik).
     */
    public function update(StoreReviewRequest $request, Review $review): JsonResponse
    {
        $userId = (int) auth('api')->id();

        if ($review->user_id !== $userId) {
            return response()->json([
                'message' => 'Forbidden. Hanya penulis ulasan yang dapat mengubah ulasan ini.',
            ], 403);
        }

        $review->update([
            'content' => (string) $request->validated('content'),
        ]);

        $review->load('user');

        return response()->json([
            'message' => 'Ulasan berhasil diperbarui.',
            'data' => new ReviewResource($review),
        ], 200);
    }

    /**
     * Menghapus ulasan (Protected: auth:api).
     * Hanya pemilik/penulis ulasan yang diizinkan menghapus (403 Forbidden jika bukan pemilik).
     */
    public function destroy(Review $review): JsonResponse
    {
        $userId = (int) auth('api')->id();

        if ($review->user_id !== $userId) {
            return response()->json([
                'message' => 'Forbidden. Hanya penulis ulasan yang dapat menghapus ulasan ini.',
            ], 403);
        }

        $review->delete();

        return response()->json([
            'message' => 'Ulasan berhasil dihapus.',
        ], 200);
    }
}
