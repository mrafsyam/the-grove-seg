import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 2500, modulePreload: false, rollupOptions: { input: ['index.html', 'admin.html'] } } }); // the game, and the page where the stories are set up
