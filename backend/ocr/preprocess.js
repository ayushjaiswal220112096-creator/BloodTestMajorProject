const sharp = require('sharp');

async function preprocessBuffer(buffer) {
  const img = sharp(buffer);
  const metadata = await img.metadata();
  const width = metadata.width && metadata.width > 2000 ? 2000 : metadata.width;

  const out = await img
    .resize({ width })
    .grayscale()
    .normalise()
    .sharpen()
    .png()
    .toBuffer();

  return out;
}

module.exports = { preprocessBuffer };
