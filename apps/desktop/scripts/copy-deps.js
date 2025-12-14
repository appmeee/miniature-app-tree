#!/usr/bin/env node

/**
 * Copy dependencies from monorepo root to desktop app for electron-builder
 * This resolves pnpm workspace hoisting issues with electron-builder
 */

const fs = require('fs');
const path = require('path');

const ROOT_NODE_MODULES = path.resolve(__dirname, '../../../node_modules');
const DEST_NODE_MODULES = path.resolve(__dirname, '../node_modules');
const PACKAGE_JSON = path.resolve(__dirname, '../package.json');

// Read dependencies from package.json
const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON, 'utf8'));
const deps = Object.keys(pkg.dependencies || {});

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`  Warning: ${path.basename(src)} not found at ${src}`);
    return false;
  }

  // Remove existing destination
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
  }

  fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    try {
      if (entry.isSymbolicLink()) {
        // Resolve symlink and copy the actual content
        const realPath = fs.realpathSync(srcPath);
        if (fs.statSync(realPath).isDirectory()) {
          copyDir(realPath, destPath);
        } else {
          fs.copyFileSync(realPath, destPath);
        }
      } else if (entry.isDirectory()) {
        copyDir(srcPath, destPath);
      } else if (entry.isFile()) {
        fs.copyFileSync(srcPath, destPath);
      }
    } catch (e) {
      console.warn(`  Warning: Could not copy ${srcPath}: ${e.message}`);
    }
  }

  return true;
}

function getAllDependencies(depName, collected = new Set()) {
  if (collected.has(depName)) return collected;
  collected.add(depName);

  // Try to find the package
  const pkgPath = path.join(ROOT_NODE_MODULES, depName, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    // Try scoped package
    return collected;
  }

  try {
    const depPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const subDeps = Object.keys(depPkg.dependencies || {});
    for (const subDep of subDeps) {
      getAllDependencies(subDep, collected);
    }
  } catch (e) {
    // Ignore errors reading package.json
  }

  return collected;
}

function main() {
  console.log('Copying dependencies for electron-builder...\n');

  // Collect all dependencies including transitive ones
  const allDeps = new Set();
  for (const dep of deps) {
    getAllDependencies(dep, allDeps);
  }

  console.log(`Found ${allDeps.size} total dependencies (including transitive)\n`);

  let copied = 0;
  let failed = 0;

  for (const dep of allDeps) {
    const srcPath = path.join(ROOT_NODE_MODULES, dep);
    const destPath = path.join(DEST_NODE_MODULES, dep);

    // Handle scoped packages
    if (dep.startsWith('@')) {
      const [scope, name] = dep.split('/');
      const scopedSrc = path.join(ROOT_NODE_MODULES, scope, name);
      const scopedDest = path.join(DEST_NODE_MODULES, scope, name);

      if (fs.existsSync(scopedSrc)) {
        process.stdout.write(`  Copying ${dep}...`);
        if (copyDir(scopedSrc, scopedDest)) {
          console.log(' done');
          copied++;
        } else {
          failed++;
        }
        continue;
      }
    }

    if (fs.existsSync(srcPath)) {
      process.stdout.write(`  Copying ${dep}...`);
      if (copyDir(srcPath, destPath)) {
        console.log(' done');
        copied++;
      } else {
        failed++;
      }
    } else {
      console.log(`  Skipping ${dep} (not found)`);
      failed++;
    }
  }

  console.log(`\nCopied ${copied} dependencies, ${failed} skipped/failed`);
}

main();
