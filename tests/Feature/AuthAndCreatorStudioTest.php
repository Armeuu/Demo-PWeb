<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;
use Tests\TestCase;

class AuthAndCreatorStudioTest extends TestCase
{
    use RefreshDatabase;

    private function jwtLogin(User $user): string
    {
        /** @var JWTGuard $guard */
        $guard = auth('api');

        return (string) $guard->login($user);
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_register_creates_user_with_default_user_role_ignoring_role_payload(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Pengguna Baru',
            'email' => 'baru@flipplay.id',
            'password' => 'secret123',
            'role' => 'creator', // mencoba menyusupkan role creator
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('message', 'User registered successfully')
            ->assertJsonPath('user.role', 'user');

        $this->assertDatabaseHas('users', [
            'email' => 'baru@flipplay.id',
            'role' => 'user',
        ]);
    }

    public function test_login_returns_jwt_token_and_wrong_password_returns_401(): void
    {
        // Gagal login
        $fail = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.id',
            'password' => 'salah123',
        ]);
        $fail->assertStatus(401)
            ->assertJson(['message' => 'Invalid email or password']);

        // Berhasil login
        $ok = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.id',
            'password' => 'password123',
        ]);
        $ok->assertStatus(200)
            ->assertJsonPath('message', 'Login successfully')
            ->assertJsonPath('user.role', 'creator')
            ->assertJsonStructure(['token', 'user']);
    }

    public function test_protected_route_requires_valid_token_and_logout_invalidates_token(): void
    {
        // Akses tanpa token -> 401
        $this->getJson('/api/auth/me')->assertStatus(401);

        // Login untuk mendapat token
        $login = $this->postJson('/api/auth/login', [
            'email' => 'rizqi@student.umm.ac.id',
            'password' => 'password123',
        ]);
        $token = $login->json('token');

        // Akses /me dengan token -> 200
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'rizqi@student.umm.ac.id');

        // Logout -> 200
        $this->withToken($token)->postJson('/api/auth/logout')
            ->assertStatus(200)
            ->assertJson(['message' => 'Successfully logged out']);

        // Token yang sudah logout tidak bisa dipakai lagi -> 401
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_creator_studio_rejects_unauthenticated_and_non_creator_user(): void
    {
        // Tanpa token -> 401
        $this->getJson('/api/creator/media')->assertStatus(401);
        $this->postJson('/api/creator/media', [])->assertStatus(401);

        /** @var User $user */
        $user = User::where('role', 'user')->firstOrFail();
        $userToken = $this->jwtLogin($user);

        // Role 'user' mengakses Creator Studio -> 403 Forbidden
        $this->withToken($userToken)->getJson('/api/creator/media')->assertStatus(403);
        $this->withToken($userToken)->postJson('/api/creator/media', [
            'judul' => 'Ilegal',
            'tipe' => 'Anime',
            'tahun' => 2024,
        ])->assertStatus(403);
    }

    public function test_creator_studio_crud_and_file_upload_on_public_disk(): void
    {
        Storage::fake('public');

        /** @var User $creator */
        $creator = User::where('role', 'creator')->firstOrFail();
        $creatorToken = $this->jwtLogin($creator);

        $file = UploadedFile::fake()->image('solo-leveling.jpg', 600, 800);

        // 1. Create media dengan thumbnail via Creator Studio
        $createRes = $this->withToken($creatorToken)->post('/api/creator/media', [
            'judul' => 'Solo Leveling',
            'tipe' => 'Anime',
            'genre' => 'Action, Fantasy',
            'rating' => 8.8,
            'tahun' => 2024,
            'status' => 'Selesai',
            'episode' => 12,
            'studio' => 'A-1 Pictures',
            'file_path' => $file,
        ], ['Accept' => 'application/json']);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.judul', 'Solo Leveling');

        $filePath = $createRes->json('data.file_path');
        $fileUrl = $createRes->json('data.file_url');
        $mediaId = $createRes->json('data.id');

        $this->assertNotNull($filePath);
        $this->assertStringContainsString('/storage/media/', $fileUrl);
        Storage::disk('public')->assertExists($filePath);

        // 2. Validasi file gagal jika bukan gambar (422)
        $badFile = UploadedFile::fake()->create('malware.php', 100, 'application/x-php');
        $failUpload = $this->withToken($creatorToken)->post('/api/creator/media', [
            'judul' => 'Bad Media',
            'tipe' => 'Anime',
            'tahun' => 2024,
            'file_path' => $badFile,
        ], ['Accept' => 'application/json']);
        $failUpload->assertStatus(422)
            ->assertJsonValidationErrors(['file_path']);

        // 3. Update thumbnail via PATCH
        $newFile = UploadedFile::fake()->image('solo-leveling-v2.png', 600, 800);
        $updateRes = $this->withToken($creatorToken)->patch("/api/creator/media/{$mediaId}", [
            'rating' => 9.0,
            'file_path' => $newFile,
        ], ['Accept' => 'application/json']);

        $updateRes->assertStatus(200)
            ->assertJsonPath('data.rating', 9);

        $newFilePath = $updateRes->json('data.file_path');
        Storage::disk('public')->assertMissing($filePath);
        Storage::disk('public')->assertExists($newFilePath);

        // 4. Delete media juga menghapus file dari storage
        $deleteRes = $this->withToken($creatorToken)->deleteJson("/api/creator/media/{$mediaId}");
        $deleteRes->assertStatus(200);
        Storage::disk('public')->assertMissing($newFilePath);

        // 5. Creator stats endpoint returns aggregate statistics
        $statsRes = $this->withToken($creatorToken)->getJson('/api/creator/stats');
        $statsRes->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    'total_media',
                    'avg_rating',
                    'with_cover_count',
                    'by_tipe' => ['Anime', 'Drama', 'Manga', 'Light Novel'],
                ],
            ]);
    }

    public function test_authenticated_user_can_update_profile_without_escalating_role(): void
    {
        /** @var User $user */
        $user = User::where('email', 'rizqi@student.umm.ac.id')->firstOrFail();
        $token = $this->jwtLogin($user);

        $res = $this->withToken($token)->patchJson('/api/auth/profile', [
            'name' => 'Rizqi Maulana Updated',
            'role' => 'creator',
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('user.name', 'Rizqi Maulana Updated')
            ->assertJsonPath('user.role', 'user');
    }
}
