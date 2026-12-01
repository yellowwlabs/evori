import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const assetsDir = path.join(distDir, 'assets');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

const watchMode = process.argv.includes('--watch');

const buildOptions = {
  entryPoints: [path.join(rootDir, 'src', 'renderer', 'main.tsx')],
  bundle: true,
  outfile: path.join(assetsDir, 'main.js'),
  format: 'esm',
  platform: 'browser',
  target: ['chrome134'],
  jsx: 'automatic',
  minify: !watchMode,
  sourcemap: watchMode,
  loader: {
    '.css': 'css',
    '.svg': 'dataurl',
    '.png': 'dataurl',
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(watchMode ? 'development' : 'production'),
  },
};

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: http: blob:; font-src 'self' data:; connect-src 'self' https: http:;"
    />
    <title>Evori</title>
    <link rel="icon" type="image/png" href="./favicon.png" />
    <link rel="stylesheet" href="./assets/main.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./assets/main.js"></script>
  </body>
</html>
`;

const logoSrc = path.join(rootDir, 'src', 'renderer', 'assets', 'evori-logo.png');
if (fs.existsSync(logoSrc)) {
  fs.copyFileSync(logoSrc, path.join(distDir, 'favicon.png'));
}
fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');

if (watchMode) {
  const ctx = await esbuild.context(buildOptions);
  await ctx.watch();
  console.log('Watching Evori renderer...');
} else {
  await esbuild.build(buildOptions);
  console.log('Built Evori renderer to dist/');
}
