<?php

namespace App\Support;

use Illuminate\Container\Attributes\Singleton;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\File;

/**
 * The eight flavours and the shop details, read from the same JSON files the
 * browser app imports (src/config/flavours.ts and src/config/shop.ts), so the
 * server-rendered page and the walkthrough always agree. A flavour's price is
 * written as it is shown, without a currency (for example "4.5"), and is null
 * until the owner sets it. Its bag ink is the colour its paper bag on the menu
 * is printed in (owner, 22 Nov).
 *
 * @phpstan-type Ingredient array{id: string, name: string}
 * @phpstan-type Flavour array{id: string, accent: string, bagInk: string, name: string, description: string, price: string|null, extraIngredients: list<Ingredient>}
 * @phpstan-type Instagram array{handle: string, url: string}
 * @phpstan-type Facebook array{name: string, url: string}
 * @phpstan-type WhatsApp array{number: string, label: string}
 */
#[Singleton]
class FlavourCatalogue
{
    private const FLAVOURS_PATH = 'src/data/flavours.json';

    private const SHOP_PATH = 'src/data/shop.json';

    /**
     * Every flavour, in the brief's order, which is also the cabinet's order.
     *
     * @return list<Flavour>
     */
    public function all(): array
    {
        return $this->flavourData()['flavours'];
    }

    /**
     * The flavour ids, in the same order as all().
     *
     * @return list<string>
     */
    public function ids(): array
    {
        return array_column($this->all(), 'id');
    }

    /**
     * The flavour with the given id, or null when there is none.
     *
     * @return Flavour|null
     */
    public function find(string $id): ?array
    {
        return Arr::first($this->all(), fn (array $flavour): bool => $flavour['id'] === $id);
    }

    /**
     * The dough every flavour starts from.
     *
     * @return list<Ingredient>
     */
    public function baseIngredients(): array
    {
        return $this->flavourData()['baseIngredients'];
    }

    /**
     * The note about the minimum order, shown with the menu.
     */
    public function minimumOrderNote(): string
    {
        return $this->shopData()['minimumOrderNote'];
    }

    /**
     * The fewest scones an order can have, as the minimum order note says.
     */
    public function minimumScones(): int
    {
        return $this->shopData()['minimumScones'];
    }

    /**
     * The currency written before amounts on the order's receipt (the menu's
     * prices stand without it).
     */
    public function currency(): string
    {
        return $this->shopData()['currency'];
    }

    /**
     * The WhatsApp number orders are sent to, as digits with the country code
     * (the form wa.me links take), or null when there is none.
     */
    public function whatsappNumber(): ?string
    {
        return $this->shopData()['whatsapp']['number'] ?? null;
    }

    /**
     * The shop's Instagram account.
     *
     * @return Instagram
     */
    public function instagram(): array
    {
        return $this->shopData()['instagram'];
    }

    /**
     * The shop's Facebook page.
     *
     * @return Facebook
     */
    public function facebook(): array
    {
        return $this->shopData()['facebook'];
    }

    /**
     * @return array{baseIngredients: list<Ingredient>, flavours: list<Flavour>}
     */
    private function flavourData(): array
    {
        return once(fn (): array => File::json(base_path(self::FLAVOURS_PATH), JSON_THROW_ON_ERROR));
    }

    /**
     * @return array{minimumOrderNote: string, minimumScones: int, currency: string, instagram: Instagram, facebook: Facebook, whatsapp: WhatsApp|null}
     */
    private function shopData(): array
    {
        return once(fn (): array => File::json(base_path(self::SHOP_PATH), JSON_THROW_ON_ERROR));
    }
}
