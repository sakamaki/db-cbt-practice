import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const napi0 = createRequire('/opt/npm-tools/node_modules/')('@napi-rs/canvas'); globalThis.Path2D = napi0.Path2D;
const pdfjs = await import('/opt/npm-tools/node_modules/pdfjs-dist/legacy/build/pdf.mjs').catch(()=>import('/opt/npm-tools/node_modules/pdfjs-dist/build/pdf.mjs'));
const napi = require('@napi-rs/canvas'); const { createCanvas } = napi; globalThis.Path2D = napi.Path2D;
import fs from 'fs';
const files = process.argv.slice(2);
for (const f of files) {
  const t0 = Date.now();
  try {
    const data = new Uint8Array(fs.readFileSync(f));
    const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
    const n = doc.numPages;
    const out = [];
    for (const p of [1, Math.min(3, n), n]) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1.0 });
      const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, canvas }).promise;
      const txt = await page.getTextContent();
      const name = `${f.split('/').pop().replace('.pdf','')}_p${p}.png`;
      fs.writeFileSync(name, canvas.toBuffer('image/png'));
      out.push(`p${p}:${Math.round(vp.width)}x${Math.round(vp.height)} text=${txt.items.length}`);
    }
    console.log('OK', f.split('/').pop(), 'pages', n, out.join(' '), `${Date.now()-t0}ms`);
  } catch (e) { console.log('NG', f.split('/').pop(), e.message); }
}
