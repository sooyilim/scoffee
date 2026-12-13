<?php

namespace App\Http\Controllers;

use App\Support\FlavourCatalogue;
use Illuminate\View\View;

class ExperienceController extends Controller
{
    /**
     * Render the walkthrough's first frame, opened on a flavour when the address names one.
     */
    public function __invoke(FlavourCatalogue $catalogue, ?string $flavour = null): View
    {
        return view('experience', [
            'flavour' => $flavour === null ? null : ($catalogue->find($flavour) ?? abort(404)),
            'flavours' => $catalogue->all(),
            'baseIngredients' => $catalogue->baseIngredients(),
            'minimumOrderNote' => $catalogue->minimumOrderNote(),
        ]);
    }
}
