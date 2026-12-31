<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Casts\Attribute;

/**
 * @property int $id
 * @property int|null $user_id
 * @property string $judul
 * @property string $tipe
 * @property string|null $genre
 * @property float|null $rating
 * @property int $tahun
 * @property string|null $status
 * @property int|null $episode
 * @property int|null $chapter
 * @property string|null $studio
 * @property string|null $penulis
 * @property string|null $network
 * @property string|null $deskripsi
 * @property string|null $file_path
 * @property-read string $info_singkat
 * @property \Illuminate\Support\Carbon|null $created_at
 * @property \Illuminate\Support\Carbon|null $updated_at
 * @property-read \App\Models\User|null $creator
 * @property-read \Illuminate\Database\Eloquent\Collection<int, \App\Models\User> $users
 * @property-read \Illuminate\Database\Eloquent\Collection<int, \App\Models\Review> $reviews
 * @method static \Illuminate\Database\Eloquent\Builder|Media search(?string $keyword)
 * @method static \Illuminate\Database\Eloquent\Builder|Media tipe(?string $tipe)
 * @method static \Illuminate\Database\Eloquent\Builder|Media genre(?string $genre)
 * @mixin \Illuminate\Database\Eloquent\Builder
 */
class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    /**
     * Properti fillable untuk mass assignment
     */
    protected $fillable = [
        'user_id',
        'judul',
        'tipe',
        'genre',
        'rating',
        'tahun',
        'status',
        'episode',
        'chapter',
        'studio',
        'penulis',
        'network',
        'deskripsi',
        'file_path',
    ];

    /**
     * Type casting
     */
    protected function casts(): array
    {
        return [
            'rating' => 'float',
            'tahun' => 'integer',
            'episode' => 'integer',
            'chapter' => 'integer',
        ];
    }

    /**
     * Relasi belongsTo ke User (Creator pembuat konten media)
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Relasi many-to-many ke User (koleksi pengguna)
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'media_user')
            ->withPivot('status', 'catatan')
            ->withTimestamps();
    }

    /**
     * Relasi one-to-many ke Review/ulasan pada media ini
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class, 'media_id');
    }

    /**
     * Query Scope untuk pencarian berdasarkan judul
     */
    public function scopeSearch($query, ?string $keyword)
    {
        if (!empty($keyword)) {
            return $query->where('judul', 'like', "%{$keyword}%");
        }
        return $query;
    }

    /**
     * Query Scope untuk filter berdasarkan tipe (Anime, Manga, Drama, Light Novel)
     */
    public function scopeTipe($query, ?string $tipe)
    {
        if (!empty($tipe)) {
            return $query->where('tipe', $tipe);
        }
        return $query;
    }

    /**
     * Query Scope untuk filter berdasarkan genre
     */
    public function scopeGenre($query, ?string $genre)
    {
        if (!empty($genre)) {
            return $query->where('genre', 'like', "%{$genre}%");
        }
        return $query;
    }

    /**
     * Accessor untuk informasi singkat (penerapan fitur dari Modul 3 & Modul 4)
     */
    protected function infoSingkat(): Attribute
    {
        return Attribute::make(
            get: function () {
                $detail = match ($this->tipe) {
                    'Anime' => "{$this->episode} Episode | Studio: {$this->studio}",
                    'Manga' => "{$this->chapter} Chapter | Penulis: {$this->penulis}",
                    'Light Novel' => "{$this->chapter} Volume/Chapter | Penulis: {$this->penulis}",
                    'Drama' => "{$this->episode} Episode | Network: {$this->network}",
                    default => "Tahun {$this->tahun}",
                };
                return "[{$this->tipe}] {$this->judul} | Rating: {$this->rating} | {$detail}";
            }
        );
    }
}
