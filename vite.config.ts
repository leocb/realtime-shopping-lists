import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      includeAssets: ['logo.svg', 'favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: '/',
        name: 'Shopping List',
        short_name: 'Shopping List',
        description: 'Realtime collaborative shopping lists',
        lang: 'en-US',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        background_color: '#FBF8F2',
        theme_color: '#1F7A33',
        categories: ['shopping', 'food', 'productivity'],
        prefer_related_applications: false,
        launch_handler: { client_mode: 'focus-existing' },
        shortcuts: [
          {
            name: 'New list',
            short_name: 'New list',
            url: '/lists/new',
            icons: [{ src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Archive',
            short_name: 'Archive',
            url: '/archive',
            icons: [{ src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Settings',
            short_name: 'Settings',
            url: '/settings',
            icons: [{ src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          { src: '/pwa-64x64.png?v=2', sizes: '64x64', type: 'image/png' },
          { src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png?v=2', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable-icon-512x512.png?v=2',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['**/apple-splash-*.png', '**/_worker.js', '**/_routes.json'],
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true,
  },
});
