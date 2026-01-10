/**
 * electron-builder afterPack hook
 * Runs after app files are packed but BEFORE code signing
 *
 * 1. Fixes mautrix-imessage to use bundled libolm instead of system paths
 * 2. Removes existing signatures so electron-builder can re-sign properly
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

exports.default = async function afterPack(context) {
  // Only run on macOS builds
  if (process.platform !== 'darwin') {
    return;
  }

  const appPath = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`
  );

  const bridgeDir = path.join(appPath, 'Contents/Resources/bridges/imessage');
  const mautrixBinary = path.join(bridgeDir, 'mautrix-imessage');
  const libolmDylib = path.join(bridgeDir, 'libolm.3.dylib');

  // Check if bridge files exist
  if (!fs.existsSync(mautrixBinary)) {
    console.log('[afterPack] mautrix-imessage binary not found, skipping');
    return;
  }

  if (!fs.existsSync(libolmDylib)) {
    console.log('[afterPack] libolm.3.dylib not found, skipping');
    return;
  }

  console.log('[afterPack] Fixing mautrix-imessage library paths...');

  // Fix all possible libolm paths to use @executable_path
  const libPaths = [
    '/usr/local/opt/libolm/lib/libolm.3.dylib',  // Intel homebrew
    '/opt/homebrew/opt/libolm/lib/libolm.3.dylib', // Apple Silicon homebrew
    '@rpath/libolm.3.dylib', // Relative rpath
  ];

  for (const oldPath of libPaths) {
    try {
      execSync(
        `/usr/bin/install_name_tool -change "${oldPath}" "@executable_path/libolm.3.dylib" "${mautrixBinary}"`,
        { stdio: 'pipe' }
      );
    } catch (e) {
      // Path doesn't exist in binary, that's fine
    }
  }

  console.log('[afterPack] Library paths fixed');

  // Remove existing signatures so electron-builder signs with proper certificate
  // This is important - install_name_tool invalidates signatures, and we want
  // electron-builder to sign with the app's certificate (not ad-hoc)
  console.log('[afterPack] Removing existing signatures for re-signing...');

  try {
    execSync(`codesign --remove-signature "${libolmDylib}"`, { stdio: 'pipe' });
    console.log('[afterPack] Removed signature from libolm.3.dylib');
  } catch (e) {
    // May not have signature, that's fine
  }

  try {
    execSync(`codesign --remove-signature "${mautrixBinary}"`, { stdio: 'pipe' });
    console.log('[afterPack] Removed signature from mautrix-imessage');
  } catch (e) {
    // May not have signature, that's fine
  }

  console.log('[afterPack] electron-builder will sign these binaries with your certificate');
};
