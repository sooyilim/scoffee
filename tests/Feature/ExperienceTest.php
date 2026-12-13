<?php

beforeEach(function () {
    // The page must render without a Vite build or a running dev server.
    $this->withoutVite();
});

test('the walkthrough renders the mount point with the storefront as its first frame', function () {
    $response = $this->get('/');

    $response->assertOk();
    $response->assertSee('<h1 class="visually-hidden">scoffee, handmade scones and coffee</h1>', false);
    $response->assertSeeInOrder([
        '<div id="experience" class="experience" data-flavour="">',
        '<div class="server-frame">',
        '<img class="server-frame__still" src="/experience/stills/exterior.jpg" width="1920" height="1080" alt="The Scoffee storefront: a wooden door under flowering orange vines, an open window into the café, and stools and bistro tables on the pavement." fetchpriority="high">',
    ], false);
    $response->assertDontSee('server-frame__card', false);
});

test('the walkthrough uses the site title and description and shares the storefront', function () {
    $response = $this->get('/');

    $response->assertOk();
    $response->assertSee('<title>scoffee | Handmade scones &amp; coffee</title>', false);
    $response->assertSee('<meta name="description" content="scoffee makes handmade scones and coffee. Handmade bakes, honest ingredients, baked fresh daily.">', false);
    $response->assertSee('<link rel="canonical" href="'.url('/').'">', false);
    $response->assertSee('<meta property="og:title" content="scoffee | Handmade scones &amp; coffee">', false);
    $response->assertSee('<meta property="og:url" content="'.url('/').'">', false);
    $response->assertSee('<meta property="og:image" content="'.url('/experience/stills/exterior.jpg').'">', false);
    $response->assertSee('<link rel="preload" as="image" href="/experience/stills/exterior.jpg" fetchpriority="high">', false);
});

test('the walkthrough lists the eight flavours in the brief\'s order, with the minimum order, for visitors without JavaScript', function () {
    $response = $this->get('/');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<noscript>',
        '<a href="'.url('/flavours/classic').'">Classic</a>',
        '<a href="'.url('/flavours/cranberry').'">Cranberry</a>',
        '<a href="'.url('/flavours/raisin').'">Raisin</a>',
        '<a href="'.url('/flavours/oreo').'">Oreo</a>',
        '<a href="'.url('/flavours/earl-grey').'">Earl Grey</a>',
        '<a href="'.url('/flavours/matcha-cream-cheese').'">Matcha Cream Cheese</a>',
        '<a href="'.url('/flavours/chocolate-cream-cheese').'">Chocolate Cream Cheese</a>',
        '<a href="'.url('/flavours/lemon-coffee').'">Lemon Coffee</a>',
        '<p class="noscript-menu__note">Kindly note: We have a 2 scone minimum per order to ensure quality packing &amp; consistency.</p>',
        '</noscript>',
    ], false);
});

test('the no-JavaScript menu lists each flavour\'s own ingredients before the base dough', function () {
    $response = $this->get('/');

    $response->assertOk();
    $response->assertSeeInOrder([
        'What goes in: flour, baking powder, sugar, salt, whipping cream, Anchor butter, egg</p>',
        'What goes in: Earl Grey tea, flour, baking powder, sugar, salt, whipping cream, Anchor butter, egg</p>',
        'What goes in: lemon, coffee, flour, baking powder, sugar, salt, whipping cream, Anchor butter, egg</p>',
    ], false);
});

test('a flavour page has its own title, description, canonical address and share tags', function () {
    $response = $this->get('/flavours/earl-grey');

    $response->assertOk();
    $response->assertSee('<title>Earl Grey scone | scoffee</title>', false);
    $response->assertSee('<meta name="description" content="Tender, crumbly, and flaky with a delicate note of earl grey tea">', false);
    $response->assertSee('<link rel="canonical" href="'.url('/flavours/earl-grey').'">', false);
    $response->assertSee('<meta property="og:title" content="Earl Grey scone | scoffee">', false);
    $response->assertSee('<meta property="og:description" content="Tender, crumbly, and flaky with a delicate note of earl grey tea">', false);
    $response->assertSee('<meta property="og:url" content="'.url('/flavours/earl-grey').'">', false);
    $response->assertSee('<meta property="og:image" content="'.url('/experience/photos/earl-grey.jpg').'">', false);
    $response->assertSee('<link rel="preload" as="image" href="/experience/stills/cabinet.jpg" fetchpriority="high">', false);
});

test('a flavour page opens on the cabinet with that flavour\'s card', function () {
    $response = $this->get('/flavours/earl-grey');

    $response->assertOk();
    $response->assertSee('<h1 class="visually-hidden">Earl Grey scone at scoffee</h1>', false);
    $response->assertSeeInOrder([
        '<div id="experience" class="experience" data-flavour="earl-grey">',
        '<div class="server-frame server-frame--flavour">',
        '<img class="server-frame__still" src="/experience/stills/cabinet.jpg" width="1672" height="941" alt="" fetchpriority="high">',
        '<p class="server-frame__name">Earl Grey</p>',
        '<p class="server-frame__description">Tender, crumbly, and flaky with a delicate note of earl grey tea</p>',
    ], false);
    $response->assertDontSee('/experience/stills/exterior.jpg', false);
});

test('an unknown flavour returns 404', function () {
    $response = $this->get('/flavours/pumpkin-spice');

    $response->assertNotFound();
});

test('the walkthrough never shows a price, only the home page\'s menu does', function (string $path) {
    $response = $this->get($path);

    $response->assertOk();
    $response->assertDontSee('RM', false);
    $response->assertDontSee('5.5', false);
    $response->assertDontSee('4.5', false);
})->with([
    'the walkthrough' => '/',
    'a flavour page' => '/flavours/earl-grey',
]);
