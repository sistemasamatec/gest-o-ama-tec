import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  loadEnv(mode, '.', '');
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        manifest: {
          id: '/',
          name: 'AmaTec 365 ERP',
          short_name: 'AmaTec 365',
          description: 'AmaTec ERP - Gestão Integrada de Eletrónica, Serviços Técnicos e Faturação',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui', 'browser'],
          orientation: 'any',
          theme_color: '#0f2b48',
          background_color: '#0f2b48',
          categories: ['business', 'productivity'],
          icons: [
            { src: '/icon-72.png', type: 'image/png', sizes: '72x72', purpose: 'any' },
            { src: '/icon-96.png', type: 'image/png', sizes: '96x96', purpose: 'any' },
            { src: '/icon-128.png', type: 'image/png', sizes: '128x128', purpose: 'any' },
            { src: '/icon-144.png', type: 'image/png', sizes: '144x144', purpose: 'any' },
            { src: '/icon-152.png', type: 'image/png', sizes: '152x152', purpose: 'any' },
            { src: '/icon-192.png', type: 'image/png', sizes: '192x192', purpose: 'any' },
            { src: '/icon-384.png', type: 'image/png', sizes: '384x384', purpose: 'any' },
            { src: '/icon-512.png', type: 'image/png', sizes: '512x512', purpose: 'any' },
            { src: '/icon-maskable-192.png', type: 'image/png', sizes: '192x192', purpose: 'maskable' },
            { src: '/icon-maskable-512.png', type: 'image/png', sizes: '512x512', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**'],
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/(?:cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'third-party-cdn-libs-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 dias
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/(?:assets\/.*(?:vendor-documents|jspdf|html2pdf|html2canvas|pdfjs|pdf\.worker|xlsx|purify)|node_modules\/\.vite\/deps\/).*\.(?:js|mjs|css)(?:\?.*)?$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'third-party-docs-libs-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 dias
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:js|mjs|css)(?:\?.*)?$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'app-vendor-assets-cache',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30, // 30 dias
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1200,
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-core': ['react', 'react-dom', 'zustand', 'motion'],
            'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            'vendor-charts': ['recharts'],
            'vendor-documents': ['jspdf', 'jspdf-autotable', 'xlsx', 'html2canvas', 'html2pdf.js'],
            'vendor-icons': ['lucide-react'],
            'vendor-maps': ['leaflet', 'react-leaflet'],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: false,
      cors: true,
      allowedHosts: true,
    },
  };
});
