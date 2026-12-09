import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import wasm from 'vite-plugin-wasm';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), wasm()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
