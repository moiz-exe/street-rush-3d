import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({mode}) => {
  return {
    base: './',
    build: {
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          format: 'iife' as const,
          name: 'StreetRush3D',
          inlineDynamicImports: true,
          entryFileNames: 'assets/street-rush-3d.js',
          assetFileNames: 'assets/[name][extname]',
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      // `npm run build:crazygames` -> adds the CrazyGames SDK script to <head> (required by CrazyGames).
      // The normal build (GitHub Pages etc.) does NOT include it.
      {
        name: 'crazygames-sdk',
        apply: 'build',
        transformIndexHtml(html: string) {
          if (mode !== 'crazygames') return html;
          return html.replace(
            '</head>',
            '    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n  </head>',
          );
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Packages dist/index.html as a single-file, non-module HTML5 build that works
      // anywhere (file://, GitHub Pages, CrazyGames, itch.io).
      {
        name: 'standalone-html5-bundle',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const assetsDir = path.resolve(distDir, 'assets');
          const distHtmlPath = path.resolve(distDir, 'index.html');
          if (!fs.existsSync(distHtmlPath) || !fs.existsSync(assetsDir)) {
            return;
          }

          const assetFiles = fs.readdirSync(assetsDir);
          const jsFile = assetFiles.find((f) => f.endsWith('.js'));
          const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));

          const jsCode = jsFile ? fs.readFileSync(path.join(assetsDir, jsFile), 'utf8') : '';
          const cssCode = cssFiles
            .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
            .join('\n');

          let html = fs.readFileSync(distHtmlPath, 'utf8');
          html = html.replace(/<script\b[^>]*data-standalone-fallback="true"[^>]*>[\s\S]*?<\/script>/gi, '');
          html = html.replace(/<script\b[^>]*type="module"[^>]*>[\s\S]*?<\/script>/gi, '');
          html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*>/gi, '');

          if (cssCode) {
            const safeCss = cssCode.replace(/<\/style/gi, '<\\/style');
            html = html.replace('</head>', () => `  <style>\n${safeCss}\n  </style>\n  </head>`);
          }
          if (jsCode) {
            const safeJs = jsCode.replace(/<\/script/gi, '<\\/script');
            html = html.replace('</body>', () => `  <script>\n${safeJs}\n  </script>\n  </body>`);
          }
          fs.writeFileSync(distHtmlPath, html, 'utf8');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
