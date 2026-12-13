<?php

namespace App\Http\Controllers;

use App\Support\FlavourCatalogue;
use Illuminate\View\View;

class HomeController extends Controller
{
    /**
     * Render the scrolling home page: the family's story, the kitchen, the menu with its order receipt, and the way into the walkthrough.
     */
    public function __invoke(FlavourCatalogue $catalogue): View
    {
        return view('home', [
            'flavours' => $catalogue->all(),
            'minimumOrderNote' => $catalogue->minimumOrderNote(),
            'minimumScones' => $catalogue->minimumScones(),
            'currency' => $catalogue->currency(),
            'whatsappNumber' => $catalogue->whatsappNumber(),
            'instagram' => $catalogue->instagram(),
            'facebook' => $catalogue->facebook(),
        ]);
    }
}
