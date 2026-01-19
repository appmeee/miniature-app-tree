/**
 * HTTPS wrapper for Next.js standalone server
 * This runs the Next.js app over HTTPS for OAuth compatibility
 */
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const port = parseInt(process.env.PORT, 10) || 3000;
const hostname = process.env.HOSTNAME || '127.0.0.1';

// Paths to certificates (bundled with the app)
const certsDir = process.env.CERTS_DIR || path.join(__dirname, 'certs');
const keyPath = path.join(certsDir, 'localhost.key');
const certPath = path.join(certsDir, 'localhost.crt');

// Check if certs exist
if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  // Log error without exposing full paths (security best practice)
  console.error('[HTTPS Server] SSL certificates not found. Ensure certs are bundled in the app.');
  process.exit(1);
}

console.log(`[HTTPS Server] Starting Next.js on internal port ${port + 1}...`);

// Start the Next.js server on an internal port (HTTP)
const nextServerPath = path.join(__dirname, 'web', 'apps', 'web', 'server.js');
const nextServer = spawn(process.execPath, [nextServerPath], {
  cwd: path.join(__dirname, 'web', 'apps', 'web'),
  env: {
    ...process.env,
    PORT: String(port + 1), // Internal HTTP port
    HOSTNAME: '127.0.0.1',
    NODE_ENV: 'production',
  },
  stdio: 'inherit',
});

nextServer.on('error', (err) => {
  console.error('[HTTPS Server] Failed to start Next.js:', err);
  process.exit(1);
});

// Wait for Next.js to start
const waitForServer = async (port, maxAttempts = 60) => {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${port}/api/monitoring/health`, (res) => {
          if (res.statusCode === 200) resolve();
          else reject(new Error(`Status ${res.statusCode}`));
        });
        req.on('error', reject);
        req.setTimeout(1000, () => req.destroy());
      });
      return true;
    } catch {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  return false;
};

// Create HTTPS proxy server
const createProxy = () => {
  const options = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };

  const server = https.createServer(options, (req, res) => {
    // Proxy to internal HTTP server
    const proxyReq = http.request({
      hostname: '127.0.0.1',
      port: port + 1,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        'x-forwarded-proto': 'https',
        'x-forwarded-host': req.headers.host,
      },
    }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('error', (err) => {
      console.error('[HTTPS Server] Proxy error:', err.message);
      res.writeHead(502);
      res.end('Bad Gateway');
    });

    req.pipe(proxyReq);
  });

  return server;
};

// Main startup
(async () => {
  console.log('[HTTPS Server] Waiting for Next.js to be ready...');
  const ready = await waitForServer(port + 1);

  if (!ready) {
    console.error('[HTTPS Server] Next.js failed to start in time');
    nextServer.kill();
    process.exit(1);
  }

  console.log('[HTTPS Server] Next.js is ready, starting HTTPS proxy...');

  const server = createProxy();
  server.listen(port, hostname, () => {
    console.log(`[HTTPS Server] Listening on https://${hostname}:${port}`);
  });

  // Handle shutdown
  const shutdown = () => {
    console.log('[HTTPS Server] Shutting down...');
    nextServer.kill();
    server.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
})();
