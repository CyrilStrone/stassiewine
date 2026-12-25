import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginUpdateIcons } from '@jenesei-software/jenesei-plugin-vite';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const appDirectory = path.dirname(fileURLToPath(import.meta.url));
const iconsDirectory = path.resolve(appDirectory, 'public/assets/icons');
const publicDirectory = path.resolve(appDirectory, 'public');
const appleTouchSize = 180;
const iconSizes = [57, 64, 72, 76, 114, 120, 144, 152, 180, 192, 256, 384, 512];
const faviconSizes = [16, 32, 48];

export default defineConfig({
  plugins: [
    tailwindcss(),
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      routesDirectory: 'src/routes',
      generatedRouteTree: 'src/routeTree.gen.ts',
    }),
    react(),
    // Favicon/PWA-иконки и manifest собираются при build из public/assets/icons/icon.svg.
    // Иконки и favicon прозрачные (фон только в manifest background_color), кроме
    // apple-touch-icon 180×180: iOS заливает прозрачность чёрным, поэтому он
    // непрозрачный (#FBF5E4) и не попадает в manifest.
    pluginUpdateIcons({
      pathInputFile: path.join(iconsDirectory, 'icon.svg'),
      pathOutputDirectory: iconsDirectory,
      pathFaviconOutputDirectory: publicDirectory,
      prefix: 'icon',
      iconDensity: 300,
      faviconDensity: 300,
      sizesBackgroundTransparent: iconSizes.filter((size) => size !== appleTouchSize),
      sizesBackgroundWhite: [],
      backgroundIcons: [
        {
          sizes: [appleTouchSize],
          background: '#FBF5E4',
          suffix: '',
          includeInManifest: false,
        },
      ],
      sizesFavicon: faviconSizes,
      manifest: {
        path: path.join(publicDirectory, 'manifest.webmanifest'),
        name: 'StassieWine',
        shortName: 'StassieWine',
        description: 'Личная коллекция вин',
        startUrl: '/',
        display: 'standalone',
        backgroundColor: '#FBF5E4',
        themeColor: '#6B031D',
        iconsPath: '/assets/icons',
        maskableFromSize: 192,
        faviconInManifest: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@ui': path.resolve(appDirectory, 'src/ui'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL ?? 'http://localhost:4000',
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
