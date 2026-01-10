#!/bin/bash

#===============================================================================
# AppMeee - All-in-One Setup & Run Script
#
# A unified messaging platform for busy professionals.
# This script handles setup, building, and running all components.
#
# Usage: ./scripts/appmeee.sh [command]
#
# Commands:
#   setup       - First-time setup (install deps, configure env)
#   dev         - Start development environment
#   build       - Build all components for production
#   start       - Start production environment
#   stop        - Stop all services
#   status      - Show status of all services
#   logs        - Show logs (use: logs [synapse|web|desktop|bridge-name])
#   reset       - Reset all data (WARNING: destructive)
#   help        - Show this help message
#===============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Project root directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Configuration
CONTAINER_ENGINE="${CONTAINER_ENGINE:-podman}"  # or docker
NODE_VERSION_REQUIRED="20"
PNPM_VERSION_REQUIRED="9"

#===============================================================================
# Helper Functions
#===============================================================================

print_header() {
    echo ""
    echo -e "${CYAN}╔════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║${NC}  ${BLUE}$1${NC}"
    echo -e "${CYAN}╚════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

print_step() {
    echo -e "${GREEN}▶${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

check_command() {
    if command -v "$1" &> /dev/null; then
        return 0
    else
        return 1
    fi
}

#===============================================================================
# Prerequisite Checks
#===============================================================================

check_prerequisites() {
    print_header "Checking Prerequisites"

    local missing=()

    # Check Node.js
    if check_command node; then
        local node_version=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$node_version" -ge "$NODE_VERSION_REQUIRED" ]; then
            print_success "Node.js v$(node -v | cut -d'v' -f2)"
        else
            print_error "Node.js v$NODE_VERSION_REQUIRED+ required (found v$(node -v))"
            missing+=("node")
        fi
    else
        print_error "Node.js not found"
        missing+=("node")
    fi

    # Check pnpm
    if check_command pnpm; then
        print_success "pnpm $(pnpm -v)"
    else
        print_warning "pnpm not found - will install"
        npm install -g pnpm
    fi

    # Check container engine (podman or docker)
    if check_command podman; then
        CONTAINER_ENGINE="podman"
        print_success "Podman $(podman -v | head -1)"
    elif check_command docker; then
        CONTAINER_ENGINE="docker"
        print_success "Docker $(docker -v)"
    else
        print_error "Container engine (podman or docker) not found"
        missing+=("container-engine")
    fi

    # Check compose
    if [ "$CONTAINER_ENGINE" = "podman" ]; then
        if check_command podman-compose || podman compose version &>/dev/null; then
            print_success "Podman Compose available"
        else
            print_warning "podman-compose not found - some features may not work"
        fi
    else
        if docker compose version &>/dev/null; then
            print_success "Docker Compose available"
        else
            print_error "Docker Compose not found"
            missing+=("docker-compose")
        fi
    fi

    # macOS specific checks
    if [[ "$OSTYPE" == "darwin"* ]]; then
        print_info "macOS detected - iMessage bridge available"

        # Check for Full Disk Access (can't really check programmatically)
        print_info "Ensure Full Disk Access is granted for iMessage sync"
    fi

    if [ ${#missing[@]} -gt 0 ]; then
        echo ""
        print_error "Missing prerequisites: ${missing[*]}"
        echo ""
        echo "Please install the missing dependencies and try again."
        echo ""
        echo "Installation guides:"
        echo "  Node.js: https://nodejs.org/"
        echo "  Podman:  https://podman.io/getting-started/installation"
        echo "  Docker:  https://docs.docker.com/get-docker/"
        exit 1
    fi

    print_success "All prerequisites satisfied"
}

#===============================================================================
# Environment Setup
#===============================================================================

setup_env_files() {
    print_header "Setting Up Environment Files"

    # Web app .env
    if [ ! -f "$PROJECT_ROOT/apps/web/.env" ]; then
        if [ -f "$PROJECT_ROOT/apps/web/.env.example" ]; then
            cp "$PROJECT_ROOT/apps/web/.env.example" "$PROJECT_ROOT/apps/web/.env"
            print_success "Created apps/web/.env from example"
        else
            print_warning "No .env.example found for web app"
        fi
    else
        print_info "apps/web/.env already exists"
    fi

    # Synapse .env
    if [ ! -f "$PROJECT_ROOT/docker/synapse/.env" ]; then
        if [ -f "$PROJECT_ROOT/docker/synapse/.env.example" ]; then
            cp "$PROJECT_ROOT/docker/synapse/.env.example" "$PROJECT_ROOT/docker/synapse/.env"
            print_success "Created docker/synapse/.env from example"
        fi
    else
        print_info "docker/synapse/.env already exists"
    fi

    # Generate secrets if needed
    print_step "Checking for required secrets..."

    # Check NEXTAUTH_SECRET
    if grep -q 'NEXTAUTH_SECRET=""' "$PROJECT_ROOT/apps/web/.env" 2>/dev/null || \
       grep -q "NEXTAUTH_SECRET=''" "$PROJECT_ROOT/apps/web/.env" 2>/dev/null; then
        local secret=$(openssl rand -base64 32)
        if [[ "$OSTYPE" == "darwin"* ]]; then
            sed -i '' "s|NEXTAUTH_SECRET=.*|NEXTAUTH_SECRET=\"$secret\"|" "$PROJECT_ROOT/apps/web/.env"
        else
            sed -i "s|NEXTAUTH_SECRET=.*|NEXTAUTH_SECRET=\"$secret\"|" "$PROJECT_ROOT/apps/web/.env"
        fi
        print_success "Generated NEXTAUTH_SECRET"
    fi

    # Check ENCRYPTION_KEY
    if grep -q 'ENCRYPTION_KEY=""' "$PROJECT_ROOT/apps/web/.env" 2>/dev/null || \
       grep -q "ENCRYPTION_KEY=''" "$PROJECT_ROOT/apps/web/.env" 2>/dev/null; then
        local key=$(openssl rand -hex 32)
        if [[ "$OSTYPE" == "darwin"* ]]; then
            sed -i '' "s|ENCRYPTION_KEY=.*|ENCRYPTION_KEY=\"$key\"|" "$PROJECT_ROOT/apps/web/.env"
        else
            sed -i "s|ENCRYPTION_KEY=.*|ENCRYPTION_KEY=\"$key\"|" "$PROJECT_ROOT/apps/web/.env"
        fi
        print_success "Generated ENCRYPTION_KEY"
    fi

    print_info "Review and update .env files with your configuration:"
    echo "  - $PROJECT_ROOT/apps/web/.env"
    echo "  - $PROJECT_ROOT/docker/synapse/.env"
}

#===============================================================================
# Dependency Installation
#===============================================================================

install_dependencies() {
    print_header "Installing Dependencies"

    cd "$PROJECT_ROOT"

    print_step "Installing Node.js dependencies..."
    pnpm install

    print_step "Generating Prisma client..."
    cd "$PROJECT_ROOT/apps/web"
    pnpm db:generate

    print_success "Dependencies installed"
}

#===============================================================================
# Matrix Infrastructure
#===============================================================================

start_matrix() {
    print_header "Starting Matrix Infrastructure"

    cd "$PROJECT_ROOT/docker"

    # Start Synapse and bridges
    print_step "Starting Synapse homeserver..."
    if [ "$CONTAINER_ENGINE" = "podman" ]; then
        podman compose up -d
    else
        docker compose up -d
    fi

    # Wait for Synapse to be healthy
    print_step "Waiting for Synapse to be healthy..."
    local retries=30
    while [ $retries -gt 0 ]; do
        if $CONTAINER_ENGINE exec appmeee-synapse curl -sf http://localhost:8008/_matrix/client/versions > /dev/null 2>&1; then
            print_success "Synapse is healthy"
            break
        fi
        retries=$((retries - 1))
        sleep 2
    done

    if [ $retries -eq 0 ]; then
        print_warning "Synapse may not be fully ready yet"
    fi

    # Register admin user if needed
    print_step "Ensuring admin user exists..."
    $CONTAINER_ENGINE exec appmeee-synapse register_new_matrix_user \
        -c /data/homeserver.yaml \
        -u admin -p admin123 -a 2>/dev/null || true

    print_success "Matrix infrastructure started"
}

stop_matrix() {
    print_header "Stopping Matrix Infrastructure"

    cd "$PROJECT_ROOT/docker"

    if [ "$CONTAINER_ENGINE" = "podman" ]; then
        podman compose down
    else
        docker compose down
    fi

    print_success "Matrix infrastructure stopped"
}

matrix_status() {
    print_header "Matrix Infrastructure Status"

    $CONTAINER_ENGINE ps --filter "name=appmeee" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
}

#===============================================================================
# Web Application
#===============================================================================

start_web_dev() {
    print_header "Starting Web App (Development)"

    cd "$PROJECT_ROOT/apps/web"

    print_step "Starting Next.js development server..."
    pnpm dev &

    print_success "Web app starting at https://localhost:3000"
}

build_web() {
    print_header "Building Web App"

    cd "$PROJECT_ROOT/apps/web"

    print_step "Building Next.js application..."
    pnpm build

    print_success "Web app built successfully"
}

start_web_prod() {
    print_header "Starting Web App (Production)"

    cd "$PROJECT_ROOT/apps/web"

    print_step "Starting production server..."
    pnpm start &

    print_success "Web app starting at https://localhost:3000"
}

#===============================================================================
# Desktop Application
#===============================================================================

start_desktop_dev() {
    print_header "Starting Desktop App (Development)"

    cd "$PROJECT_ROOT/apps/desktop"

    print_step "Starting Electron development..."
    pnpm dev &

    print_success "Desktop app starting..."
}

build_desktop() {
    print_header "Building Desktop App"

    cd "$PROJECT_ROOT/apps/desktop"

    print_step "Building desktop application..."
    pnpm dist

    print_success "Desktop app built"
    print_info "DMG available at: apps/desktop/release/"
}

#===============================================================================
# Database
#===============================================================================

setup_database() {
    print_header "Setting Up Database"

    cd "$PROJECT_ROOT/apps/web"

    print_step "Pushing Prisma schema to database..."
    pnpm db:push

    print_success "Database schema applied"
}

reset_database() {
    print_header "Resetting Database"

    print_warning "This will delete all data in the database!"
    read -p "Are you sure? (y/N) " -n 1 -r
    echo

    if [[ $REPLY =~ ^[Yy]$ ]]; then
        cd "$PROJECT_ROOT/apps/web"
        pnpm db:push --force-reset
        print_success "Database reset complete"
    else
        print_info "Database reset cancelled"
    fi
}

#===============================================================================
# iMessage Bridge (macOS only)
#===============================================================================

download_imessage_bridge() {
    print_header "Setting Up iMessage Bridge"

    if [[ "$OSTYPE" != "darwin"* ]]; then
        print_warning "iMessage bridge is only available on macOS"
        return
    fi

    local bridge_dir="$PROJECT_ROOT/apps/desktop/resources/bridges/imessage"
    mkdir -p "$bridge_dir"

    # Check if binary exists
    if [ -f "$bridge_dir/mautrix-imessage" ]; then
        print_info "mautrix-imessage binary already exists"
        return
    fi

    print_step "Downloading mautrix-imessage..."

    # Download from releases (adjust URL as needed)
    local arch=$(uname -m)
    local download_url="https://github.com/mautrix/imessage/releases/latest/download/mautrix-imessage-darwin-${arch}"

    if curl -fsSL -o "$bridge_dir/mautrix-imessage" "$download_url"; then
        chmod +x "$bridge_dir/mautrix-imessage"
        print_success "Downloaded mautrix-imessage"
    else
        print_warning "Could not download mautrix-imessage automatically"
        print_info "Please download manually from: https://github.com/mautrix/imessage/releases"
        return
    fi

    # Copy libolm from homebrew if needed
    if [ ! -f "$bridge_dir/libolm.3.dylib" ]; then
        print_step "Setting up libolm..."

        # Try to find libolm from homebrew
        local libolm_path=""
        if [ -f "/opt/homebrew/opt/libolm/lib/libolm.3.dylib" ]; then
            libolm_path="/opt/homebrew/opt/libolm/lib/libolm.3.dylib"
        elif [ -f "/usr/local/opt/libolm/lib/libolm.3.dylib" ]; then
            libolm_path="/usr/local/opt/libolm/lib/libolm.3.dylib"
        fi

        if [ -n "$libolm_path" ]; then
            cp "$libolm_path" "$bridge_dir/libolm.3.dylib"
            print_success "Copied libolm from homebrew"
        else
            print_warning "libolm not found. Install via: brew install libolm"
            print_info "Then re-run this setup"
            return
        fi
    fi

    # Fix library paths so mautrix-imessage uses bundled libolm
    print_step "Fixing library paths..."
    /usr/bin/install_name_tool -change "/usr/local/opt/libolm/lib/libolm.3.dylib" "@executable_path/libolm.3.dylib" "$bridge_dir/mautrix-imessage" 2>/dev/null || true
    /usr/bin/install_name_tool -change "/opt/homebrew/opt/libolm/lib/libolm.3.dylib" "@executable_path/libolm.3.dylib" "$bridge_dir/mautrix-imessage" 2>/dev/null || true
    /usr/bin/install_name_tool -change "@rpath/libolm.3.dylib" "@executable_path/libolm.3.dylib" "$bridge_dir/mautrix-imessage" 2>/dev/null || true

    # Re-sign binaries with ad-hoc signature
    codesign --force --sign - "$bridge_dir/libolm.3.dylib" 2>/dev/null || true
    codesign --force --sign - "$bridge_dir/mautrix-imessage" 2>/dev/null || true

    print_success "mautrix-imessage configured to use bundled libolm"
}

#===============================================================================
# Combined Commands
#===============================================================================

cmd_setup() {
    print_header "AppMeee Setup"

    check_prerequisites
    setup_env_files
    install_dependencies
    setup_database

    if [[ "$OSTYPE" == "darwin"* ]]; then
        download_imessage_bridge
    fi

    echo ""
    print_success "Setup complete!"
    echo ""
    echo "Next steps:"
    echo "  1. Update configuration in apps/web/.env"
    echo "  2. Run: ./scripts/appmeee.sh dev"
    echo ""
}

cmd_dev() {
    print_header "Starting Development Environment"

    check_prerequisites

    # Start Matrix infrastructure
    start_matrix

    # Start web app
    start_web_dev

    echo ""
    print_success "Development environment started!"
    echo ""
    echo "Services:"
    echo "  - Web App:    https://localhost:3000"
    echo "  - Synapse:    http://localhost:8008"
    echo ""
    echo "Press Ctrl+C to stop"

    # Wait for interrupt
    wait
}

cmd_build() {
    print_header "Building All Components"

    check_prerequisites

    build_web

    if [[ "$OSTYPE" == "darwin"* ]]; then
        build_desktop
    fi

    print_success "Build complete!"
}

cmd_start() {
    print_header "Starting Production Environment"

    start_matrix
    start_web_prod

    print_success "Production environment started!"
}

cmd_stop() {
    print_header "Stopping All Services"

    # Stop web app
    pkill -f "next-server" 2>/dev/null || true
    pkill -f "node.*apps/web" 2>/dev/null || true

    # Stop desktop app
    pkill -f "AppMeee Desktop" 2>/dev/null || true
    pkill -f "mautrix-imessage" 2>/dev/null || true

    # Stop Matrix
    stop_matrix

    print_success "All services stopped"
}

cmd_status() {
    print_header "Service Status"

    echo "Matrix Infrastructure:"
    matrix_status
    echo ""

    echo "Application Processes:"
    pgrep -fl "next-server|AppMeee|mautrix" 2>/dev/null || echo "  No app processes running"
}

cmd_logs() {
    local service="${1:-synapse}"

    case "$service" in
        synapse)
            $CONTAINER_ENGINE logs -f appmeee-synapse
            ;;
        whatsapp|discord|slack|signal)
            $CONTAINER_ENGINE logs -f "appmeee-bridge-$service"
            ;;
        imessage)
            tail -f "$HOME/Library/Application Support/appmeee-desktop/mautrix-imessage/logs/mautrix-imessage.log"
            ;;
        web)
            print_info "Web logs appear in the terminal where 'pnpm dev' is running"
            ;;
        *)
            print_error "Unknown service: $service"
            echo "Available: synapse, whatsapp, discord, slack, signal, imessage, web"
            ;;
    esac
}

cmd_reset() {
    print_header "Reset All Data"

    print_warning "This will delete ALL data including:"
    echo "  - Matrix homeserver data"
    echo "  - Bridge databases"
    echo "  - Application database"
    echo ""
    read -p "Are you sure? (y/N) " -n 1 -r
    echo

    if [[ $REPLY =~ ^[Yy]$ ]]; then
        cmd_stop

        # Remove Matrix data
        $CONTAINER_ENGINE volume rm appmeee-synapse-db-data 2>/dev/null || true

        # Remove bridge databases
        rm -f "$PROJECT_ROOT/apps/desktop/resources/bridges/"*/*.db 2>/dev/null || true
        rm -f "$HOME/Library/Application Support/appmeee-desktop/mautrix-imessage/"*.db 2>/dev/null || true

        # Reset app database
        reset_database

        print_success "All data reset"
    else
        print_info "Reset cancelled"
    fi
}

cmd_help() {
    cat << 'EOF'

  ╔═══════════════════════════════════════════════════════════════════╗
  ║                                                                   ║
  ║     █████╗ ██████╗ ██████╗ ███╗   ███╗███████╗███████╗███████╗   ║
  ║    ██╔══██╗██╔══██╗██╔══██╗████╗ ████║██╔════╝██╔════╝██╔════╝   ║
  ║    ███████║██████╔╝██████╔╝██╔████╔██║█████╗  █████╗  █████╗     ║
  ║    ██╔══██║██╔═══╝ ██╔═══╝ ██║╚██╔╝██║██╔══╝  ██╔══╝  ██╔══╝     ║
  ║    ██║  ██║██║     ██║     ██║ ╚═╝ ██║███████╗███████╗███████╗   ║
  ║    ╚═╝  ╚═╝╚═╝     ╚═╝     ╚═╝     ╚═╝╚══════╝╚══════╝╚══════╝   ║
  ║                                                                   ║
  ║           Unified Messaging for Busy Professionals                ║
  ║                                                                   ║
  ╚═══════════════════════════════════════════════════════════════════╝

Usage: ./scripts/appmeee.sh [command]

Commands:
  setup       First-time setup (install dependencies, configure environment)
  dev         Start development environment (Matrix + Web app)
  build       Build all components for production
  start       Start production environment
  stop        Stop all services
  status      Show status of all services
  logs        Show logs (usage: logs [synapse|web|whatsapp|discord|slack|signal|imessage])
  reset       Reset all data (WARNING: destructive)
  help        Show this help message

Environment Variables:
  CONTAINER_ENGINE    Container engine to use (podman or docker, default: podman)

Examples:
  ./scripts/appmeee.sh setup          # First-time setup
  ./scripts/appmeee.sh dev            # Start dev environment
  ./scripts/appmeee.sh build          # Build for production
  ./scripts/appmeee.sh logs synapse   # View Synapse logs
  ./scripts/appmeee.sh status         # Check service status

Documentation: https://github.com/DrDrewCain/miniature-app-tree

EOF
}

#===============================================================================
# Main Entry Point
#===============================================================================

main() {
    local command="${1:-help}"
    shift || true

    case "$command" in
        setup)
            cmd_setup
            ;;
        dev)
            cmd_dev
            ;;
        build)
            cmd_build
            ;;
        start)
            cmd_start
            ;;
        stop)
            cmd_stop
            ;;
        status)
            cmd_status
            ;;
        logs)
            cmd_logs "$@"
            ;;
        reset)
            cmd_reset
            ;;
        help|--help|-h)
            cmd_help
            ;;
        *)
            print_error "Unknown command: $command"
            cmd_help
            exit 1
            ;;
    esac
}

# Run main function
main "$@"
