#!/usr/bin/env node

/**
 * Copy Next.js standalone build to desktop resources for production packaging
 *
 * This script copies the .next/standalone output from the web app to the desktop
 * app's resources directory, which electron-builder will bundle into the final DMG.
 */

const fs = require('fs');
const path = require('path');

const WEB_APP_DIR = path.resolve(__dirname, '../../web');
const STANDALONE_DIR = path.join(WEB_APP_DIR, '.next/standalone');
const STATIC_DIR = path.join(WEB_APP_DIR, '.next/static');
const PUBLIC_DIR = path.join(WEB_APP_DIR, 'public');
const DEST_DIR = path.resolve(__dirname, '../resources/web');

// Files/patterns to exclude from copy (security: never bundle secrets)
const EXCLUDE_PATTERNS = ['.env', '.env.local', '.env.production', '.env.development'];

function shouldExclude(name) {
  return EXCLUDE_PATTERNS.some(pattern => name === pattern || name.startsWith('.env'));
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    console.error(`Source directory does not exist: ${src}`);
    return false;
  }

  // Create destination directory
  fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    // Skip .env files - secrets should never be bundled
    if (shouldExclude(entry.name)) {
      console.log(`  Skipping secret file: ${entry.name}`);
      continue;
    }

    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    try {
      if (entry.isSymbolicLink()) {
        // Copy symlink target or skip if broken
        const linkTarget = fs.readlinkSync(srcPath);
        try {
          fs.symlinkSync(linkTarget, destPath);
        } catch (e) {
          // If symlink already exists, skip
          if (e.code !== 'EEXIST') {
            console.warn(`Warning: Could not copy symlink ${srcPath}: ${e.message}`);
          }
        }
      } else if (entry.isDirectory()) {
        copyDir(srcPath, destPath);
      } else if (entry.isFile()) {
        fs.copyFileSync(srcPath, destPath);
      }
      // Skip sockets, fifos, and other special files
    } catch (e) {
      console.warn(`Warning: Could not copy ${srcPath}: ${e.message}`);
    }
  }

  return true;
}

function main() {
  console.log('Copying Next.js standalone build to desktop resources...\n');

  // Check if standalone build exists
  if (!fs.existsSync(STANDALONE_DIR)) {
    console.error('Standalone build not found!');
    console.error(`Expected at: ${STANDALONE_DIR}`);
    console.error('\nPlease run "pnpm build" in the web app first.');
    process.exit(1);
  }

  // Clean destination directory
  if (fs.existsSync(DEST_DIR)) {
    console.log('Cleaning existing resources/web directory...');
    fs.rmSync(DEST_DIR, { recursive: true, force: true });
  }

  // Copy standalone output
  console.log(`Copying standalone build from:\n  ${STANDALONE_DIR}`);
  console.log(`To:\n  ${DEST_DIR}\n`);

  if (!copyDir(STANDALONE_DIR, DEST_DIR)) {
    console.error('Failed to copy standalone build');
    process.exit(1);
  }

  // Copy the web app's standalone app directory
  const webStandaloneAppDir = path.join(STANDALONE_DIR, 'apps/web');
  if (fs.existsSync(webStandaloneAppDir)) {
    console.log('Copying web app specific files...');
    copyDir(webStandaloneAppDir, path.join(DEST_DIR, 'apps/web'));
  }

  // Copy static files (required for production)
  const destStatic = path.join(DEST_DIR, 'apps/web/.next/static');
  if (fs.existsSync(STATIC_DIR)) {
    console.log('Copying static files...');
    copyDir(STATIC_DIR, destStatic);
  }

  // Copy public files
  const destPublic = path.join(DEST_DIR, 'apps/web/public');
  if (fs.existsSync(PUBLIC_DIR)) {
    console.log('Copying public files...');
    copyDir(PUBLIC_DIR, destPublic);
  }

  console.log('\nWeb build copied successfully!');
  console.log(`\nOutput: ${DEST_DIR}`);

  // List contents
  const files = fs.readdirSync(DEST_DIR);
  console.log(`\nContents (${files.length} items):`);
  files.forEach((f) => console.log(`  - ${f}`));
}

main();
