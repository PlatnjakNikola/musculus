import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // main.tsx registers it and decides when the new version takes over.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        // Latin for muscle, literally "little mouse": where every gorilla starts.
        name: 'Musculus',
        short_name: 'Musculus',
        description: 'Workouts with ranks, points and badges',
        lang: 'en',
        theme_color: '#16120E',
        background_color: '#16120E',
        display: 'standalone',
        start_url: '/',
        // Lets the page ask Android which version of the app is installed (lib/apk.ts). It never offers the app instead of the site.
        // The site itself is on the list too, so the page can tell the app from the site added to the home screen.
        related_applications: [
          { platform: 'play', url: 'https://musculus-psi.vercel.app/Musculus.apk', id: 'hr.platnjak.musculus' },
          { platform: 'webapp', url: 'https://musculus-psi.vercel.app/manifest.webmanifest' }
        ],
        prefer_related_applications: false,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Push messages; it runs inside the service worker, so it isn't a file to keep for the pages.
        importScripts: ['push-sw.js'],
        globIgnores: ['push-sw.js'],
        // The Android app's file is a download, not a page: never answer it with the app.
        navigateFallbackDenylist: [/\.(apk|zip)(\?|$)/, /^\/api\//]
      }
    })
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
});
