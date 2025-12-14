import { createRequire } from 'module';
const require = createRequire(import.meta.url);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable standalone output for embedding in Electron
  output: 'standalone',

  // External packages for server components
  serverExternalPackages: ['discord.js', '@discordjs/ws', 'zlib-sync'],

  // Empty turbopack config to silence the warning
  turbopack: {},

  // Webpack config for handling Discord.js dependencies
  webpack: (config, { isServer }) => {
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
