import data from '../data/shop.json';

export interface ShopDetails {
    minimumOrderNote: string;
    /** The fewest scones an order can have; the note above says the same in words. */
    minimumScones: number;
    /** Written before amounts on the order's receipt and in its message; the menu's prices stand without it. */
    currency: string;
    /** The handle comes from the logo artwork. */
    instagram: { handle: string; url: string };
    /** The shop's Facebook page, by its page name. */
    facebook: { name: string; url: string };
    /** The number orders go to, as digits with the country code (wa.me links want it so), and as it is written for people. */
    whatsapp: { number: string; label: string } | null;
    // TODO(placeholder): null until the address and opening hours are confirmed.
    address: string | null;
    hours: string | null;
}

/** What the "Find us" panel shows. Laravel reads the same file for the no-JavaScript menu. */
export const SHOP: ShopDetails = data;
