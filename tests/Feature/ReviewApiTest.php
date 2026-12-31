<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;
use Tests\TestCase;

class ReviewApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user1;
    private User $user2;
    private Media $media;
    private string $token1;
    private string $token2;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();

        /** @var User $u1 */
        $u1 = User::where('email', 'rizqi@student.umm.ac.id')->firstOrFail();
        /** @var User $u2 */
        $u2 = User::where('email', 'ahmadrizqimaulanaa@gmail.com')->firstOrFail();
        /** @var Media $media */
        $media = Media::where('judul', 'Attack on Titan')->firstOrFail();

        $this->user1 = $u1;
        $this->user2 = $u2;
        $this->media = $media;

        /** @var JWTGuard $guard */
        $guard = auth('api');
        $this->token1 = (string) $guard->fromUser($this->user1);
        $this->token2 = (string) $guard->fromUser($this->user2);
    }

    public function test_guest_can_view_reviews_but_cannot_create_review(): void
    {
        Review::create([
            'user_id' => $this->user1->id,
            'media_id' => $this->media->id,
            'content' => 'Cerita sangat mendalam dan penuh misteri yang seru!',
        ]);

        // Guest dapat melihat seluruh review (200)
        $this->getJson("/api/media/{$this->media->id}/reviews")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.user.name', $this->user1->name);

        // Guest tidak boleh membuat review (401)
        $this->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => 'Ulasan dari tamu tanpa login tidak boleh masuk.',
        ])->assertStatus(401);
    }

    public function test_authenticated_user_can_create_review_and_ignores_spoofed_user_id(): void
    {
        $res = $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'user_id' => $this->user2->id, // mencoba memalsukan user_id
            'content' => '  Anime yang sangat luar biasa dari awal hingga akhir!  ',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('message', 'Ulasan berhasil ditambahkan.')
            ->assertJsonPath('data.user_id', $this->user1->id)
            ->assertJsonPath('data.media_id', $this->media->id)
            ->assertJsonPath('data.content', 'Anime yang sangat luar biasa dari awal hingga akhir!');

        $this->assertDatabaseHas('reviews', [
            'user_id' => $this->user1->id,
            'media_id' => $this->media->id,
            'content' => 'Anime yang sangat luar biasa dari awal hingga akhir!',
        ]);
    }

    public function test_validation_rejects_empty_whitespace_too_short_and_too_long_reviews(): void
    {
        // Kosong
        $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => '',
        ])->assertStatus(422)->assertJsonValidationErrors(['content']);

        // Hanya spasi
        $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => '               ',
        ])->assertStatus(422)->assertJsonValidationErrors(['content']);

        // Kurang dari 10 karakter setelah di-trim
        $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => '   bagus   ',
        ])->assertStatus(422)->assertJsonValidationErrors(['content']);

        // Lebih dari 500 karakter
        $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => str_repeat('a', 501),
        ])->assertStatus(422)->assertJsonValidationErrors(['content']);
    }

    public function test_user_cannot_submit_duplicate_review_on_same_media_returns_409(): void
    {
        $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => 'Ulasan pertama saya untuk Attack on Titan sangat bagus.',
        ])->assertStatus(201);

        // Duplikat review oleh user yang sama pada media yang sama -> 409
        $this->withToken($this->token1)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => 'Mencoba mengirim ulasan kedua pada media yang sama.',
        ])->assertStatus(409);
    }

    public function test_another_user_can_review_same_media(): void
    {
        Review::create([
            'user_id' => $this->user1->id,
            'media_id' => $this->media->id,
            'content' => 'Ulasan pertama dari user 1 untuk media yang sama.',
        ]);

        // User 2 tetap boleh me-review media yang sama -> 201
        $this->withToken($this->token2)->postJson("/api/media/{$this->media->id}/reviews", [
            'content' => 'Menurut saya alur ceritanya sangat menegangkan!',
        ])->assertStatus(201)
            ->assertJsonPath('data.user_id', $this->user2->id);
    }

    public function test_non_owner_cannot_update_or_delete_review_returns_403(): void
    {
        $review = Review::create([
            'user_id' => $this->user1->id,
            'media_id' => $this->media->id,
            'content' => 'Ulasan awal dari pemilik review asli.',
        ]);

        // User lain tidak boleh edit (403)
        $this->withToken($this->token2)->patchJson("/api/reviews/{$review->id}", [
            'content' => 'Mencoba mengubah ulasan milik orang lain secara ilegal.',
        ])->assertStatus(403);

        // User lain tidak boleh hapus (403)
        $this->withToken($this->token2)->deleteJson("/api/reviews/{$review->id}")
            ->assertStatus(403);
    }

    public function test_owner_can_update_and_delete_own_review(): void
    {
        $review = Review::create([
            'user_id' => $this->user1->id,
            'media_id' => $this->media->id,
            'content' => 'Ulasan awal dari pemilik review asli.',
        ]);

        // Pemilik bisa edit (200)
        $this->withToken($this->token1)->patchJson("/api/reviews/{$review->id}", [
            'content' => 'Ulasan telah diperbarui oleh pemilik aslinya.',
        ])->assertStatus(200)
            ->assertJsonPath('data.content', 'Ulasan telah diperbarui oleh pemilik aslinya.');

        // Pemilik tidak bisa edit menjadi < 10 karakter (422)
        $this->withToken($this->token1)->patchJson("/api/reviews/{$review->id}", [
            'content' => 'pendek',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['content']);

        // Pemilik bisa hapus (200)
        $this->withToken($this->token1)->deleteJson("/api/reviews/{$review->id}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('reviews', ['id' => $review->id]);
    }
}
