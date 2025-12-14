# Production Proxy/VPN Configuration for AWS Deployment

When deploying AppMeee to AWS or any cloud provider, you'll need to configure proxy/VPN for the bridges. Without this, your server's IP will be exposed to WhatsApp, Signal, Telegram, etc., which can lead to:

- IP bans from messaging services
- Privacy concerns (your server IP linked to accounts)
- Cloud IPs often flagged as suspicious by services

## Options Comparison

| Option | Latency | Privacy | Cost | Complexity |
|--------|---------|---------|------|------------|
| Tor (Recommended) | +200-500ms | Excellent | Free | Low |
| Residential Proxy | +50-100ms | Good | $50-200/mo | Medium |
| VPN on Server | +20-50ms | Good | $5-15/mo | Medium |
| No Proxy | 0ms | Poor | Free | None |

## Option 1: Tor Proxy (Recommended)

Add to `docker-compose.yml`:

```yaml
services:
  # Add before other services
  tor:
    image: dperson/torproxy:latest
    container_name: appmeee-tor
    restart: unless-stopped
    environment:
      - TZ=UTC
      - EXITNODE=0
    healthcheck:
      test: ["CMD-SHELL", "curl --socks5 localhost:9050 -s https://check.torproject.org/api/ip | grep -q IsTor || exit 1"]
      interval: 60s
      timeout: 15s
      retries: 3
      start_period: 30s
    networks:
      - appmeee-matrix
    deploy:
      resources:
        limits:
          memory: 256M
```

Then configure each bridge's `config.yaml`:

```yaml
network:
  proxy: socks5://appmeee-tor:9050
```

### Bridges to Configure:
- `bridges/whatsapp/config.yaml`
- `bridges/signal/config.yaml`
- `bridges/telegram/config.yaml`
- `bridges/discord/config.yaml` (optional - Discord is less strict)
- `bridges/slack/config.yaml` (optional - Slack uses OAuth)

## Option 2: Residential Proxy

If you need lower latency, use a residential proxy service:

### Recommended Providers:
- **Bright Data** (formerly Luminati) - Enterprise grade
- **Smartproxy** - Good balance of cost/quality
- **IPRoyal** - Budget option

Configure in each bridge's `config.yaml`:

```yaml
network:
  proxy: socks5://username:password@proxy.provider.com:port
  # Or HTTP proxy:
  # proxy: http://username:password@proxy.provider.com:port
```

## Option 3: VPN on Server (WireGuard)

Install WireGuard on your EC2 instance:

```bash
# On Ubuntu/Debian EC2
sudo apt update && sudo apt install wireguard

# Import your VPN config (from NordVPN, Mullvad, etc.)
sudo cp your-vpn.conf /etc/wireguard/wg0.conf
sudo systemctl enable wg-quick@wg0
sudo systemctl start wg-quick@wg0
```

No bridge config changes needed - all traffic routes through VPN.

### NordVPN on Linux Server:
```bash
# Install NordVPN CLI
sh <(curl -sSf https://downloads.nordcdn.com/apps/linux/install.sh)

# Login and connect
nordvpn login
nordvpn connect
```

## Option 4: AWS-Specific Solutions

### Using AWS NAT Gateway with Elastic IP
- Gives consistent IP (won't change)
- Still looks like AWS IP (may get flagged)
- Cost: ~$30/month + data transfer

### Using AWS Client VPN
- Route traffic through VPN endpoint
- More complex setup
- Cost: $0.10/hour + connection fees

## Security Configuration Already Applied

Your bridges are already configured with security best practices:

```yaml
encryption:
  allow: true
  default: true
  require: true  # Drop unencrypted messages

verification_levels:
  receive: cross-signed-tofu
  send: cross-signed-tofu
  share: cross-signed-tofu

delete_keys:
  ratchet_on_decrypt: true        # Forward secrecy
  delete_fully_used_on_decrypt: true
  delete_prev_on_new_session: true
  periodically_delete_expired: true

rotation:
  enable_custom: true
  milliseconds: 86400000  # 1 day rotation
```

## Quick Setup Script for Production

Save as `setup-tor-proxy.sh`:

```bash
#!/bin/bash

# Add Tor to docker-compose (run from docker/ directory)
cat >> docker-compose.yml << 'EOF'

  # Tor SOCKS5 Proxy
  tor:
    image: dperson/torproxy:latest
    container_name: appmeee-tor
    restart: unless-stopped
    networks:
      - appmeee-matrix
EOF

# Configure all bridges to use Tor
for bridge in whatsapp signal telegram discord slack; do
  config="bridges/$bridge/config.yaml"
  if [ -f "$config" ]; then
    sed -i 's/proxy: null/proxy: socks5:\/\/appmeee-tor:9050/' "$config"
    echo "Configured $bridge to use Tor proxy"
  fi
done

echo "Done! Run 'docker-compose up -d' to start with Tor proxy"
```

## Testing Proxy Configuration

After setup, verify the proxy is working:

```bash
# Check Tor is running
docker logs appmeee-tor

# Verify bridge is using proxy (check bridge logs)
docker logs appmeee-bridge-whatsapp 2>&1 | grep -i proxy

# Test Tor connectivity
docker exec appmeee-tor curl --socks5 localhost:9050 https://check.torproject.org/api/ip
```

## Troubleshooting

### Bridge can't connect through Tor
- Ensure Tor container is healthy: `docker ps`
- Check Tor logs: `docker logs appmeee-tor`
- Verify network connectivity: bridges and Tor must be on same docker network

### Slow performance with Tor
- This is expected (~200-500ms extra latency)
- Consider residential proxy if speed is critical
- Tor circuits change every 10 minutes, may cause brief disconnects

### WhatsApp/Signal banning IP
- Rotate Tor circuit: `docker exec appmeee-tor killall -HUP tor`
- If persistent, switch to residential proxy
- Some services actively block Tor exit nodes

## Local Development

When developing locally with a VPN (like NordVPN on your Mac):
- No proxy configuration needed
- Your VPN already protects bridge connections
- Leave `proxy: null` in bridge configs

---

Last updated: December 2024
