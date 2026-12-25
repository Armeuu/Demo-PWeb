<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Media
 * @property-read object|null $pivot
 */
class MediaResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $fileUrl = null;
        if ($this->file_path) {
            if (str_starts_with($this->file_path, 'http://') || str_starts_with($this->file_path, 'https://')) {
                $fileUrl = $this->file_path;
            } else {
                $baseUrl = rtrim($request->getSchemeAndHttpHost(), '/');
                $fileUrl = $baseUrl . '/storage/' . ltrim($this->file_path, '/');
            }
        }

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'judul' => $this->judul,
            'tipe' => $this->tipe,
            'genre' => $this->genre,
            'rating' => $this->rating,
            'tahun' => $this->tahun,
            'status' => $this->status,
            'episode' => $this->episode,
            'chapter' => $this->chapter,
            'studio' => $this->studio,
            'penulis' => $this->penulis,
            'network' => $this->network,
            'deskripsi' => $this->deskripsi,
            'file_path' => $this->file_path,
            'file_url' => $fileUrl,
            'info_singkat' => $this->info_singkat,
            'creator' => new UserResource($this->whenLoaded('creator')),
            'koleksi_info' => $this->whenPivotLoaded('media_user', function () {
                return [
                    'status_koleksi' => $this->pivot->status,
                    'catatan' => $this->pivot->catatan,
                    'ditambahkan_pada' => $this->pivot->created_at?->format('Y-m-d H:i:s'),
                ];
            }),
            'pengguna_koleksi' => UserResource::collection($this->whenLoaded('users')),
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
        ];
    }
}
