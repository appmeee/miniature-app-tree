import sharp from 'sharp';
import { promises as fs } from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DESKTOP_ROOT = path.resolve(__dirname, '..');
const SVG_PATH = path.join(DESKTOP_ROOT, 'assets', 'icon.svg');
const ICONSET_PATH = path.join(DESKTOP_ROOT, 'assets', 'icon.iconset');
const ICNS_PATH = path.join(DESKTOP_ROOT, 'assets', 'icon.icns');

// macOS iconset sizes: name -> [size, scale]
const ICONSET_SIZES = [
  ['icon_16x16.png', 16, 1],
  ['icon_16x16@2x.png', 32, 2],
  ['icon_32x32.png', 32, 1],
  ['icon_32x32@2x.png', 64, 2],
  ['icon_128x128.png', 128, 1],
  ['icon_128x128@2x.png', 256, 2],
  ['icon_256x256.png', 256, 1],
  ['icon_256x256@2x.png', 512, 2],
  ['icon_512x512.png', 512, 1],
  ['icon_512x512@2x.png', 1024, 2],
];

async function main() {
  console.log('Converting icon.svg to icon.icns...');

  // Read SVG
  const svgBuffer = await fs.readFile(SVG_PATH);
  console.log(`Read SVG: ${SVG_PATH}`);

  // Create iconset directory
  await fs.mkdir(ICONSET_PATH, { recursive: true });
  console.log(`Created iconset directory: ${ICONSET_PATH}`);

  // Generate all PNG sizes
  for (const [filename, size] of ICONSET_SIZES) {
    const outputPath = path.join(ICONSET_PATH, filename);
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`Generated: ${filename} (${size}x${size})`);
  }

  // Convert iconset to icns using macOS iconutil
  try {
    execSync(`iconutil -c icns "${ICONSET_PATH}" -o "${ICNS_PATH}"`, {
      stdio: 'inherit',
    });
    console.log(`\nCreated: ${ICNS_PATH}`);
  } catch (error) {
    console.error('Failed to run iconutil:', error.message);
    process.exit(1);
  }

  // Clean up iconset folder
  await fs.rm(ICONSET_PATH, { recursive: true });
  console.log('Cleaned up iconset folder');

  console.log('\nIcon conversion complete!');
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
