import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { languages, languagePackPath } from './src/app/language-catalog.ts';

function languageAssets(desktop: boolean): Plugin {
  const paths = languages.flatMap(({ id }) => (id === 'en' ? [] : [languagePackPath(id)]));
  const readPack = (path: string) => readFileSync(new URL(`./${path}`, import.meta.url));

  return {
    name: 'tier-studio-language-assets',
    configureServer(server) {
      for (const path of paths) {
        server.middlewares.use(`/${path}`, (request, response, next) => {
          if (request.method !== 'GET' || !['', '/'].includes(request.url ?? '')) return next();
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.end(readPack(path));
        });
      }
    },
    generateBundle() {
      if (desktop) return;
      for (const path of paths) {
        this.emitFile({ type: 'asset', fileName: path, source: readPack(path) });
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  cacheDir: mode === 'desktop' ? 'node_modules/.vite-desktop' : 'node_modules/.vite',
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    languageAssets(mode === 'desktop'),
    ...(mode === 'desktop'
      ? []
      : [
          VitePWA({
            registerType: 'prompt',
            injectRegister: 'script',
            manifest: {
              name: 'Tier Studio',
              short_name: 'Tier Studio',
              description: 'A little order for everything you love. An offline tier list editor.',
              theme_color: '#f8f7fb',
              background_color: '#f8f7fb',
              display: 'standalone',
              icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,svg,woff2}'],
              navigateFallback: '/index.html',
            },
          }),
        ]),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: mode === 'desktop' ? 1422 : 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/dist/**'] },
  },
  clearScreen: false,
  build: {
    outDir: mode === 'desktop' ? 'dist/desktop' : 'dist/web',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'storage', test: /node_modules[\\/](dexie|zod)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
}));
