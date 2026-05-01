// backend/ocr/ocr.js  (quick workaround)
const Tesseract = require('tesseract.js');
const fs = require('fs');

async function ocrFromBuffer(buffer) {
  // Tesseract.recognize accepts a Buffer, path, or URL.
  // If it fails on buffer in your environment, write a temp file and pass its path.
  try {
    // try direct buffer first
    const { data: { text } } = await Tesseract.recognize(buffer, 'eng', {
      // logger: m => console.log(m)
    });
    return text;
  } catch (err) {
    // fallback: write temp file and call recognize on file path
    const tmpPath = require('path').join(__dirname, '..', 'tmp', `ocr_${Date.now()}.png`);
    await fs.promises.mkdir(require('path').dirname(tmpPath), { recursive: true });
    await fs.promises.writeFile(tmpPath, buffer);
    const { data: { text } } = await Tesseract.recognize(tmpPath, 'eng', {
      // logger: m => console.log(m)
    });
    // optional: remove tmp file
    try { await fs.promises.unlink(tmpPath); } catch (_) {}
    return text;
  }
}

module.exports = { ocrFromBuffer };
