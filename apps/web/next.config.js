import { createRequire } from 'module';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import TerserPlugin from 'terser-webpack-plugin';
import bundleAnalyzer from '@next/bundle-analyzer';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

const isProduction = process.env.NODE_ENV === 'production';

// Enable bundle analyzer with ANALYZE=true pnpm build
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

// Skip TypeScript checking during build in CI (separate typecheck job handles this)
const skipTypeCheck = process.env.CI === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable standalone output for embedding in Electron
  output: 'standalone',

  // Skip TypeScript in build when running in CI (avoids OOM in worker processes)
  typescript: {
    ignoreBuildErrors: skipTypeCheck,
  },

  // Disable source maps in production
  productionBrowserSourceMaps: false,

  // Disable x-powered-by header (hides Next.js usage)
  poweredByHeader: false,

  agentRules: false,

  allowedDevOrigins: ['local.appmeee.com'],

  // Production: compress responses
  compress: true,

  // External packages for server components
  serverExternalPackages: ['discord.js', '@discordjs/ws', 'zlib-sync'],

  // Empty turbopack config to silence the warning
  turbopack: {},

  // Webpack config for handling Discord.js dependencies
  webpack: (config, { isServer }) => {
    // Production: aggressive minification and obfuscation
    if (isProduction && !isServer) {
      config.optimization = {
        ...config.optimization,
        minimize: true,
        minimizer: [
          new TerserPlugin({
            terserOptions: {
              compress: {
                drop_console: false,     // Keep console.log for debugging crypto issues
                drop_debugger: true,     // Remove debugger statements
                // pure_funcs disabled to keep logs
                passes: 1,               // Single pass (2 passes doubles build time)
              },
              mangle: {
                safari10: true,
                // Note: Property mangling disabled - breaks React/Next.js internals
                // Variable and function names are still mangled for obfuscation
              },
              format: {
                comments: false,         // Remove all comments
                ascii_only: true,        // Escape Unicode characters
              },
              toplevel: true,            // Mangle top-level names
              keep_classnames: false,    // Don't preserve class names
              keep_fnames: false,        // Don't preserve function names
            },
            extractComments: false,      // Don't extract comments to separate file
          }),
        ],
      };
    }
    // Handle Discord.js dependencies
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push('zlib-sync');
      config.externals.push({
        '@discordjs/voice': 'commonjs @discordjs/voice',
        'utf-8-validate': 'commonjs utf-8-validate',
        'bufferutil': 'commonjs bufferutil'
      });
    }

    config.resolve.alias = {
      ...config.resolve.alias,
      'zlib-sync$': false,
      // Allow deep imports into matrix-js-sdk crypto modules
      'matrix-js-sdk/lib/crypto-api/recovery-key': require.resolve('matrix-js-sdk/lib/crypto-api/recovery-key'),
      'matrix-js-sdk/lib/crypto-api/key-passphrase': require.resolve('matrix-js-sdk/lib/crypto-api/key-passphrase'),
    };

    return config;
  },

  // Set output file tracing root to monorepo root (dynamic for CI compatibility)
  outputFileTracingRoot: resolve(__dirname, '../..'),

  // Experimental settings
  experimental: {
    // Use pnpm for package resolution
    externalDir: true,
    agentUpgrade: false,
  },

  // Rewrites for Microsoft domain verification (locale-prefixed path)
  async rewrites() {
    return [
      {
        source: '/:locale/.well-known/microsoft-identity-association.json',
        destination: '/.well-known/microsoft-identity-association.json',
      },
    ];
  },
  // Note: Non-www to www redirect is in vercel.json (edge-level, handles CORS preflight)
};

export default withBundleAnalyzer(nextConfig);
