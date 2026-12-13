<?php

use App\Http\Controllers\ExperienceController;
use App\Http\Controllers\HomeController;
use App\Support\FlavourCatalogue;
use Illuminate\Support\Facades\Route;

Route::get('/', ExperienceController::class)->name('experience');

Route::get('/flavours/{flavour}', ExperienceController::class)
    ->whereIn('flavour', app(FlavourCatalogue::class)->ids())
    ->name('flavours.show');

Route::get('/home', HomeController::class)->name('home');
