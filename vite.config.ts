import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({command, mode}) => {
  const isBuild = command === 'build';
  if (isBuild) {
    process.env.NODE_ENV = 'production';
  }
  const shellHtmlPath = path.resolve(__dirname, 'src/shell.html');

  return {
    base: './',
    define: isBuild ? {'process.env.NODE_ENV': JSON.stringify('production')} : undefined,
    build: {
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      rollupOptions: {
        input: shellHtmlPath,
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
      // Dev server serves src/shell.html so root index.html stays untouched
      {
        name: 'dev-shell-html',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const url = (req.url ?? '/').split('?')[0];
            if (url !== '/' && url !== '/index.html') {
              return next();
            }
            try {
              const rawHtml = fs.readFileSync(shellHtmlPath, 'utf8');
              const transformed = await server.transformIndexHtml(req.url ?? '/', rawHtml);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(transformed);
            } catch (err) {
              next(err);
            }
          });
        },
      },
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
      // anywhere (file://, GitHub Pages, CrazyGames, itch.io) without touching root index.html.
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
          const sourceHtmlPath = fs.existsSync(builtShellPath) ? builtShellPath : distHtmlPath;
          if (!fs.existsSync(sourceHtmlPath)) {
            return;
          }

          let jsCode = '';
          let cssCode = '';
          if (fs.existsSync(assetsDir)) {
            const assetFiles = fs.readdirSync(assetsDir);
            const jsFile = assetFiles.find((f) => f.endsWith('.js'));
            const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));

            jsCode = jsFile ? fs.readFileSync(path.join(assetsDir, jsFile), 'utf8') : '';
            cssCode = cssFiles
              .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
              .join('\n');
          }

          let html = fs.readFileSync(sourceHtmlPath, 'utf8');
          html = html.replace(/<script\b[^>]*data-standalone-fallback="true"[^>]*>[\s\S]*?<\/script>/gi, '');
          html = html.replace(/<script\b[^>]*src="(?!https?:\/\/)[^"]*"[^>]*><\/script>/gi, '');
          html = html.replace(/<script\b[^>]*type="module"[^>]*>[\s\S]*?<\/script>/gi, '');
          html = html.replace(/<link\b[^>]*rel="(?:stylesheet|modulepreload)"[^>]*href="(?!https?:\/\/)[^"]*"[^>]*>/gi, '');

          if (cssCode) {
            const safeCss = cssCode.replace(/<\/style/gi, '<\\/style');
            html = html.replace('</head>', () => `  <style>\n${safeCss}\n  </style>\n  </head>`);
          }
          if (jsCode) {
            const safeJs = jsCode.replace(/<\/script/gi, '<\\/script');
            html = html.replace('</body>', () => `  <script>\n${safeJs}\n  </script>\n  </body>`);
          }
          fs.writeFileSync(distHtmlPath, html, 'utf8');

          // Clean up intermediate dist/src/shell.html and empty dist/src directory
          if (fs.existsSync(builtShellPath)) {
            fs.rmSync(builtShellPath, {force: true});
          }
          const distSrcDir = path.resolve(distDir, 'src');
          if (fs.existsSync(distSrcDir) && fs.readdirSync(distSrcDir).length === 0) {
            fs.rmdirSync(distSrcDir);
          }
          // Remove redundant external assets directory once everything is inlined into dist/index.html
          if (fs.existsSync(assetsDir) && jsCode) {
            fs.rmSync(assetsDir, {recursive: true, force: true});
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
