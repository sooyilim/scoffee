import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import { google } from 'laravel-vite-plugin/fonts';
import react from '@vitejs/plugin-react';

/** Metric-matched fallbacks need the optional "fontaine" package, which is not installed. */
const FONT_DEFAULTS = { optimizedFallbacks: false };

export default defineConfig({
    build: {
        // three.js ships as its own chunk and is only fetched when the cabinet appears.
        chunkSizeWarningLimit: 600,
    },
    plugins: [
        laravel({
            input: ['src/styles/experience.css', 'src/main.tsx', 'src/styles/home.css', 'src/home.ts'],
            refresh: true,
            // TODO(placeholder): stand-in typefaces until the brand's own are confirmed.
            // Fetched from Google Fonts at build time and self-hosted. Only the
            // face on the first frame is preloaded.
            fonts: [
                google('Fraunces', { ...FONT_DEFAULTS, weights: [600, 700], fallbacks: ['Georgia', 'serif'] }),
                google('Courier Prime', { ...FONT_DEFAULTS, weights: [400, 700], fallbacks: ['Courier New', 'monospace'], preload: false }),
                google('Inter', { ...FONT_DEFAULTS, weights: [400, 500], fallbacks: ['system-ui', 'sans-serif'], preload: false }),
                // The home page's type: a Garamond, its italic for titles.
                google('EB Garamond', { ...FONT_DEFAULTS, weights: [400, 500], styles: ['normal', 'italic'], fallbacks: ['Garamond', 'Georgia', 'serif'], preload: false }),
                // The home page's headlines: a tight, bold newspaper serif, the nearest free face to the owner's reference (22 Nov).
                google('Newsreader', { ...FONT_DEFAULTS, weights: [600], fallbacks: ['Georgia', 'serif'], preload: false }),
                // The handwriting in the About book (owner's pick, 23 Nov; it has one weight). Only its Latin letters are fetched.
                google('Nanum Pen Script', { ...FONT_DEFAULTS, weights: [400], fallbacks: ['Bradley Hand', 'cursive'], preload: false }),
            ],
        }),
        react(),
    ],
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
