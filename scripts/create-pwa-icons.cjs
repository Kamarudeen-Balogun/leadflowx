const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const svgPath = path.join(__dirname, '..', 'public', 'logo.svg');
const svgContent = fs.readFileSync(svgPath, 'utf8');

// Create 192x192 icon
sharp(Buffer.from(svgContent))
  .resize(192, 192)
  .png()
  .toFile(path.join(__dirname, '..', 'public', 'icon-192.png'))
  .then(() => {
    console.log('Created icon-192.png (192x192)');
  })
  .catch((err) => console.error('Error creating 192px icon:', err));

// Create 512x512 icon
sharp(Buffer.from(svgContent))
  .resize(512, 512)
  .png()
  .toFile(path.join(__dirname, '..', 'public', 'icon-512.png'))
  .then(() => {
    console.log('Created icon-512.png (512x512)');
  })
  .catch((err) => console.error('Error creating 512px icon:', err));

// Also create a larger 1024x1024 icon for high-res displays
sharp(Buffer.from(svgContent))
  .resize(1024, 1024)
  .png()
  .toFile(path.join(__dirname, '..', 'public', 'icon-1024.png'))
  .then(() => {
    console.log('Created icon-1024.png (1024x1024)');
  })
  .catch((err) => console.error('Error creating 1024px icon:', err));

console.log('Creating PWA icons...');