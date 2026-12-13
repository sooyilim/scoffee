@php
    $pageTitle = $flavour ? $flavour['name'].' scone | scoffee' : 'scoffee | Handmade scones & coffee';
    $pageDescription = $flavour ? $flavour['description'] : 'scoffee makes handmade scones and coffee. Handmade bakes, honest ingredients, baked fresh daily.';
    $canonicalUrl = $flavour ? route('flavours.show', $flavour['id']) : route('experience');
    $shareImage = $flavour ? '/experience/photos/'.$flavour['id'].'.jpg' : '/experience/stills/exterior.jpg';
    $firstFrame = $flavour ? '/experience/stills/cabinet.jpg' : '/experience/stills/exterior.jpg';
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#1C110B">

        <title>{{ $pageTitle }}</title>
        <meta name="description" content="{{ $pageDescription }}">

        <link rel="canonical" href="{{ $canonicalUrl }}">
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="scoffee">
        <meta property="og:title" content="{{ $pageTitle }}">
        <meta property="og:description" content="{{ $pageDescription }}">
        <meta property="og:url" content="{{ $canonicalUrl }}">
        <meta property="og:image" content="{{ asset($shareImage) }}">
        <meta name="twitter:card" content="summary_large_image">

        <link rel="icon" type="image/svg+xml" href="/favicon.svg">
        <link rel="preload" as="image" href="{{ $firstFrame }}" fetchpriority="high">

        @fonts
        @viteReactRefresh
        @vite(['src/styles/experience.css', 'src/main.tsx'])
    </head>
    <body class="experience-page">
        <h1 class="visually-hidden">{{ $flavour ? $flavour['name'].' scone at scoffee' : 'scoffee, handmade scones and coffee' }}</h1>

        {{-- The first frame, painted before JavaScript loads. src/main.tsx mounts the walkthrough here and replaces it. --}}
        <div id="experience" class="experience" data-flavour="{{ $flavour['id'] ?? '' }}">
            @if ($flavour)
                <div class="server-frame server-frame--flavour">
                    <img class="server-frame__still" src="{{ $firstFrame }}" width="1672" height="941" alt="" fetchpriority="high">
                    <div class="server-frame__card">
                        <p class="server-frame__name">{{ $flavour['name'] }}</p>
                        <p class="server-frame__description">{{ $flavour['description'] }}</p>
                    </div>
                </div>
            @else
                <div class="server-frame">
                    <img class="server-frame__still" src="{{ $firstFrame }}" width="1920" height="1080" alt="The Scoffee storefront: a wooden door under flowering orange vines, an open window into the café, and stools and bistro tables on the pavement." fetchpriority="high">
                </div>
            @endif
        </div>

        <noscript>
            <section class="noscript-menu" aria-labelledby="noscript-menu-title">
                <h2 id="noscript-menu-title">Our scones</h2>
                <ol class="noscript-menu__list">
                    @foreach ($flavours as $menuFlavour)
                        <li>
                            <h3><a href="{{ route('flavours.show', $menuFlavour['id']) }}">{{ $menuFlavour['name'] }}</a></h3>
                            <p>{{ $menuFlavour['description'] }}</p>
                            <p class="noscript-menu__ingredients">What goes in: {{ collect($menuFlavour['extraIngredients'])->concat($baseIngredients)->pluck('name')->join(', ') }}</p>
                        </li>
                    @endforeach
                </ol>
                <p class="noscript-menu__note">{{ $minimumOrderNote }}</p>
            </section>
        </noscript>
    </body>
</html>
