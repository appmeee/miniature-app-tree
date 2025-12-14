import * as esbuild from 'esbuild';
import { existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const isDev = process.argv.includes('--dev');

// External modules that should NOT be bundled
// - electron: Provided by Electron runtime
// - Native modules: Must be loaded at runtime
// - next: Used at runtime for embedded server (not bundled, loaded from web resources)
const external = [
  'electron',
  // Native modules that use .node bindings
  'fsevents',
  // The native iMessage binding - loaded dynamically
  './services/imessage/native/build/Release/imessage_native.node',
  '../services/imessage/native/build/Release/imessage_native.node',
  // Next.js and its dependencies - used at runtime, not bundled
  'next',
  'next/*',
  'react',
  'react/*',
  'react-dom',
  'react-dom/*',
];

// Shared build options
const sharedOptions = {
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  sourcemap: isDev,
  minify: !isDev,
  external,
  logLevel: 'info',
};

async function build() {
  console.log(`Building for ${isDev ? 'development' : 'production'}...\n`);

  // Build main process
  console.log('Building main process...');
  await esbuild.build({
    ...sharedOptions,
    entryPoints: [resolve(__dirname, 'src/main/index.ts')],
    outfile: resolve(__dirname, 'dist/main/index.js'),
    // Define for conditional compilation
    define: {
      'process.env.NODE_ENV': isDev ? '"development"' : '"production"',
    },
  });

  // Build preload script
  // IMPORTANT: Preload scripts in sandboxed mode must use IIFE format, not CommonJS
  // because 'module' is not available in the sandboxed preload context
  console.log('Building preload script...');
  await esbuild.build({
    entryPoints: [resolve(__dirname, 'src/preload/index.ts')],
    outfile: resolve(__dirname, 'dist/preload/index.js'),
    bundle: true,
    platform: 'browser', // Use browser platform for preload
    target: 'chrome120', // Electron uses Chromium
    format: 'iife', // IIFE format works in sandboxed preload
    sourcemap: isDev,
    minify: !isDev,
    external: ['electron'], // electron is provided by Electron runtime
    logLevel: 'info',
    define: {
      'process.env.NODE_ENV': isDev ? '"development"' : '"production"',
    },
  });

  console.log('\nBuild complete!');
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
