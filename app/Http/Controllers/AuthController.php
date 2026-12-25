<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Requests\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AuthController extends Controller
{
    /**
     * Mendaftarkan pengguna baru dengan role default 'user'.
     * Role tidak diambil dari request untuk mencegah privilege escalation.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => $request->password,
        ]);

        // Refresh agar kolom default database ('role' => 'user') ikut terbaca
        $user->refresh();

        return response()->json([
            'message' => 'User registered successfully',
            'user' => new UserResource($user),
        ], 201);
    }

    /**
     * Autentikasi pengguna menggunakan guard 'api' (JWT) dan mengembalikan token.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password');

        $token = auth('api')->attempt($credentials);

        if (!$token) {
            return response()->json([
                'message' => 'Invalid email or password',
            ], 401);
        }

        return response()->json([
            'message' => 'Login successfully',
            'user' => new UserResource(auth('api')->user()),
            'token' => $token,
        ], 200);
    }

    /**
     * Mengambil profil pengguna yang sedang terautentikasi beserta ringkasan jumlah koleksi.
     */
    public function me(): JsonResponse
    {
        /** @var User $user */
        $user = auth('api')->user();
        $user->loadCount(['media', 'createdMedia']);

        return response()->json([
            'user' => new UserResource($user),
        ], 200);
    }

    /**
     * Memperbarui profil pengguna yang sedang login (nama, email, password).
     * Role tidak dapat diubah melalui endpoint ini.
     */
    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = auth('api')->user();
        $validated = $request->validated();

        if (array_key_exists('name', $validated)) {
            $user->name = $validated['name'];
        }
        if (array_key_exists('email', $validated)) {
            $user->email = $validated['email'];
        }
        if (!empty($validated['password'])) {
            $user->password = $validated['password'];
        }

        $user->save();
        $user->loadCount(['media', 'createdMedia']);

        return response()->json([
            'message' => 'Profil berhasil diperbarui',
            'user' => new UserResource($user),
        ], 200);
    }

    /**
     * Melakukan logout dan memasukkan token JWT ke blacklist agar tidak dapat dipakai lagi.
     */
    public function logout(): JsonResponse
    {
        auth('api')->logout();

        return response()->json([
            'message' => 'Successfully logged out',
        ], 200);
    }
}
