<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_books_web_page_displays_media_list(): void
    {
        $this->seed();

        $response = $this->get('/books');

        $response->assertStatus(200)
            ->assertSee('Daftar Katalog FlipPlay')
            ->assertSee('Attack on Titan')
            ->assertSee('One Piece');
    }
}
