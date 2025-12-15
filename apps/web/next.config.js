import { createRequire } from 'module';
import TerserPlugin from 'terser-webpack-plugin';
const require = createRequire(import.meta.url);

const isProduction = process.env.NODE_ENV === 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable standalone output for embedding in Electron
  output: 'standalone',

  // Production security: disable source maps to hide code structure
  productionBrowserSourceMaps: false,

  // Disable x-powered-by header (hides Next.js usage)
  poweredByHeader: false,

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
                drop_console: true,      // Remove console.log
                drop_debugger: true,     // Remove debugger statements
                pure_funcs: ['console.log', 'console.info', 'console.debug'],
                passes: 2,               // Multiple passes for better compression
              },
              mangle: {
                safari10: true,
                properties: {
                  // Mangle property names (aggressive obfuscation)
                  regex: /^_/,           // Only mangle properties starting with _
                },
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

  // Set output file tracing root to silence warning
  outputFileTracingRoot: '/Users/msturman00/AppMeee',

  // Experimental settings
  experimental: {
    // Use pnpm for package resolution
    externalDir: true
  }
};

export default nextConfig;
