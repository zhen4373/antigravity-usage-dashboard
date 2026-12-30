import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const result = await esbuild.build({
  entryPoints: [path.join(__dirname, 'src', 'app.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
  platform: 'browser',
  target: ['es2022'],
});

const js = result.outputFiles[0].text;
const css = fs.readFileSync(path.join(__dirname, 'src', 'app.css'), 'utf8');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Model Usage Monitor</title>
  <style>${css}</style>
</head>
<body>
  <div id="app"></div>
  <script type="module">${js}</script>
</body>
</html>
`;

fs.writeFileSync(path.join(__dirname, 'app.html'), html, 'utf8');
console.log(`Built app.html (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KiB)`);
