# Voice Relay Server Dockerfile
FROM node:24-slim

# Install dependencies for native modules
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    ffmpeg \
    wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy package files and patches first (for layer caching)
COPY package.json ./
COPY patches/ ./patches/

# Install dependencies (pnpm config in package.json allows @discordjs/opus build)
# Patches are applied automatically via pnpm.patchedDependencies
RUN pnpm install --no-frozen-lockfile

# Copy source code
COPY . .

# Build TypeScript
RUN pnpm build

# Expose port
EXPOSE 4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget -q --spider http://localhost:4000/health || exit 1

# Start server
CMD ["node", "dist/index.js"]
