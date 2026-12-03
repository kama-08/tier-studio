import { fileURLToPath, URL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { languages, languagePackPath } from './src/app/language-catalog.ts';
import {
  buildAppShellHtml,
  buildPrerenderedHomeHtml,
  buildSeoHeadTags,
  PRERENDER_END,
  PRERENDER_START,
} from './src/app/seo-config.ts';

const packageVersion = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

function seoHtml(desktop: boolean): Plugin {
  return {
    name: 'tier-studio-seo-html',
    transformIndexHtml(html) {
      if (desktop) return html;
      return {
        html: html.replace(
          '<div id="root"></div>',
          `<div id="root">${PRERENDER_START}${buildPrerenderedHomeHtml()}${PRERENDER_END}</div>`,
        ),
        tags: buildSeoHeadTags(packageVersion).map((tag) => ({ ...tag, injectTo: 'head' })),
      };
    },
    writeBundle(options) {
      if (desktop) return;
      const outDir = options.dir ?? fileURLToPath(new URL('./dist/web', import.meta.url));
      const indexHtml = readFileSync(resolve(outDir, 'index.html'), 'utf8');
      writeFileSync(resolve(outDir, 'app.html'), buildAppShellHtml(indexHtml), 'utf8');
    },
  };
}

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
    seoHtml(mode === 'desktop'),
    ...(mode === 'desktop'
      ? []
      : [
          VitePWA({
            registerType: 'prompt',
            injectRegister: 'script',
            manifest: {
              name: 'Tier Studio',
              short_name: 'Tier Studio',
              description:
                'Create tier lists with your own images and text. Works offline with local autosave and high-resolution PNG export.',
              theme_color: '#f5f3ee',
              background_color: '#f5f3ee',
              display: 'standalone',
              icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,svg,woff2}'],
              globIgnores: ['404.html'],
              navigateFallback: '/app.html',
              navigateFallbackAllowlist: [
                /^\/(?:\?.*)?$/,
                /^\/settings\/?(?:\?.*)?$/,
                /^\/projects\/[^/?]+\/?(?:\?.*)?$/,
              ],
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
