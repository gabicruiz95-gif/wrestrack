import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Modos de compilación:
//  - por defecto: web/PWA (carpeta dist) que también usa la APK
//  - --mode html: un único wrestrack.html autocontenido (dist-html)
export default defineConfig(({ mode }) => {
  if (mode === 'html') {
    return {
      base: './',
      plugins: [react(), viteSingleFile()],
      build: { outDir: 'dist-html', emptyOutDir: true },
    };
  }
  return {
    base: './',
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg'],
        manifest: {
          name: 'Wrestrack',
          short_name: 'Wrestrack',
          description: 'Lleva al día WWE, NXT, AEW y AAA sin spoilers.',
          lang: 'es',
          theme_color: '#0d0f14',
          background_color: '#0d0f14',
          display: 'standalone',
          start_url: './',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
    ],
  };
});
