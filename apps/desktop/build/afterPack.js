/**
 * electron-builder afterPack hook
 * Runs after app files are packed but BEFORE code signing
 *
 * Removes existing signatures from bundled binaries so electron-builder
 * can re-sign them with the app's certificate.
 */

const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

exports.default = async function afterPack(context) {
  if (process.platform !== 'darwin') {
    return;
  }

  const appPath = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`
  );

  // appmeee-imsg-protocol binary
  const imsgBinary = path.join(
    appPath,
    'Contents/Resources/bridges/imsg-protocol/appmeee-imsg-protocol'
  );

  if (fs.existsSync(imsgBinary)) {
    console.log('[afterPack] Removing signature from appmeee-imsg-protocol for re-signing...');
    try {
      execFileSync('codesign', ['--remove-signature', imsgBinary], { stdio: 'pipe' });
      console.log('[afterPack] Removed signature from appmeee-imsg-protocol');
    } catch (e) {
      // May not have signature, that's fine
    }
  } else {
    console.log('[afterPack] appmeee-imsg-protocol binary not found, skipping');
  }

  console.log('[afterPack] electron-builder will sign binaries with your certificate');
};
