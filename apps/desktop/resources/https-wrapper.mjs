/**
 * HTTPS wrapper for Next.js standalone server
 * Proxies HTTPS requests to the internal HTTP Next.js server
 */
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const httpsPort = parseInt(process.env.PORT, 10) || 3000;
const httpPort = httpsPort + 1; // Internal HTTP port
const hostname = process.env.HOSTNAME || '0.0.0.0';

// Paths to certificates
const certsDir = process.env.CERTS_DIR || path.join(__dirname, 'certs');
const keyPath = path.join(certsDir, 'localhost.key');
const certPath = path.join(certsDir, 'localhost.crt');

// Check if certs exist
if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  // Log error without exposing full paths (security best practice)
  console.error('[HTTPS] SSL certificates not found. Ensure certs are bundled in the app.');
  process.exit(1);
}

console.log(`[HTTPS] Starting Next.js on internal HTTP port ${httpPort}...`);

// Start the Next.js server on internal HTTP port
const nextServerPath = path.join(__dirname, 'web', 'apps', 'web', 'server.js');
// Important: Set NEXTAUTH_URL to the external HTTPS URL so auth redirects work correctly
const externalUrl = `https://localhost:${httpsPort}`;
const nextServer = spawn(process.execPath, [nextServerPath], {
  cwd: path.join(__dirname, 'web', 'apps', 'web'),
  env: {
    ...process.env,
    PORT: String(httpPort),
    HOSTNAME: '127.0.0.1',
    NODE_ENV: 'production',
    // Auth URLs must point to the external HTTPS URL
    NEXTAUTH_URL: externalUrl,
    AUTH_URL: externalUrl,
    AUTH_TRUST_HOST: 'true',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

nextServer.stdout.on('data', (data) => {
  const msg = data.toString().trim();
  if (msg) console.log(`[Next.js] ${msg}`);
});

nextServer.stderr.on('data', (data) => {
  const msg = data.toString().trim();
  if (msg) console.error(`[Next.js Error] ${msg}`);
});

nextServer.on('error', (err) => {
  console.error('[HTTPS] Failed to start Next.js:', err);
  process.exit(1);
});

nextServer.on('exit', (code) => {
  console.log(`[HTTPS] Next.js exited with code ${code}`);
  process.exit(code || 0);
});

// Wait for Next.js to be ready
const waitForServer = async (port, maxAttempts = 60) => {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const ok = await new Promise((resolve) => {
        const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
          // Any response means server is up
          resolve(true);
          res.resume(); // Consume response to free up memory
        });
        req.on('error', () => resolve(false));
        req.setTimeout(2000, () => { req.destroy(); resolve(false); });
      });
      if (ok) return true;
    } catch {
      // Ignore
    }
    await new Promise(r => setTimeout(r, 500));
  }
  return false;
};

// Create HTTPS server that proxies to HTTP
const createProxy = () => {
  const options = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };

  const server = https.createServer(options, (req, res) => {
    // Rewrite Host header to the external HTTPS port so Next.js generates correct URLs
    const externalHost = `localhost:${httpsPort}`;
    const proxyReq = http.request({
      hostname: '127.0.0.1',
      port: httpPort,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        host: externalHost,
        'x-forwarded-proto': 'https',
        'x-forwarded-host': externalHost,
        'x-forwarded-port': String(httpsPort),
      },
    }, (proxyRes) => {
      // Rewrite Location headers to use HTTPS port
      const headers = { ...proxyRes.headers };
      if (headers.location && headers.location.includes(`:${httpPort}`)) {
        headers.location = headers.location.replace(`:${httpPort}`, `:${httpsPort}`);
      }
      res.writeHead(proxyRes.statusCode, headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('error', (err) => {
      console.error('[HTTPS] Proxy error:', err.message);
      res.writeHead(502);
      res.end('Bad Gateway');
    });

    req.pipe(proxyReq);
  });

  return server;
};

// Main startup
(async () => {
  console.log('[HTTPS] Waiting for Next.js to be ready...');
  const ready = await waitForServer(httpPort);

  if (!ready) {
    console.error('[HTTPS] Next.js failed to start in time');
    nextServer.kill();
    process.exit(1);
  }

  console.log('[HTTPS] Next.js is ready, starting HTTPS proxy...');

  const server = createProxy();
  server.listen(httpsPort, hostname, () => {
    console.log(`[HTTPS] Listening on https://localhost:${httpsPort}`);
    // Emit ready signal for Electron to detect - this is the definitive "server is ready" signal
    console.log('__HTTPS_SERVER_READY__');
  });

  // Handle shutdown
  const shutdown = () => {
    console.log('[HTTPS] Shutting down...');
    nextServer.kill('SIGTERM');
    server.close();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
})();
