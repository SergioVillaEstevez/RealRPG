// Portraits of all the monsters and mounts, over what `forja.py` has made:
//   node tools/forja/retratos.js        (needs playwright and its browser)
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '../..');
const pub = path.join(root, 'public');
(async () => {
  const code = buildSync({
    entryPoints: [path.join(__dirname, 'retratos.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    tsconfig: path.join(root, 'tsconfig.json'),
  }).outputFiles[0].text;
  const b = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log(e.message));
  await p.route('**/*', (r) => {
    const f = path.join(pub, new URL(r.request().url()).pathname);
    if (f === pub + '/') return r.fulfill({ contentType: 'text/html', body: '<body>' });
    return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f) }) : r.fulfill({ status: 404 });
  });
  await p.goto('http://x.test/');
  await p.addScriptTag({ content: code });
  const out = await p.evaluate(() => globalThis.retratos());
  for (const [n, d] of Object.entries(out))
    fs.writeFileSync(path.join(pub, 'monstruos', n + '.webp'), Buffer.from(d, 'base64'));
  console.log(Object.keys(out).length, 'portraits');
  await b.close();
})();
