import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** The font is asked for with the page itself, not once the first word is drawn, so the app doesn't open in another one. */
const pismo = (): Plugin => ({
  name: 'pismo',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_, { bundle }) => Object.keys(bundle ?? {}).filter((f) => /gabarito-latin-wght.*\.woff2$/.test(f))
    .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${f}`, crossorigin: true }, injectTo: 'head-prepend' as const })) }
});

/** The app's own code comes after the language (main.tsx), so the page asks for it at once instead of a step later. */
const kodOdmah = (): Plugin => ({
  name: 'kod-odmah',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_, { bundle }) => {
    const kod = Object.values(bundle ?? {}).find((f) => f.type === 'chunk' && !!f.facadeModuleId?.endsWith('/src/pokreni.tsx'));
    return kod?.type === 'chunk' ? [kod.fileName, ...kod.imports].map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', href: `/${f}`, crossorigin: true }, injectTo: 'head' as const })) : [];
  } }
});

/** The headers the live site sends with every page (vercel.json), so the tests run under the same rules. */
const ZAGLAVLJA = (JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] })
  .headers.find((h) => h.source === '/(.*)')!.headers;

/** Which version this is, for an error report: the first letters of the commit it was built from. */
const verzija = (): string => {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'dev'; }
};

/**
 * The app itself under two more names, each with its own words in the head. The server answers an address that isn't there
 * with 404.html, and an invitation to a league with pozivnica.html, so in a chat the link says what it is.
 */
const drugaImena = (): Plugin => ({
  name: 'druga-imena',
  apply: 'build',
  writeBundle({ dir }) {
    const html = readFileSync(`${dir}/index.html`, 'utf8'), bezTrazilica = '\n    <meta name="robots" content="noindex" />';
    writeFileSync(`${dir}/404.html`, html.replace(/<title>[^<]*<\/title>/, `<title>Page not found · Musculus</title>${bezTrazilica}`));
    const naslov = 'Join my league on Musculus', opis = 'Everyone trains on their own plan and climbs together, with a duel every week. Nobody sees your weights. Free.';
    writeFileSync(`${dir}/pozivnica.html`, html
      .replace(/<title>[^<]*<\/title>/, `<title>${naslov}</title>${bezTrazilica}`)
      .replace(/(<meta property="og:title" content=")[^"]*/, `$1${naslov}`)
      .replace(/(<meta (?:property="og:description"|name="description") content=")[^"]*/g, `$1${opis}`)
      .replace(/\s*<(?:link rel="canonical"|meta property="og:url")[^>]*>/g, ''));
  }
});

export default defineConfig({
  define: { __VERZIJA__: JSON.stringify(verzija()) },
  preview: { headers: Object.fromEntries(ZAGLAVLJA.map((h) => [h.key, h.value])) },
  plugins: [
    react(),
    pismo(),
    kodOdmah(),
    drugaImena(),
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
        globIgnores: ['push-sw.js', '404.html', 'pozivnica.html', 'about.html', 'about-files/**'],
        // Never answered with the app: the Android app's file, which is a download, and the page for people who don't have the app yet.
        navigateFallbackDenylist: [/\.(apk|zip)(\?|$)/, /^\/api\//, /^\/about\b/]
      }
    })
  ],
  build: {
    rollupOptions: {
      // The font keeps its plain name, so the pages in public/ can use the same file.
      output: { assetFileNames: (f) => (f.names.some((n) => n.startsWith('gabarito')) ? 'font/[name][extname]' : 'assets/[name]-[hash][extname]') }
    }
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
});
