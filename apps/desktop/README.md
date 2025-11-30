# AppMeee Desktop Companion

A secure desktop companion app that enables iMessage integration for AppMeee without storing messages in the cloud.

## Features

- **Local-only message storage** - Messages never leave your device
- **Real-time sync** - WebSocket connection for instant updates
- **Zero Trust architecture** - API key authentication required
- **macOS native integration** - Direct access to Messages.app
- **Privacy-first** - No cloud storage, no message persistence

## Installation

1. **Install dependencies:**
   ```bash
   cd apps/desktop
   bun install
   ```

2. **Build the app:**
   ```bash
   bun run build
   ```

3. **Run in development:**
   ```bash
   bun run dev
   ```

## Required Permissions

The desktop app requires these macOS permissions:

1. **Full Disk Access**
   - Go to System Settings > Privacy & Security > Full Disk Access
   - Add AppMeee Desktop to the list

2. **Automation (Messages)**
   - Go to System Settings > Privacy & Security > Automation
   - Allow AppMeee Desktop to control Messages

## Configuration

The app runs an API server on `http://localhost:3456` by default.

### Generate API Key

On first run, the app will generate a secure API key. You can find it in:
- Settings window in the app
- Or in the config file: `~/Library/Application Support/appmeee-desktop/config.json`

### Connect from Web App

In your web app, use the desktop client:

```typescript
import { AppMeeeDesktopClient } from '@/lib/desktop/client';

const client = new AppMeeeDesktopClient({
  apiKey: 'your-api-key-here',
  url: 'http://localhost:3456', // Default
  onNewMessage: (message) => {
    console.log('New message:', message);
  }
});

// Get recent messages
const messages = await client.getMessages(50);

// Send a message
await client.sendMessage('+1234567890', 'Hello from AppMeee!');
```

## API Endpoints

### REST API

- `GET /health` - Health check
- `GET /api/permissions` - Check required permissions
- `GET /api/messages?limit=50` - Get recent messages
- `GET /api/conversations?limit=20` - Get conversations
- `POST /api/messages/send` - Send a message

### WebSocket Events

- `get-messages` - Fetch messages in real-time
- `get-conversations` - Fetch conversations
- `send-message` - Send a message
- `new-message` - Receive new message notifications

## Security

- All API requests require `X-API-Key` header
- WebSocket connections authenticated via token
- Messages are never stored in any database
- All data stays on your local machine

## Building for Distribution

1. **Code sign the app:**
   ```bash
   # Requires Apple Developer certificate
   bun run dist
   ```

2. **The built app will be in:**
   ```
   release/AppMeee Desktop-1.0.0.dmg
   ```

## Development

### File Structure

```
apps/desktop/
├── src/
│   ├── main/           # Main process
│   │   ├── index.ts    # App entry point
│   │   └── services/   # Core services
│   ├── preload/        # Preload scripts
│   └── renderer/       # UI (if needed)
├── build/              # Build assets
└── release/            # Distribution files
```

### Adding New Features

1. **Main Process**: Add services in `src/main/services/`
2. **IPC Handlers**: Add in `src/main/index.ts`
3. **Preload API**: Expose in `src/preload/index.ts`

## Troubleshooting

### "Full Disk Access Required"
- Open System Settings > Privacy & Security > Full Disk Access
- Click the lock to make changes
- Add AppMeee Desktop (drag the app from Applications)

### "Cannot connect to Messages"
- Ensure Messages.app is installed and configured
- Grant Automation permission in System Settings

### "Connection refused"
- Check if the desktop app is running
- Verify the API key is correct
- Ensure no firewall is blocking port 3456

## License

MIT