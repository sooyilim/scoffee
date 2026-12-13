@php
    $pageTitle = 'scoffee | Handmade scones & coffee';
    $pageDescription = 'scoffee makes handmade scones and coffee. Handmade bakes, honest ingredients, baked fresh daily.';

    $flavoursById = collect($flavours)->keyBy('id');

    // The menu's order: the cabinet's, but with Lemon Coffee moved up beside Earl Grey, so the two cream cheese scones
    // share the last row (owner, 23 Nov). A flavour missing from the list goes at the end.
    $menuRank = array_flip(['classic', 'cranberry', 'raisin', 'oreo', 'earl-grey', 'lemon-coffee', 'matcha-cream-cheese', 'chocolate-cream-cheese']);
    $menuFlavours = collect($flavours)->sortBy(fn (array $flavour): int => $menuRank[$flavour['id']] ?? PHP_INT_MAX)->values();

    // TODO(hidden): the oven section is left out for now (owner, 23 Nov). Set to true to bring it back between the kitchen and the menu.
    $showOven = false;

    // The eight scones in the hero photo, as it arranges them: four on top, four below.
    $heroScones = ['oreo', 'raisin', 'earl-grey', 'lemon-coffee', 'chocolate-cream-cheese', 'matcha-cream-cheese', 'classic', 'cranberry'];

    // The owner's words (22 Nov). Not steps: what the kitchen cares about.
    $makingChapters = [
        'pour' => [
            'eyebrow' => 'Honest ingredients',
            'title' => "Good things don't need much.",
            'body' => 'Good flour, real butter, fresh cream and eggs. We keep our recipe simple, our sweetness gentle, and every batch homemade.',
        ],
        'mix' => [
            'eyebrow' => 'Made with care',
            'title' => 'A little homemade in every bite.',
            'body' => 'We keep the process simple and make every batch ourselves.',
        ],
    ];

    // TODO(copy): from the owner's ChatGPT draft (version 1), 20 Nov; the owner confirms it.
    // TODO(placeholder): each photo arrives as public/images/about/{id}.jpg (4:3, landscape). Set 'photo' to that path; 'photoDescription' becomes its alt text.
    $aboutPages = [
        [
            'id' => 'begin',
            'title' => 'Where we begin',
            'note' => "We are a small family from Cameron Highlands. scoffee began with the simple things we enjoy most: Mum's baking, Dad's coffee, and time together at home.",
            'photo' => null,
            'photoDescription' => 'A quiet kitchen corner with coffee cups and a plate of bakes',
        ],
        [
            'id' => 'mum',
            'title' => "Mum's little kitchen",
            'note' => 'Mum loves baking and is always trying something new. From scones and bagels to cookies, muffins and Basque cheesecake, her kitchen is rarely quiet.',
            'photo' => null,
            'photoDescription' => "Mum's hands mixing dough or shaping scones",
        ],
        [
            'id' => 'ingredients',
            'title' => 'A better kind of bake',
            'note' => 'She chooses good-quality ingredients, keeps the sugar low, and believes in simple, honest baking. Every bake is made with care, just the way we enjoy it at home.',
            'photo' => null,
            'photoDescription' => 'Flour, butter, eggs and finished scones, arranged naturally',
        ],
        [
            'id' => 'dad',
            'title' => "Dad's coffee corner",
            'note' => "Dad loves coffee. He enjoys buying different beans, learning about them, and making pour-over coffee for us at home. It's his own quiet little ritual.",
            'photo' => null,
            'photoDescription' => "Dad's hand pouring water over the coffee grounds",
        ],
        [
            'id' => 'pair',
            'title' => 'The perfect pair',
            'note' => "Our favourite moment is a cup of Dad's coffee with one of Mum's bakes. We see Mum as a master baker, and Dad has his own quiet passion. Together, they are the perfect pair.",
            'photo' => null,
            'photoDescription' => "A fresh coffee beside one of Mum's scones",
        ],
        [
            'id' => 'bobo',
            'title' => 'Why scoffee?',
            'note' => 'scoffee is scone + coffee, just like Mum and Dad. The little rabbit on our logo is Bobo, a pet rabbit we once had. We wanted everything we love in one place.',
            'photo' => null,
            'photoDescription' => 'Bobo, or the scoffee logo on a box',
        ],
        [
            'id' => 'dream',
            'title' => 'A dream to share',
            'note' => 'Opening a little café has always been our small dream. We hope to cherish each moment, pass the love on, and welcome you to be part of our little journey. Your support means a lot to us.',
            'photo' => null,
            'photoDescription' => 'The café counter, with coffee and fresh bakes',
        ],
    ];

    // Where each page's snapshot is taped in, as if stuck down by hand: high, low or between the title and the note, to one side or the other, at its own lean and size. Facing pages, and pages in a row on a phone, never match. Starts over if pages are added.
    // 'nudges' move the photo, the title and the note from there, as [x, y] in shares of the page's width (cqi): where the owner dragged them (22 Nov).
    $snapshotPlaces = [
        ['row' => 'top', 'side' => 'start', 'tilt' => '-2.4deg', 'width' => '80%', 'nudges' => ['snapshot' => [7.3, 13.8], 'title' => [2.1, 21.6], 'note' => [2.1, 21.5]]],
        ['row' => 'low', 'side' => 'end', 'tilt' => '2deg', 'width' => '74%', 'nudges' => ['snapshot' => [-18.4, -20.8], 'title' => [-1.4, 10.6], 'note' => [-1.4, 11.5]]],
        ['row' => 'mid', 'side' => 'end', 'tilt' => '1.6deg', 'width' => '70%', 'nudges' => ['snapshot' => [-15.6, 2.3], 'title' => [0, 0], 'note' => [0.4, 4.5]]],
        ['row' => 'top', 'side' => 'start', 'tilt' => '-1.4deg', 'width' => '76%', 'nudges' => ['snapshot' => [-0.9, 21.7], 'title' => [36.2, -59.8], 'note' => [1.1, 10.4]]],
        ['row' => 'low', 'side' => 'start', 'tilt' => '-2deg', 'width' => '72%', 'nudges' => ['snapshot' => [11.9, -13.4], 'title' => [2.6, 20.7], 'note' => [2.7, 24]]],
        ['row' => 'top', 'side' => 'end', 'tilt' => '2.6deg', 'width' => '78%', 'nudges' => ['snapshot' => [-11.6, 19.1], 'title' => [-2, 28.4], 'note' => [-0.8, 30.9]]],
        ['row' => 'mid', 'side' => 'start', 'tilt' => '-1.2deg', 'width' => '68%', 'nudges' => ['snapshot' => [30.9, -17.4], 'title' => [0.8, 69.4], 'note' => [0.5, 3.4]]],
    ];
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#ECE4E0">

        <title>{{ $pageTitle }}</title>
        <meta name="description" content="{{ $pageDescription }}">

        <link rel="canonical" href="{{ route('home') }}">
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="scoffee">
        <meta property="og:title" content="{{ $pageTitle }}">
        <meta property="og:description" content="{{ $pageDescription }}">
        <meta property="og:url" content="{{ route('home') }}">
        <meta property="og:image" content="{{ asset('/images/hero/finished-scone.jpg') }}">
        <meta name="twitter:card" content="summary_large_image">

        <link rel="icon" type="image/svg+xml" href="/favicon.svg">

        @fonts
        @vite(['src/styles/home.css', 'src/home.ts'])
    </head>
    <body class="home-page">
        <a class="skip-link" href="#main">Skip to content</a>

        {{-- Flat over the top of the hero; once the page scrolls it gathers into a glass pill just wide enough for what it holds, dark over the dark sections, with a glass marker gliding to the part of the page in view (src/home.ts). --}}
        <header class="site-header" data-site-header>
            <a class="site-header__brand" href="{{ route('home') }}">
                <img class="site-header__logo" src="/images/logo-lockup.png" width="360" height="320" alt="scoffee">
                <img class="site-header__logo site-header__logo--light" src="/images/logo-lockup-cream.png" width="360" height="320" alt="">
            </a>

            <nav class="site-header__nav" aria-label="Main">
                <span class="site-header__marker" aria-hidden="true" data-nav-marker></span>
                <a href="#about">About us</a>
                <a href="#story">How it's made</a>
                <a href="#menu">Flavours</a>
                <a href="#visit">The café</a>
            </nav>

            <a class="button button--small" href="#order">Checkout</a>
        </header>

        <main id="main">
            <section class="hero" aria-labelledby="hero-title">
                <div class="hero__text">
                    <p class="label">The scoffee collection</p>
                    <h1 id="hero-title" class="hero__title">
                        <span class="hero__line">A little bake,</span>
                        <span class="hero__line">a little coffee.</span>
                    </h1>
                    <p class="lede">Homemade, thoughtfully made, and best enjoyed with a cup of coffee.</p>
                    <div class="hero__actions">
                        <a class="button" href="{{ $instagram['url'] }}" target="_blank" rel="noopener">Order on Instagram</a>
                        <a class="button button--outline" href="#menu">See the flavours</a>
                    </div>
                </div>

                {{-- The owner's studio photo (resources/source/design-v4/hero-studio-scones.png), its backdrop carried out past the edges so it can fill any screen; upright screens get a tall cut with the scones below the words. --}}
                <picture class="hero__photo">
                    <source media="(max-aspect-ratio: 1/1)" srcset="/images/home/hero-scones-phone-800.webp 800w, /images/home/hero-scones-phone-1380.webp 1380w" sizes="100vw" width="1380" height="3710">
                    <img src="/images/home/hero-scones-1600.webp" srcset="/images/home/hero-scones-1600.webp 1600w, /images/home/hero-scones-2782.webp 2782w" sizes="100vw" width="2782" height="3170" alt="One of each of the eight scones: {{ collect($heroScones)->map(fn ($id) => $flavoursById[$id]['name'])->join(', ', ' and ') }}" fetchpriority="high" decoding="async">
                </picture>

                <a class="hero__scroll" href="#about">
                    <span class="hero__scroll-line" aria-hidden="true"></span>
                    <span class="label">Scroll</span>
                </a>
            </section>

            {{-- The about book holds still while the kitchen is pulled up over it. --}}
            <div class="home-stack">
                {{-- An open book of the family's story, on a deep brown ground the hero fades into. Without JavaScript the pages line up as cards; src/aboutBook.ts turns them into leaves. --}}
                <section id="about" class="about" aria-labelledby="about-title" data-about data-header-tone="dark">
                    <h2 id="about-title" class="visually-hidden">About us</h2>

                    <div class="book" data-book>
                        <div class="book__pages" data-book-pages>
                            @foreach ($aboutPages as $page)
                                @php($place = $snapshotPlaces[$loop->index % count($snapshotPlaces)])
                                <article class="book-page book-page--photo-{{ $place['row'] }} book-page--photo-{{ $place['side'] }}" data-book-page data-page-label="{{ $loop->iteration }}" style="--tilt: {{ $place['tilt'] }}; --snapshot-w: {{ $place['width'] }};@foreach ($place['nudges'] as $part => [$x, $y]) --{{ $part }}-x: {{ $x }}cqi; --{{ $part }}-y: {{ $y }}cqi;@endforeach">
                                    <figure class="book-page__snapshot">
                                        <div class="book-page__photo">
                                            @if ($page['photo'])
                                                <img src="{{ $page['photo'] }}" width="1600" height="1200" alt="{{ $page['photoDescription'] }}" loading="lazy" decoding="async">
                                            @else
                                                <span class="placeholder-stamp"><span class="placeholder-stamp__kind">Placeholder</span> · photo: {{ $page['photoDescription'] }}</span>
                                            @endif
                                        </div>
                                    </figure>
                                    <h3 class="book-page__title">{{ $page['title'] }}</h3>
                                    <p class="book-page__note">{{ $page['note'] }}</p>
                                </article>
                            @endforeach
                        </div>
                    </div>

                    <div class="book-controls" data-book-controls hidden>
                        {{-- One dot for each spread, made by src/aboutBook.ts; the words are for screen readers. --}}
                        <div class="book-controls__dots" role="group" aria-label="Pages" data-book-dots></div>
                        <p class="visually-hidden" aria-live="polite" data-book-counter>Pages 1–2 of 7</p>
                    </div>
                </section>

                {{-- The kitchen: one shot of the bowl, scrubbed by the scroll (src/kitchenStory.ts). It slides up over the book with rounded corners. --}}
                <section id="story" class="making" aria-labelledby="making-title" data-making>
                    <h2 id="making-title" class="visually-hidden">How our scones are made</h2>

                    <div class="making__stage" data-making-stage>
                        <div class="making__film" data-making-film aria-hidden="true">
                            <video class="making__clip" src="/videos/home/pour.mp4" poster="/images/home/making-pour.jpg" muted playsinline preload="auto" data-making-pour></video>
                            <img class="making__clip" src="/images/home/mixer.png" width="1280" height="720" alt="" data-making-mixer>
                            <video class="making__clip" src="/videos/home/mix.mp4" muted playsinline preload="auto" data-making-mix></video>
                            <video class="making__clip" src="/videos/home/mix-loop.mp4" muted playsinline loop preload="auto" data-making-loop></video>
                        </div>

                        @foreach ($makingChapters as $id => $chapter)
                            <div class="making__copy making__copy--{{ $id }}" data-making-copy="{{ $id }}">
                                <p class="label">{{ $chapter['eyebrow'] }}</p>
                                <h3 class="making__title">{{ $chapter['title'] }}</h3>
                                <p class="making__body">{{ $chapter['body'] }}</p>
                            </div>
                        @endforeach

                        <p class="making__hint label" aria-hidden="true" data-making-hint>Scroll to explore</p>
                    </div>
                </section>
            </div>

            @if ($showOven)
            {{-- The oven, on its own on the page: it zooms out a little as it arrives, then bakes as the page scrolls (src/kitchenStory.ts). --}}
            <section id="oven" class="oven" aria-labelledby="oven-title" data-oven>
                <div class="oven__stage" data-oven-stage>
                    <div class="oven__panel" data-oven-panel>
                        <h2 id="oven-title" class="visually-hidden">Into the oven</h2>

                        <div class="oven__room">
                            <div class="oven__machine">
                                {{-- Wider where there is room (owner, 22 Nov): the same oven with the panel either side of the window drawn out. A phone keeps the original. --}}
                                <picture>
                                    <source media="(max-width: 820px)" srcset="/images/home/oven.webp" width="1471" height="1025">
                                    <img class="oven__body" src="/images/home/oven-wide.webp" width="1943" height="1025" alt="" loading="lazy" decoding="async">
                                </picture>
                                <div class="oven__window" role="img" aria-label="Scones baking in the oven, from cut dough to golden">
                                    <video src="/videos/home/oven-bake.mp4" poster="/images/home/oven-golden.jpg" muted playsinline preload="auto" aria-hidden="true" data-oven-video data-raw-poster="/images/home/oven-raw.jpg"></video>
                                </div>
                                <div class="oven__controls">
                                    <p class="oven__status"><span class="oven__dot" aria-hidden="true"></span><span data-oven-status data-baking="Baking">Golden</span></p>
                                    <p class="oven__percent" aria-hidden="true"><span data-oven-percent>100</span><small>%</small></p>
                                    <div class="oven__meter" role="progressbar" aria-label="Bake" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" data-oven-meter>
                                        <span class="oven__meter-track"><span class="oven__meter-fill"></span></span>
                                        <span class="oven__meter-ends" aria-hidden="true"><span>Raw</span><span>Golden</span></span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            @endif

            {{--
                The menu, after the owner's references (22 Nov): a plain grid like a printed drinks menu, each scone
                poking out of a paper bag on its flavour's colour, rising out of the bag under the pointer. The cards
                lead nowhere else (owner, 23 Nov). The bag and the scones are the owner's ChatGPT images
                (resources/source/menu), cut out and made smaller in public/images/home/menu; the bag's print is ours.
                The prices are the owner's printed menu (22 Nov), without a currency. Beside the menu, the order prints as a
                receipt (owner, 23 Nov): + on a card adds that flavour, and the receipt's button opens WhatsApp with the
                order typed out, so the visitor only presses send (src/receipt.ts). Without JavaScript the cards have no
                buttons and the receipt's button opens the chat empty.
            --}}
            <section id="menu" class="menu" aria-labelledby="menu-title">
                <header class="menu__head" data-reveal>
                    <h2 id="menu-title" class="display menu__title">The scone collection</h2>
                    <p>Eight flavours, one simple homemade dough, and ingredients we love.</p>
                </header>

                <div class="menu__body">
                    <ul class="menu__grid">
                        @foreach ($menuFlavours as $flavour)
                            <li class="flavour-card" style="--bag-ink: {{ $flavour['bagInk'] }}" data-reveal>
                                <div class="flavour-card__art" aria-hidden="true">
                                    {{-- The bag twice: the whole bag behind the scone, and its front again in front of it. --}}
                                    <div class="flavour-card__bag">
                                        <img class="flavour-card__bag-back" src="/images/home/menu/bag.webp" width="480" height="652" alt="" loading="lazy" decoding="async">
                                        <img class="flavour-card__scone" src="/images/home/menu/{{ $flavour['id'] }}.webp" width="400" height="410" alt="" loading="lazy" decoding="async">
                                        <img class="flavour-card__bag-front" src="/images/home/menu/bag.webp" width="480" height="652" alt="" loading="lazy" decoding="async">
                                        <span class="flavour-card__print">
                                            <span class="flavour-card__bag-logo"></span>
                                            <span class="flavour-card__bag-rule"></span>
                                            <span class="flavour-card__bag-name">{{ $flavour['name'] }}</span>
                                        </span>
                                    </div>
                                </div>
                                <div class="flavour-card__head">
                                    {{-- "… Cream Cheese" always starts its own line (owner, 23 Nov). --}}
                                    <h3 class="flavour-card__name">{!! str_replace(' Cream Cheese', '<br>Cream Cheese', e($flavour['name'])) !!}</h3>
                                    @if ($flavour['price'] !== null)
                                        <p class="flavour-card__price">{{ $flavour['price'] }}</p>
                                    @else
                                        <p class="flavour-card__price is-placeholder"><span aria-hidden="true">0.00</span><span class="visually-hidden">Price to be confirmed</span></p>
                                    @endif
                                </div>
                                <p class="flavour-card__description">{{ $flavour['description'] }}</p>
                                <div class="flavour-card__order">
                                    @if ($flavour['price'] !== null)
                                        <div class="flavour-card__order-controls" data-order-flavour="{{ $flavour['id'] }}" data-order-name="{{ $flavour['name'] }}" data-order-price="{{ $flavour['price'] }}" hidden>
                                            <button class="flavour-card__add" type="button" data-order-add>
                                                Add to order<span class="visually-hidden">: {{ $flavour['name'] }}</span>
                                                <span class="flavour-card__plus" aria-hidden="true">+</span>
                                            </button>
                                            <div class="flavour-card__stepper" role="group" aria-label="{{ $flavour['name'] }} in your order" data-order-stepper hidden>
                                                <span class="flavour-card__in-order" aria-hidden="true">In your order</span>
                                                <button class="flavour-card__step" type="button" aria-label="One less {{ $flavour['name'] }}" data-order-less>−</button>
                                                <output class="flavour-card__count" data-order-count>0</output>
                                                <button class="flavour-card__step" type="button" aria-label="One more {{ $flavour['name'] }}" data-order-more>+</button>
                                            </div>
                                        </div>
                                    @endif
                                </div>
                            </li>
                        @endforeach
                    </ul>

                    <aside id="order" class="receipt" aria-labelledby="receipt-title" data-receipt data-minimum="{{ $minimumScones }}" data-currency="{{ $currency }}" data-whatsapp="{{ $whatsappNumber }}">
                        <div class="receipt__printer">
                            <p class="receipt__status" aria-hidden="true"><span class="receipt__light"></span><span data-receipt-status>Ready</span></p>
                            <button class="receipt__clear" type="button" data-receipt-clear hidden>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>
                                <span class="visually-hidden">Start the order again</span>
                            </button>
                            <span class="receipt__slot" aria-hidden="true"></span>
                        </div>
                        <div class="receipt__feed">
                            <div class="receipt__paper" data-receipt-paper>
                                <h2 id="receipt-title" class="receipt__shop">scoffee</h2>
                                <p class="receipt__tagline">Handmade scones &amp; coffee</p>
                                <p class="receipt__row receipt__meta"><span>Your order</span><span data-receipt-number></span></p>
                                <ul class="receipt__lines" data-receipt-lines></ul>
                                <p class="receipt__empty" data-receipt-empty>No scones yet. Press + on a flavour to add it.</p>
                                <p class="receipt__row receipt__total"><span>Total</span><span data-receipt-total>{{ $currency }}0.0</span></p>
                                <p class="visually-hidden" aria-live="polite" data-receipt-summary></p>
                                <p class="receipt__hint" data-receipt-hint hidden></p>
                                <a class="receipt__send" href="{{ $whatsappNumber !== null ? 'https://wa.me/'.$whatsappNumber : 'https://wa.me/' }}" target="_blank" rel="noopener" data-receipt-send>Order on WhatsApp <span aria-hidden="true">→</span></a>
                                @if ($whatsappNumber === null)
                                    {{-- Only if src/data/shop.json loses its WhatsApp number. --}}
                                    <p class="receipt__stamp"><span class="placeholder-stamp"><span class="placeholder-stamp__kind">Placeholder</span> · no shop number yet: WhatsApp asks who to send it to</span></p>
                                @endif
                                <p class="receipt__note">{{ $minimumOrderNote }}</p>
                                <div class="receipt__barcode" aria-hidden="true"></div>
                                <p class="receipt__thanks">Thank you!</p>
                                <div class="receipt__follow">
                                    <p class="receipt__follow-title">Follow us</p>
                                    <a class="receipt__social" href="{{ $instagram['url'] }}" target="_blank" rel="noopener"><span>Instagram</span><span class="receipt__handle">{{ $instagram['handle'] }}</span></a>
                                    <a class="receipt__social" href="{{ $facebook['url'] }}" target="_blank" rel="noopener"><span>Facebook</span><span class="receipt__handle">{{ $facebook['name'] }}</span></a>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>

                <a class="order-pill" href="#order" data-order-pill hidden></a>
            </section>

            {{--
                TODO(trial): the way into the café, tried three ways (owner, 23 Nov: "inside is another world"), switched
                at the foot of the screen (src/cafeEntranceTrial.ts). Keep the one the owner picks, then remove the others,
                the switch and the html[data-entrance] rules.
                - door (A): the walk up to the shop plays along with the scroll (public/videos/home/door-walk.mp4, the
                  walkthrough's door clip with a keyframe every 3 frames) and stops at the closed door while night falls
                  round it. Pointing at the door opens it a crack; a click rings the bell, opens it, and walks on into
                  the walkthrough, which then starts inside (src/cafeEntrance.ts).
                - arch (B): an arched doorway cut into the paper, the café glowing through it, grows as the page
                  scrolls until it is the whole screen, as if walking through it.
                - now: the storefront loop and its button, as before.
                Both new ones end at night, and the footer is then the A-board on the pavement outside.
            --}}
            <section id="visit" class="visit" aria-label="The café" data-visit>
                {{-- A: the walk to the door. --}}
                <div class="door" aria-labelledby="door-title" data-door>
                    <div class="door__stage" data-header-tone="dark">
                        <div class="door__frame">
                            <video class="door__film" muted playsinline preload="none" poster="/images/home/door-closed.jpg" aria-hidden="true" data-door-film data-street-poster="/images/home/door-street.jpg">
                                <source src="/videos/home/door-walk.mp4" type="video/mp4">
                            </video>
                            <span class="door__dusk" aria-hidden="true"></span>
                            <span class="door__glow" aria-hidden="true"></span>
                            {{-- The door itself, for the pointer; the button below is the way in for everyone else. --}}
                            <a class="door__handle" href="{{ route('experience') }}" tabindex="-1" aria-hidden="true" data-door-open></a>
                        </div>
                        <span class="door__mist" aria-hidden="true"></span>

                        {{-- TODO(copy): Claude's draft, the same in A and B. --}}
                        <div class="door__copy">
                            <p class="label">The café</p>
                            <h2 id="door-title" class="display door__title">There's a little more inside.</h2>
                            <a class="button button--light" href="{{ route('experience') }}" data-door-open>Open the door</a>
                        </div>
                        <span class="door__veil" aria-hidden="true"></span>
                    </div>
                </div>

                {{-- B: the arched doorway in the paper. --}}
                <div class="arch" aria-labelledby="arch-title" data-arch>
                    <div class="arch__stage">
                        <span class="arch__spill" aria-hidden="true"></span>
                        <h2 id="arch-title" class="visually-hidden">There's a little more inside.</h2>
                        <p class="display arch__words arch__words--before" aria-hidden="true">There's a little</p>
                        <p class="display arch__words arch__words--after" aria-hidden="true">more inside.</p>
                        <a class="arch__window" href="{{ route('experience') }}" tabindex="-1" aria-hidden="true" data-header-tone="dark" data-arch-window>
                            <img class="arch__view" src="/experience/stills/doorway-v2.jpg" width="1670" height="942" alt="" loading="lazy" decoding="async">
                            <span class="arch__shade"></span>
                        </a>
                        <div class="arch__copy">
                            <p class="label">The café</p>
                            <a class="button button--light" href="{{ route('experience') }}" data-arch-open>Step inside</a>
                        </div>
                        <span class="arch__veil" aria-hidden="true"></span>
                    </div>
                </div>

                {{-- Now: the storefront, alive. --}}
                <div class="storefront" aria-labelledby="visit-title" data-header-tone="dark">
                    <video class="visit__video" muted loop playsinline preload="none" poster="/experience/stills/exterior.jpg" aria-hidden="true" data-visit-video>
                        <source src="/experience/clips/exterior-loop.mp4" type="video/mp4">
                    </video>

                    <div class="visit__content" data-reveal>
                        <p class="label">The café</p>
                        <h2 id="visit-title" class="display">Step inside scoffee</h2>
                        <p class="lede">Open the door, pick a scone from the cabinet, and look around the café.</p>
                        <a class="button button--light" href="{{ route('experience') }}">Step inside</a>
                    </div>
                </div>
            </section>
        </main>

        {{-- After the door (A) or the arch (B), the night outside, with the shop's A-board on the pavement holding the footer. --}}
        <footer class="site-footer" data-site-footer>
            <div class="site-footer__board">
                <a class="site-footer__brand" href="{{ route('home') }}">
                    <img class="site-footer__mark" src="/images/logo-mark.png" width="262" height="222" alt="">
                    <img class="site-footer__lockup" src="/images/logo-lockup-cream.png" width="360" height="320" alt="">
                    <span>scoffee</span>
                </a>
                <p>Handmade bakes · Honest ingredients · Baked fresh daily</p>
                <p class="site-footer__links">
                    <a href="{{ $instagram['url'] }}" target="_blank" rel="noopener">{{ $instagram['handle'] }}</a>
                    <a class="site-footer__facebook" href="{{ $facebook['url'] }}" target="_blank" rel="noopener">Facebook · {{ $facebook['name'] }}</a>
                </p>
                <p><span class="placeholder-stamp"><span class="placeholder-stamp__kind">Placeholder</span> · address and opening hours to be confirmed</span></p>
            </div>
        </footer>
    </body>
</html>
