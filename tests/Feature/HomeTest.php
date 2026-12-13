<?php

use App\Support\FlavourCatalogue;
use Mockery\MockInterface;

beforeEach(function () {
    // The page must render without a Vite build or a running dev server.
    $this->withoutVite();
});

test('the home page has its own title, canonical address and share image', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSee('<title>scoffee | Handmade scones &amp; coffee</title>', false);
    $response->assertSee('<link rel="canonical" href="'.url('/home').'">', false);
    $response->assertSee('<meta property="og:image" content="'.url('/images/hero/finished-scone.jpg').'">', false);
});

test('the kitchen follows the about book, talks about what goes in and how it is made, then hands over to the menu while the oven is hidden', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<section id="about"',
        '<section id="story" class="making"',
        '<h3 class="making__title">Good things don&#039;t need much.</h3>',
        '<h3 class="making__title">A little homemade in every bite.</h3>',
        '<section id="menu"',
    ], false);
    $response->assertDontSee('<section id="oven"', false);
    $response->assertDontSee('/videos/home/oven-bake.mp4', false);
});

test('the home page lists the flavours in the menu\'s order, with Lemon Coffee beside Earl Grey, the cards leading nowhere else', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<h3 class="flavour-card__name">Classic</h3>',
        '<h3 class="flavour-card__name">Cranberry</h3>',
        '<h3 class="flavour-card__name">Raisin</h3>',
        '<h3 class="flavour-card__name">Oreo</h3>',
        '<h3 class="flavour-card__name">Earl Grey</h3>',
        '<h3 class="flavour-card__name">Lemon Coffee</h3>',
        '<h3 class="flavour-card__name">Matcha<br>Cream Cheese</h3>',
        '<h3 class="flavour-card__name">Chocolate<br>Cream Cheese</h3>',
    ], false);
    $response->assertDontSee('class="flavour-card__name"><a', false);
});

test('a flavour card shows its price without a currency, or says the price is still to be confirmed', function () {
    $flavours = app(FlavourCatalogue::class)->all();
    $flavours[0]['price'] = '4.5';
    $flavours[1]['price'] = null;
    $this->partialMock(FlavourCatalogue::class, fn (MockInterface $mock) => $mock->shouldReceive('all')->andReturn($flavours));

    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<p class="flavour-card__price">4.5</p>',
        '<p class="flavour-card__price is-placeholder"><span aria-hidden="true">0.00</span><span class="visually-hidden">Price to be confirmed</span></p>',
    ], false);
});

test('checkout in the header leads to the order receipt beside the menu', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<a class="button button--small" href="#order">Checkout</a>',
        '<section id="menu"',
        '<aside id="order" class="receipt"',
    ], false);
});

test('only a flavour with a price can be added to the order, which carries its name and price', function () {
    $flavours = app(FlavourCatalogue::class)->all();
    $flavours[0]['price'] = '4.5';
    $flavours[1]['price'] = null;
    $this->partialMock(FlavourCatalogue::class, fn (MockInterface $mock) => $mock->shouldReceive('all')->andReturn($flavours));

    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSee('data-order-flavour="classic" data-order-name="Classic" data-order-price="4.5"', false);
    $response->assertDontSee('data-order-flavour="cranberry"', false);
});

test('the receipt is set up with the shop\'s minimum and currency, and sends the order to its WhatsApp number', function () {
    $this->partialMock(FlavourCatalogue::class, fn (MockInterface $mock) => $mock->shouldReceive('whatsappNumber')->andReturn('60123456789'));

    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSee('data-receipt data-minimum="2" data-currency="RM" data-whatsapp="60123456789"', false);
    $response->assertSee('<a class="receipt__send" href="https://wa.me/60123456789"', false);
    $response->assertDontSee('no shop number yet', false);
});

test('the receipt ends with the shop\'s Instagram and Facebook, each opening in a new tab', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<p class="receipt__thanks">Thank you!</p>',
        '<a class="receipt__social" href="https://www.instagram.com/scoffee.ch/" target="_blank" rel="noopener"><span>Instagram</span><span class="receipt__handle">@scoffee.ch</span></a>',
        '<a class="receipt__social" href="https://www.facebook.com/Scoffee.ch" target="_blank" rel="noopener"><span>Facebook</span><span class="receipt__handle">Scoffee.ch</span></a>',
    ], false);
});

test('the receipt opens WhatsApp\'s own picker, marked as a placeholder, until the shop has a number', function () {
    $this->partialMock(FlavourCatalogue::class, fn (MockInterface $mock) => $mock->shouldReceive('whatsappNumber')->andReturn(null));

    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSee('<a class="receipt__send" href="https://wa.me/"', false);
    $response->assertSee('no shop number yet: WhatsApp asks who to send it to', false);
});

test('the about book comes straight after the hero, opens on the family story and ends on the family dream', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSeeInOrder([
        '<a href="#about">About us</a>',
        '<section class="hero"',
        '<section id="about"',
        '<h2 id="about-title" class="visually-hidden">About us</h2>',
        '<article class="book-page book-page--photo-top book-page--photo-start" data-book-page data-page-label="1"',
        '<h3 class="book-page__title">Where we begin</h3>',
        '<h3 class="book-page__title">Mum&#039;s little kitchen</h3>',
        '<h3 class="book-page__title">A better kind of bake</h3>',
        '<h3 class="book-page__title">Dad&#039;s coffee corner</h3>',
        '<h3 class="book-page__title">The perfect pair</h3>',
        '<h3 class="book-page__title">Why scoffee?</h3>',
        '<h3 class="book-page__title">A dream to share</h3>',
        '<section id="story"',
    ], false);
    $response->assertDontSee('Your little escape.');
    $response->assertDontSee('book-page__stamp');
});

test('the café section is the walk to the door, which leads into the walkthrough', function () {
    $response = $this->get('/home');

    $response->assertOk();
    $response->assertSee('<a class="button button--light" href="'.url('/').'" data-door-open>Open the door</a>', false);
    $response->assertDontSee('data-arch');
    $response->assertDontSee('data-visit-video');
});
