<?php

test('the application returns a successful response', function () {
    // The page must render without a Vite build or a running dev server.
    $this->withoutVite();

    $response = $this->get('/');

    $response->assertStatus(200);
});
