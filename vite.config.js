import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'favicon.png', 'icon.svg'],
      manifest: {
        name: 'Vikipedia',
        short_name: 'Vikipedia',
        description: 'Naša spoločná appka',
        lang: 'sk',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#2348d6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Príjem upozornení na nové odkazy (public/push-sw.js).
        importScripts: ['push-sw.js'],
        // Do offline pamäte patria aj písma.
        globPatterns: ['**/*.{js,css,html,png,woff2}'],
        // Prihlasovacie stránky Firebase nesmie zachytiť service worker.
        navigateFallbackDenylist: [/^\/__\//],
        runtimeCaching: [{
          urlPattern: /^https:\/\/image\.tmdb\.org\//,
          handler: 'CacheFirst',
          options: { cacheName: 'posters', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 } },
        }],
      },
    }),
  ],
});
