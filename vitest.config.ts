import { defineConfig } from 'vitest/config';

/** Kept apart from vite.config.js so the tests never load the Laravel plugin. */
export default defineConfig({
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'node',
    },
});
