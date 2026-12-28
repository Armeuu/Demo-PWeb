<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;
use Tests\TestCase;

class UserCollectionTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();

        /** @var User $user */
        $user = User::where('role', 'user')->firstOrFail();
        $this->user = $user;
        /** @var JWTGuard $guard */
        $guard = auth('api');
        $this->token = (string) $guard->login($this->user);
    }

    public function test_can_get_user_with_koleksi_media(): void
    {
        $response = $this->withToken($this->token)->getJson("/api/users/{$this->user->id}");

        $response->assertStatus(200)
            ->assertJsonPath('data.email', $this->user->email)
            ->assertJsonStructure([
                'data' => [
                    'id',
                    'name',
                    'email',
                    'role',
                    'koleksi_media',
                ]
            ]);
    }

    public function test_can_add_media_to_collection_happy_path(): void
    {
        $media = Media::where('judul', "Frieren: Beyond Journey's End")->first();

        $response = $this->withToken($this->token)->postJson("/api/users/{$this->user->id}/collection", [
            'media_id' => $media->id,
            'status' => 'Sedang Ditonton',
            'catatan' => 'Episode 10',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('message', 'Media berhasil ditambahkan ke dalam koleksi');

        $this->assertDatabaseHas('media_user', [
            'user_id' => $this->user->id,
            'media_id' => $media->id,
            'status' => 'Sedang Ditonton',
        ]);
    }

    public function test_cannot_add_duplicate_media_to_collection_returns_409(): void
    {
        $media = Media::where('judul', 'Attack on Titan')->first();

        $response = $this->withToken($this->token)->postJson("/api/users/{$this->user->id}/collection", [
            'media_id' => $media->id,
            'status' => 'Sedang Ditonton',
        ]);

        $response->assertStatus(409)
            ->assertJson(['message' => 'Media sudah ada di dalam koleksi pengguna']);
    }

    public function test_cannot_add_nonexistent_media_returns_422(): void
    {
        $response = $this->withToken($this->token)->postJson("/api/users/{$this->user->id}/collection", [
            'media_id' => 9999,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['media_id']);
    }

    public function test_can_update_collection_status(): void
    {
        $media = Media::where('judul', 'Attack on Titan')->first();

        $response = $this->withToken($this->token)->patchJson("/api/users/{$this->user->id}/collection/{$media->id}", [
            'status' => 'Selesai Ditonton',
            'catatan' => 'Rating 10/10',
        ]);

        $response->assertStatus(200)
            ->assertJson(['message' => 'Status koleksi media berhasil diperbarui']);

        $this->assertDatabaseHas('media_user', [
            'user_id' => $this->user->id,
            'media_id' => $media->id,
            'status' => 'Selesai Ditonton',
        ]);
    }

    public function test_can_remove_media_from_collection(): void
    {
        $media = Media::where('judul', 'Attack on Titan')->first();

        $response = $this->withToken($this->token)->deleteJson("/api/users/{$this->user->id}/collection/{$media->id}");

        $response->assertStatus(200)
            ->assertJson(['message' => 'Media berhasil dihapus dari koleksi pengguna']);

        $this->assertDatabaseMissing('media_user', [
            'user_id' => $this->user->id,
            'media_id' => $media->id,
        ]);
    }

    public function test_cannot_remove_uncollected_media_returns_404(): void
    {
        $media = Media::where('judul', "Frieren: Beyond Journey's End")->first();

        $response = $this->withToken($this->token)->deleteJson("/api/users/{$this->user->id}/collection/{$media->id}");

        $response->assertStatus(404)
            ->assertJson(['message' => 'Media tidak ditemukan di dalam koleksi pengguna']);
    }

    public function test_user_cannot_modify_other_users_collection_and_can_use_me_collection_routes(): void
    {
        $otherUser = User::where('role', 'user')->where('id', '!=', $this->user->id)->first();
        $media = Media::where('judul', 'Berserk')->first();

        // Mencoba memodifikasi koleksi user lain -> 403 Forbidden
        $this->withToken($this->token)->postJson("/api/users/{$otherUser->id}/collection", [
            'media_id' => $media->id,
            'status' => 'Sedang Dibaca',
        ])->assertStatus(403);

        // Shortcut /api/me/collection untuk user aktif -> 201 Created, 200 OK
        $this->withToken($this->token)->postJson('/api/me/collection', [
            'media_id' => $media->id,
            'status' => 'Sedang Dibaca',
            'catatan' => 'Arc Golden Age',
        ])->assertStatus(201);

        $this->withToken($this->token)->getJson('/api/me/collection')
            ->assertStatus(200);

        $this->withToken($this->token)->patchJson("/api/me/collection/{$media->id}", [
            'status' => 'Selesai Dibaca',
            'catatan' => '',
        ])->assertStatus(200);

        $this->withToken($this->token)->deleteJson("/api/me/collection/{$media->id}")
            ->assertStatus(200);
    }
}
