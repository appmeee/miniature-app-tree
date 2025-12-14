#!/bin/bash

# AppMeee Matrix Infrastructure Setup Script
# This script initializes Synapse and all mautrix bridges

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=========================================="
echo "AppMeee Matrix Infrastructure Setup"
echo "=========================================="

# Check for required tools
command -v docker >/dev/null 2>&1 || { echo "Docker is required but not installed. Aborting." >&2; exit 1; }
command -v docker-compose >/dev/null 2>&1 || command -v "docker compose" >/dev/null 2>&1 || { echo "Docker Compose is required but not installed. Aborting." >&2; exit 1; }

# Create directories
echo ""
echo "Creating directories..."
mkdir -p synapse/data
mkdir -p bridges/whatsapp
mkdir -p bridges/discord
mkdir -p bridges/slack
mkdir -p bridges/telegram
mkdir -p bridges/signal

# Check for .env file
if [ ! -f "synapse/.env" ]; then
    echo ""
    echo "ERROR: synapse/.env file not found!"
    echo "Please copy synapse/.env.example to synapse/.env and fill in your Supabase credentials:"
    echo ""
    echo "  cp synapse/.env.example synapse/.env"
    echo "  # Then edit synapse/.env with your Supabase database credentials"
    echo ""
    exit 1
fi

# Generate Synapse signing key if it doesn't exist
if [ ! -f "synapse/data/appmeee.local.signing.key" ]; then
    echo ""
    echo "Generating Synapse signing key..."
    docker run --rm \
        -v "$SCRIPT_DIR/synapse/data:/data" \
        -e SYNAPSE_SERVER_NAME=appmeee.local \
        matrixdotorg/synapse:latest generate
fi

# Start Synapse first
echo ""
echo "Starting Synapse homeserver..."
docker compose up -d synapse

# Wait for Synapse to be healthy
echo "Waiting for Synapse to be healthy..."
timeout=60
while [ $timeout -gt 0 ]; do
    if docker compose exec -T synapse curl -fSs http://localhost:8008/health >/dev/null 2>&1; then
        echo "Synapse is healthy!"
        break
    fi
    echo "Waiting... ($timeout seconds remaining)"
    sleep 5
    timeout=$((timeout - 5))
done

if [ $timeout -le 0 ]; then
    echo "ERROR: Synapse failed to start within timeout"
    docker compose logs synapse
    exit 1
fi

# Create admin user
echo ""
echo "Creating admin user..."
docker compose exec -T synapse register_new_matrix_user \
    -u admin \
    -p adminpassword \
    -a \
    -c /data/homeserver.yaml \
    http://localhost:8008 2>/dev/null || echo "Admin user may already exist"

# Generate bridge registration files
echo ""
echo "Generating bridge registration files..."

# WhatsApp bridge config
if [ ! -f "bridges/whatsapp/config.yaml" ]; then
    echo "Generating WhatsApp bridge config..."
    docker run --rm \
        -v "$SCRIPT_DIR/bridges/whatsapp:/data" \
        dock.mau.dev/mautrix/whatsapp:latest \
        /usr/bin/mautrix-whatsapp -g -c /data/config.yaml -r /data/registration.yaml
fi

# Discord bridge config
if [ ! -f "bridges/discord/config.yaml" ]; then
    echo "Generating Discord bridge config..."
    docker run --rm \
        -v "$SCRIPT_DIR/bridges/discord:/data" \
        dock.mau.dev/mautrix/discord:latest \
        /usr/bin/mautrix-discord -g -c /data/config.yaml -r /data/registration.yaml
fi

# Slack bridge config
if [ ! -f "bridges/slack/config.yaml" ]; then
    echo "Generating Slack bridge config..."
    docker run --rm \
        -v "$SCRIPT_DIR/bridges/slack:/data" \
        dock.mau.dev/mautrix/slack:latest \
        /usr/bin/mautrix-slack -g -c /data/config.yaml -r /data/registration.yaml
fi

# Telegram bridge config
if [ ! -f "bridges/telegram/config.yaml" ]; then
    echo "Generating Telegram bridge config..."
    docker run --rm \
        -v "$SCRIPT_DIR/bridges/telegram:/data" \
        dock.mau.dev/mautrix/telegram:latest \
        /usr/bin/mautrix-telegram -g -c /data/config.yaml -r /data/registration.yaml
fi

# Signal bridge config
if [ ! -f "bridges/signal/config.yaml" ]; then
    echo "Generating Signal bridge config..."
    docker run --rm \
        -v "$SCRIPT_DIR/bridges/signal:/data" \
        dock.mau.dev/mautrix/signal:latest \
        /usr/bin/mautrix-signal -g -c /data/config.yaml -r /data/registration.yaml
fi

echo ""
echo "=========================================="
echo "Setup Complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Configure each bridge in bridges/<platform>/config.yaml"
echo "   - Set homeserver address to: http://synapse:8008"
echo "   - Set database to use Supabase PostgreSQL"
echo "   - Configure platform-specific settings (API keys, etc.)"
echo ""
echo "2. Register bridges with Synapse by adding to synapse/homeserver.yaml:"
echo "   app_service_config_files:"
echo "     - /data/bridges/whatsapp/registration.yaml"
echo "     - /data/bridges/discord/registration.yaml"
echo "     - /data/bridges/slack/registration.yaml"
echo "     - /data/bridges/telegram/registration.yaml"
echo "     - /data/bridges/signal/registration.yaml"
echo ""
echo "3. Restart Synapse and start bridges:"
echo "   docker compose restart synapse"
echo "   docker compose up -d"
echo ""
echo "Matrix homeserver is running at: http://localhost:8008"
echo ""
