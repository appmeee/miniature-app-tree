# iMessage & SMS Integration Guide

## Overview

Integrating iMessage and SMS into AppMeee is technically possible but comes with significant platform-specific limitations and considerations.

## macOS Integration Options

### 1. AppleScript Method (macOS Only)
The most straightforward approach for macOS:

```javascript
// Example using Node.js child_process
import { exec } from 'child_process';

// Send iMessage
const sendIMessage = (phoneNumber, message) => {
  const script = `
    tell application "Messages"
      send "${message}" to buddy "${phoneNumber}" of service "iMessage"
    end tell
  `;

  exec(`osascript -e '${script}'`, (error, stdout, stderr) => {
    if (error) console.error('Error sending message:', error);
  });
};

// Read recent messages
const readMessages = () => {
  const script = `
    tell application "Messages"
      set messageList to {}
      repeat with i from 1 to count of chats
        set theChat to chat i
        set theMessages to messages of theChat
        repeat with j from 1 to count of theMessages
          set theMessage to item j of theMessages
          set messageRecord to {
            text: text of theMessage,
            date: date of theMessage,
            sender: sender of theMessage
          }
          set end of messageList to messageRecord
        end repeat
      end repeat
      return messageList
    end tell
  `;

  return new Promise((resolve, reject) => {
    exec(`osascript -e '${script}'`, (error, stdout) => {
      if (error) reject(error);
      else resolve(stdout);
    });
  });
};
```

### 2. Database Access Method (Advanced)
Direct access to Messages database:

```javascript
// Path to Messages database
const DB_PATH = '~/Library/Messages/chat.db';

// Use better-sqlite3 or similar
import Database from 'better-sqlite3';

const db = new Database(DB_PATH, { readonly: true });

// Query messages
const getRecentMessages = () => {
  const query = `
    SELECT
      message.text,
      message.date,
      message.is_from_me,
      handle.id as sender
    FROM message
    JOIN handle ON message.handle_id = handle.ROWID
    ORDER BY message.date DESC
    LIMIT 100
  `;

  return db.prepare(query).all();
};
```

### 3. Messages Framework (Swift/Objective-C)
For deeper integration, use native macOS frameworks:

```swift
import Messages

// This would require building a native macOS helper app
class MessagesIntegration {
    func sendMessage(to recipient: String, content: String) {
        // Implementation using Messages framework
    }

    func fetchRecentMessages() -> [Message] {
        // Implementation to fetch messages
    }
}
```

## Implementation in AppMeee

### 1. Create Native Helper App
Build a lightweight macOS app that handles Messages integration:

```typescript
// apps/native/messages-helper/src/index.ts
import { app, BrowserWindow, ipcMain } from 'electron';
import { exec } from 'child_process';

// IPC handlers for message operations
ipcMain.handle('send-message', async (event, { recipient, message }) => {
  // AppleScript implementation
});

ipcMain.handle('fetch-messages', async () => {
  // Database query implementation
});
```

### 2. API Integration Layer
Create an API that communicates with the native helper:

```typescript
// apps/web/app/api/messages/imessage/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // Communicate with native helper via WebSocket or HTTP
  const messages = await fetchFromNativeHelper();
  return NextResponse.json(messages);
}

export async function POST(req: NextRequest) {
  const { recipient, message } = await req.json();
  // Send via native helper
  const result = await sendViaHelper(recipient, message);
  return NextResponse.json(result);
}
```

### 3. Real-time Sync
Use FSEvents to watch for database changes:

```typescript
// Watch for Messages database changes
import { FSWatcher } from 'chokidar';

const watcher = new FSWatcher({
  paths: ['~/Library/Messages/chat.db'],
  persistent: true
});

watcher.on('change', async () => {
  // Fetch new messages and sync to Supabase
  const newMessages = await fetchRecentMessages();
  await syncToSupabase(newMessages);
});
```

## Security & Privacy Considerations

### 1. macOS Permissions
- **Full Disk Access**: Required to read Messages database
- **Automation Permission**: Required for AppleScript
- **Privacy Settings**: User must grant explicit permissions

### 2. App Notarization
- Native helper app must be signed and notarized
- Requires Apple Developer account
- Must pass Apple's security review

### 3. User Consent
- Clearly explain data access in privacy policy
- Implement opt-in mechanism
- Allow users to revoke access

## Alternative Approaches

### 1. Beeper/Matrix Bridge
Use existing open-source bridges:
- [matrix-imessage](https://github.com/mautrix/imessage)
- Requires self-hosting Matrix server
- More complex but cross-platform

### 2. CloudKit Sync (Limited)
- Only works for messages backed up to iCloud
- Very limited API access
- Not recommended for real-time

### 3. iOS Shortcuts Integration
- User creates shortcuts to forward messages
- Less seamless but more privacy-friendly
- Works across iOS/macOS

## Implementation Roadmap

1. **Phase 1: Proof of Concept**
   - AppleScript integration for sending
   - Basic database reading
   - Manual permission setup

2. **Phase 2: Native Helper**
   - Electron app with proper permissions
   - Automated setup flow
   - Background sync service

3. **Phase 3: Full Integration**
   - Real-time message sync
   - Two-way communication
   - Rich media support

## Code Example: Basic Integration

```typescript
// lib/integrations/imessage.ts
export class IMessageIntegration {
  private dbPath = '~/Library/Messages/chat.db';

  async getRecentChats(limit = 10) {
    // Implementation
  }

  async sendMessage(recipient: string, text: string) {
    return new Promise((resolve, reject) => {
      const script = `
        on run {targetBuddy, targetMessage}
          tell application "Messages"
            send targetMessage to buddy targetBuddy of service "iMessage"
          end tell
        end run
      `;

      exec(
        `osascript -e '${script}' '${recipient}' '${text}'`,
        (error, stdout) => {
          if (error) reject(error);
          else resolve(stdout);
        }
      );
    });
  }

  async syncToAppMeee() {
    const messages = await this.getRecentChats();
    // Transform and sync to Supabase
  }
}
```

## Limitations

1. **macOS Only**: No Windows/Linux support
2. **Local Only**: Requires app running on Mac with Messages
3. **SMS**: Only if Mac receives SMS via Continuity
4. **Privacy**: Cannot be deployed as web-only service
5. **App Store**: Likely rejection for Mac App Store

## Recommendations

For MVP:
1. Start with AppleScript for sending messages
2. Add read-only database access for viewing
3. Create clear documentation for permissions
4. Consider Electron wrapper for better UX

For Production:
1. Build proper native integration
2. Implement secure permission flow
3. Add extensive error handling
4. Consider alternative platforms (Beeper, etc.)