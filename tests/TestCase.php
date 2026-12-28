<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * Explicit @return $this annotation so static analyzers recognize chained HTTP helpers.
     *
     * @return $this
     */
    public function withToken(string $token, string $type = 'Bearer')
    {
        return parent::withToken($token, $type);
    }
}
