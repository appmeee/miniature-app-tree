# Security & Compliance Documentation

## Data Flow Overview

```
User Device                    AppMeee Platform                External Services
┌─────────────┐               ┌──────────────────┐             ┌─────────────────┐
│  Browser    │◄─────────────►│  Next.js Web     │◄───────────►│  Gmail API      │
│  (React)    │  TLS 1.3      │  (Vercel)        │  OAuth 2.0  │  Discord API    │
│             │               │                  │             │  Slack API      │
│  IndexedDB  │               │  PostgreSQL      │             │  Matrix Server  │
│  (Crypto)   │               │  (Encrypted)     │             │                 │
└─────────────┘               └──────────────────┘             └─────────────────┘
      │                              │
      │                              ▼
      │                       ┌──────────────────┐
      │                       │  Matrix Synapse  │
      │                       │  (E2E Encrypted) │
      │                       │                  │
      └──────────────────────►│  Bridges:        │
           WebSocket          │  - iMessage      │
           (E2E)              │  - WhatsApp      │
                              │  - Discord       │
                              └──────────────────┘
```

## Data Storage Locations

### 1. PostgreSQL Database (Primary)

| Data Type | Encryption | Notes |
|-----------|------------|-------|
| Message content | AES-256-GCM | Encrypted before storage |
| Message HTML | AES-256-GCM | Encrypted before storage |
| OAuth tokens | AES-256-GCM | Using ENCRYPTION_KEY |
| Matrix access tokens | AES-256-GCM | Using ENCRYPTION_KEY |
| User passwords | bcrypt | Hashed, not encrypted |
| Recovery keys | AES-256-GCM | Encrypted with passphrase |

### 2. Browser Storage (Client-side)

| Storage | Data | Encryption |
|---------|------|------------|
| IndexedDB | Matrix crypto keys | Browser-level |
| localStorage | Recovery key cache | AES-256-GCM (device-bound) |
| localStorage | Settings | Unencrypted (non-sensitive) |
| sessionStorage | Temporary state | Cleared on close |

### 3. Matrix Homeserver

| Data | Encryption |
|------|------------|
| Room messages | E2E (Megolm) when enabled |
| Device keys | Olm (D2D encryption) |
| Secret storage | Recovery key protected |

## Encryption Implementation

### Message Content Encryption

```typescript
// Location: lib/security/encryption.ts

// Prefix identifies encrypted content
const MESSAGE_ENCRYPTION_PREFIX = 'enc:v1:'

// Encryption uses AES-256-GCM with:
// - 32-byte random salt
// - 16-byte random IV
// - 16-byte GCM auth tag
// - Key derived via scrypt (100,000 iterations)
```

### Recovery Key Encryption (localStorage)

```typescript
// Location: components/providers/matrix/utils/storage.ts

// Uses Web Crypto API with:
// - Device-specific key derived from origin
// - PBKDF2 key derivation (100,000 iterations)
// - AES-256-GCM encryption
// - 12-byte random IV per encryption
```

## Data Retention

### Message Retention Policy

```
Default: 365 days
Minimum: 30 days (safety limit)
Cleanup: Batch deletion (max 1000/run)
Audit: All deletions logged
```

### Audit Log Retention

```
INFO/WARNING: 30 days
ERROR/SECURITY/CRITICAL: 90 days
```

## Security Controls

### Authentication

- NextAuth.js 5.0 with JWT sessions
- OAuth 2.0 for external services
- bcrypt password hashing (10 rounds)
- Rate limiting on auth endpoints

### Authorization

- Session-based access control
- User isolation (users can only access their data)
- API key protection for maintenance endpoints

### Transport Security

- TLS 1.3 enforced
- HSTS headers
- CSP headers for XSS protection
- X-Frame-Options: DENY

### Audit Logging

All security-relevant events logged:
- Login attempts (success/failure)
- OAuth connections
- Data access
- Message retention cleanup
- Error events

## GDPR Compliance

### Data Subject Rights

| Right | Implementation |
|-------|---------------|
| Access | Export via API |
| Rectification | Edit via UI |
| Erasure | User deletion cascades |
| Portability | JSON export available |
| Restriction | Account deactivation |

### Data Processing

- Lawful basis: Consent (account creation)
- Purpose limitation: Messaging only
- Data minimization: Only essential data stored
- Accuracy: User can update profile
- Storage limitation: Retention policy
- Security: Encryption at rest

## Environment Variables (Required)

```bash
# Encryption
ENCRYPTION_KEY=          # 32 hex chars, AES-256 key

# Database
DATABASE_URL=            # PostgreSQL connection

# Auth
NEXTAUTH_SECRET=         # Session signing key

# Maintenance
MAINTENANCE_API_KEY=     # For retention cleanup endpoint
```

## Incident Response

### Data Breach Protocol

1. Identify scope of breach
2. Contain and remediate
3. Notify affected users (within 72 hours)
4. Report to supervisory authority if required
5. Document incident and response

### Key Compromise

If ENCRYPTION_KEY is compromised:
1. Generate new key
2. Re-encrypt all credentials
3. Rotate OAuth tokens
4. Audit access logs
5. Notify affected users

## Compliance Checklist

- [x] Message content encrypted at rest
- [x] Recovery keys encrypted in localStorage
- [x] OAuth tokens encrypted
- [x] Audit logging enabled
- [x] Message retention policy
- [x] HTTPS enforced
- [x] Security headers configured
- [x] Rate limiting enabled
- [ ] Regular penetration testing
- [ ] SOC 2 Type II certification
- [ ] Annual security review

## Contact

Security issues: security@appmeee.com
DPO contact: privacy@appmeee.com
