import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({command}) => {
  if (command === 'build') {
    process.env.NODE_ENV = 'production';
  }
  return {
    base: './',
    define:
      command === 'build'
        ? {'process.env.NODE_ENV': JSON.stringify('production')}
        : undefined,
    build: {
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      rollupOptions: {
        input: path.resolve(__dirname, 'src/shell.html'),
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
      // In Vite dev mode (npm run dev), serve src/shell.html so TypeScript/React
      // compiles live from src/ while root index.html stays a standalone HTML5 build.
      {
        name: 'dev-shell-html',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath === '/' || urlPath === '/index.html') {
              try {
                const shellPath = path.resolve(__dirname, 'src/shell.html');
                const rawHtml = fs.readFileSync(shellPath, 'utf8');
                const transformed = await server.transformIndexHtml(req.url || '/', rawHtml);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html');
                res.end(transformed);
                return;
              } catch (err) {
                next(err as Error);
                return;
              }
            }
            next();
          });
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
      // Packages a 100% self-contained single-file HTML5 build (inline CSS + inline IIFE JS)
      // into both dist/index.html and root ./index.html so opening index.html itself works
      // anywhere (file://, GitHub Pages, CrazyGames, itch.io, or any static host).
      {
        name: 'standalone-html5-bundle',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const assetsDir = path.resolve(distDir, 'assets');
          const builtShellPath = path.resolve(distDir, 'src/shell.html');
          const distHtmlPath = path.resolve(distDir, 'index.html');
          const rootHtmlPath = path.resolve(__dirname, 'index.html');
          const sourceHtmlPath = fs.existsSync(builtShellPath) ? builtShellPath : distHtmlPath;

          if (!fs.existsSync(sourceHtmlPath) || !fs.existsSync(assetsDir)) {
            return;
          }

          const assetFiles = fs.readdirSync(assetsDir);
          const jsFile = assetFiles.find((f) => f.endsWith('.js'));
          const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));

          const jsCode = jsFile ? fs.readFileSync(path.join(assetsDir, jsFile), 'utf8') : '';
          const cssCode = cssFiles
            .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
            .join('\n');

          let html = fs.readFileSync(sourceHtmlPath, 'utf8');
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
          fs.writeFileSync(rootHtmlPath, html, 'utf8');

          // Clean up intermediate dist/src/shell.html and external dist/assets so dist/index.html is purely standalone
          if (fs.existsSync(builtShellPath)) {
            fs.rmSync(path.resolve(distDir, 'src'), {recursive: true, force: true});
          }
          fs.rmSync(assetsDir, {recursive: true, force: true});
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
