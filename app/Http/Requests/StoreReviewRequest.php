<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth('api')->check();
    }

    /**
     * Bersihkan spasi di awal dan akhir sebelum validasi, sehingga input yang
     * hanya berisi spasi menjadi string kosong dan otomatis ditolak backend.
     */
    protected function prepareForValidation(): void
    {
        if ($this->has('content') && is_string($this->input('content'))) {
            $this->merge([
                'content' => trim($this->input('content')),
            ]);
        }
    }

    /**
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'content' => 'required|string|min:10|max:500',
        ];
    }

    /**
     * Pesan validasi berbahasa Indonesia yang jelas.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'content.required' => 'Isi ulasan wajib diisi dan tidak boleh hanya berupa spasi.',
            'content.string' => 'Isi ulasan harus berupa teks.',
            'content.min' => 'Isi ulasan minimal terdiri dari 10 karakter.',
            'content.max' => 'Isi ulasan maksimal terdiri dari 500 karakter.',
        ];
    }
}
