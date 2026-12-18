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
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The Android app's APK is a download, not a page: never answer it with the app.
        navigateFallbackDenylist: [/\.apk$/]
      }
    })
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
});
