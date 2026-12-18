import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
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
      // anywhere (file://, GitHub Pages, CrazyGames, itch.io) and also refreshes
      // ./street-rush-3d.bundle.js so opening the repo root index.html works directly.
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

          // Also emit a standalone classic JS+CSS bundle at repo root for zero-build hosting
          if (jsCode) {
            const styleInjector = cssCode
              ? `(function(){if(document.getElementById('sr-standalone-css'))return;var st=document.createElement('style');st.id='sr-standalone-css';st.textContent=${JSON.stringify(cssCode)};document.head.appendChild(st);})();\n`
              : '';
            fs.writeFileSync(
              path.resolve(__dirname, 'street-rush-3d.bundle.js'),
              styleInjector + jsCode,
              'utf8',
            );
          }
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
