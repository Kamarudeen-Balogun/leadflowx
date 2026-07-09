const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, '..', 'public', 'logo.svg');
const pngPath = path.join(__dirname, '..', 'public', 'logo.png');

// Read SVG content
const svgContent = fs.readFileSync(svgPath, 'utf8');

// Convert SVG to PNG using sharp
sharp({
  create: {
    width: 200,
    height: 200,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 }
  }
})
  .composite([{ input: Buffer.from(svgContent) }])
  .png()
  .toFile(pngPath)
  .then(() => {
    console.log('Logo converted to PNG successfully!');
    console.log('Output:', pngPath);
  })
  .catch((err) => {
    console.error('Error converting logo:', err);
  });