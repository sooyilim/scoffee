<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * Fake Vite so rendering a page does not depend on built assets or a running dev server.
     */
    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }
}
