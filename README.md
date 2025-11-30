# AppMeee - Unified Messaging Platform

A real-time synchronous messaging platform that unifies multiple communication channels (Gmail, Slack, Discord, and more) into a single, powerful interface.

## Features

- **Unified Inbox**: View all messages from different platforms in one place
- **Smart Reply**: AI-powered reply suggestions using LLMs
- **Real-time Sync**: Instant updates across all connected channels
- **Multi-Channel Support**: Gmail, Slack, Discord (more coming soon)
- **Modern UI**: Clean, responsive interface built with Next.js and Tailwind CSS
- **Zero Trust Security**: Enterprise-grade security with continuous verification

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js with OAuth providers
- **UI**: Tailwind CSS + shadcn/ui components
- **Real-time**: Supabase Realtime
- **Background Jobs**: Trigger.dev
- **Monorepo**: Turborepo with Bun

## Project Structure

```
AppMeee/
├── apps/
│   └── web/                 # Main Next.js application
│       ├── app/             # App router pages and layouts
│       ├── components/      # React components
│       │   ├── ui/         # Base UI components
│       │   ├── sidebar/    # Sidebar components
│       │   ├── inbox/      # Inbox components
│       │   └── conversation/ # Conversation view components
│       ├── lib/            # Utilities and configurations
│       │   ├── auth/       # NextAuth configuration
│       │   ├── db/         # Database client
│       │   └── integrations/ # Channel integrations
│       └── prisma/         # Database schema
└── packages/               # Shared packages
    ├── ui/                # Shared UI components
    ├── eslint-config/     # ESLint configuration
    └── typescript-config/ # TypeScript configuration
```

## Getting Started

### Prerequisites

- Node.js 18+ and Bun
- PostgreSQL database
- OAuth credentials for:
  - Google (Gmail integration)
  - Slack
  - Discord

### Environment Setup

1. Copy the environment example file:
```bash
cp apps/web/.env.example apps/web/.env
```

2. Fill in your environment variables in `apps/web/.env`:
   - Database connection string
   - NextAuth secret
   - OAuth credentials for each platform
   - Supabase credentials
   - OpenAI API key

### Installation

```bash
# Install dependencies
bun install

# Generate Prisma client
cd apps/web
bun run db:generate

# Push database schema
bun run db:push
```

### Development

```bash
# Run all apps in development mode
bun dev

# Run only the web app
cd apps/web
bun dev
```

The application will be available at http://localhost:3000

### Build

```bash
# Build all apps
bun build

# Build only the web app
cd apps/web
bun build
```

## OAuth Setup

### Gmail
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Gmail API
4. Create OAuth 2.0 credentials
5. Add redirect URI: `http://localhost:3000/api/auth/callback/google`

### Slack
1. Go to [Slack API](https://api.slack.com/apps)
2. Create a new app
3. Add OAuth redirect URL: `http://localhost:3000/api/auth/callback/slack`
4. Request necessary scopes

### Discord
1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application
3. Add OAuth2 redirect: `http://localhost:3000/api/auth/callback/discord`

## Security Features (Zero Trust Architecture)

AppMeee implements comprehensive Zero Trust security controls:

### Authentication & Authorization
- **Continuous Verification**: Every request is authenticated and authorized
- **Session Management**: Automatic session expiry and renewal
- **Device Fingerprinting**: Detects and alerts on device changes

### Data Protection
- **Encryption at Rest**: All sensitive data (OAuth tokens, credentials) encrypted using AES-256-GCM
- **Encryption in Transit**: TLS 1.3 for all communications
- **Secure Token Storage**: Encrypted storage of authentication tokens

### API Security
- **Rate Limiting**: Prevents abuse with configurable limits per endpoint
- **Input Validation**: All inputs validated using Zod schemas
- **CSRF Protection**: Built-in CSRF protection for all state-changing operations

### Security Headers
- **Content Security Policy**: Prevents XSS attacks
- **Strict Transport Security**: Forces HTTPS connections
- **X-Frame-Options**: Prevents clickjacking
- **X-Content-Type-Options**: Prevents MIME type sniffing

### Audit & Monitoring
- **Comprehensive Audit Logging**: All access attempts logged
- **Real-time Monitoring**: Track authentication events and API usage
- **Security Alerts**: Automatic alerts for suspicious activity

### Environment Variables
```bash
# Security Configuration
ENCRYPTION_KEY="your-32-character-encryption-key"  # Generate with: openssl rand -hex 32
```

## Deployment

### Vercel Deployment

1. Install Vercel CLI:
```bash
npm i -g vercel
```

2. Link to Vercel project:
```bash
vercel link
```

3. Deploy to production:
```bash
vercel --prod
```

### Environment Variables for Vercel

Add these environment variables in your Vercel project settings:

- `DATABASE_URL` - PostgreSQL connection string
- `NEXTAUTH_URL` - Your production URL
- `NEXTAUTH_SECRET` - Generate with `openssl rand -base64 32`
- OAuth credentials for each provider
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key

### Supabase Setup

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Get your project URL and anon key from project settings
3. Enable Row Level Security (RLS) on all tables
4. Set up real-time subscriptions for messages table

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License