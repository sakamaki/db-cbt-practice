const pdfjs = await import('/opt/npm-tools/node_modules/pdfjs-dist/legacy/build/pdf.mjs');
import fs from 'fs';
const f = process.argv[2];
const t0 = Date.now();
try {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)), isEvalSupported: false, verbosity: 0 }).promise;
  let ops = 0, imgs = 0, text = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const ol = await page.getOperatorList();
    ops += ol.fnArray.length;
    imgs += ol.fnArray.filter(fn => fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintJpegXObject).length;
    text += (await page.getTextContent()).items.length;
  }
  console.log(['OK', f.split('/').pop(), doc.numPages, imgs, text, Date.now() - t0].join('\t'));
} catch (e) { console.log(['NG', f.split('/').pop(), e.message].join('\t')); }
