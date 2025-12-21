#!/usr/bin/env node

/**
 * Build script for AppMeee Browser Extension
 * - Obfuscates JavaScript files
 * - Copies static assets
 * - Creates distributable ZIP
 */

const fs = require('fs');
const path = require('path');
const JavaScriptObfuscator = require('javascript-obfuscator');
const archiver = require('archiver');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SRC_FILES = {
  js: ['background.js', 'content-slack.js', 'content-discord.js', 'content-appmeee.js', 'popup.js'],
  static: ['manifest.json', 'popup.html'],
  dirs: ['icons']
};

// Obfuscation options - balanced between security and performance
const OBFUSCATOR_OPTIONS = {
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.5,
  deadCodeInjection: true,
  deadCodeInjectionThreshold: 0.2,
  debugProtection: false, // Keep false for extension debugging
  disableConsoleOutput: false, // Keep console for debugging
  identifierNamesGenerator: 'hexadecimal',
  log: false,
  numbersToExpressions: true,
  renameGlobals: false, // Keep Chrome API names intact
  selfDefending: false, // Can cause issues in extensions
  simplify: true,
  splitStrings: true,
  splitStringsChunkLength: 10,
  stringArray: true,
  stringArrayCallsTransform: true,
  stringArrayEncoding: ['base64'],
  stringArrayIndexShift: true,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 2,
  stringArrayWrappersChainedCalls: true,
  stringArrayWrappersParametersMaxCount: 4,
  stringArrayWrappersType: 'function',
  stringArrayThreshold: 0.75,
  transformObjectKeys: true,
  unicodeEscapeSequence: false
};

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyDir(src, dest) {
  ensureDir(dest);
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

async function build() {
  console.log('🔨 Building AppMeee Browser Extension...\n');

  // Clean dist
  if (fs.existsSync(DIST)) {
    fs.rmSync(DIST, { recursive: true });
  }
  ensureDir(DIST);

  // Obfuscate JS files
  console.log('📦 Obfuscating JavaScript files...');
  for (const file of SRC_FILES.js) {
    const srcPath = path.join(ROOT, file);
    const destPath = path.join(DIST, file);

    if (!fs.existsSync(srcPath)) {
      console.log(`   ⚠️  Skipping ${file} (not found)`);
      continue;
    }

    const code = fs.readFileSync(srcPath, 'utf8');
    const obfuscated = JavaScriptObfuscator.obfuscate(code, OBFUSCATOR_OPTIONS);
    fs.writeFileSync(destPath, obfuscated.getObfuscatedCode());
    console.log(`   ✅ ${file}`);
  }

  // Copy static files
  console.log('\n📄 Copying static files...');
  for (const file of SRC_FILES.static) {
    const srcPath = path.join(ROOT, file);
    const destPath = path.join(DIST, file);

    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, destPath);
      console.log(`   ✅ ${file}`);
    }
  }

  // Copy directories
  console.log('\n📁 Copying directories...');
  for (const dir of SRC_FILES.dirs) {
    const srcPath = path.join(ROOT, dir);
    const destPath = path.join(DIST, dir);

    if (fs.existsSync(srcPath)) {
      copyDir(srcPath, destPath);
      console.log(`   ✅ ${dir}/`);
    }
  }

  // Create ZIP
  console.log('\n📦 Creating ZIP archive...');
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf8'));
  const zipName = `appmeee-connector-v${manifest.version}.zip`;
  const zipPath = path.join(DIST, zipName);

  await createZip(DIST, zipPath);

  const stats = fs.statSync(zipPath);
  console.log(`   ✅ ${zipName} (${(stats.size / 1024).toFixed(1)} KB)`);

  console.log('\n✨ Build complete!');
  console.log(`   Output: ${DIST}`);
  console.log(`   Extension ZIP: ${zipPath}`);
}

function createZip(sourceDir, outputPath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', resolve);
    archive.on('error', reject);

    archive.pipe(output);

    // Add all files except the zip itself
    const files = fs.readdirSync(sourceDir);
    for (const file of files) {
      if (file.endsWith('.zip')) continue;

      const filePath = path.join(sourceDir, file);
      const stat = fs.statSync(filePath);

      if (stat.isDirectory()) {
        archive.directory(filePath, file);
      } else {
        archive.file(filePath, { name: file });
      }
    }

    archive.finalize();
  });
}

build().catch(err => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
