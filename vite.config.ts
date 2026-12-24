import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// `vite build --mode preview` gera um único HTML com dados de exemplo (sem PWA).
export default defineConfig(({ mode }) => {
  const preview = mode === 'preview';
  return {
    base: './',
    server: { hmr: !process.env.NO_HMR },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    define: { __PREVIEW__: JSON.stringify(preview) },
    build: { outDir: preview ? 'dist-preview' : 'dist', chunkSizeWarningLimit: 900 },
    plugins: [
      react(),
      preview
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
            workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], navigateFallback: 'index.html', importScripts: ['sw-avisos.js'] },
            manifest: {
              id: './', name: 'Norte', short_name: 'Norte', lang: 'pt-BR',
              description: 'Agenda, tarefas, notas, hábitos e finanças num lugar só.',
              start_url: './', scope: './', display: 'standalone',
              background_color: '#2b3bd1', theme_color: '#2b3bd1',
              categories: ['productivity', 'lifestyle'],
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
              shortcuts: [
                { name: 'Agenda', url: './#agenda' },
                { name: 'Tarefas', url: './#tarefas' },
                { name: 'Notas', url: './#notas' },
                { name: 'Finanças', url: './#financas' },
              ],
            },
          }),
    ],
  };
});
