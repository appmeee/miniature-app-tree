# Contributing to AppMeee

Thank you for your interest in contributing to AppMeee! This document provides guidelines and instructions for contributing.

## Code of Conduct

By participating in this project, you agree to maintain a respectful and inclusive environment for everyone.

## Getting Started

### Prerequisites

- Node.js 24 (22.12 or newer works)
- pnpm 10+
- Docker (for running the full stack)
- macOS (for desktop app development)

### Development Setup

```bash
# Clone the repository
git clone https://github.com/appmeee/miniature-app-tree.git
cd miniature-app-tree

# Install dependencies
pnpm install

# Set up environment (the README's Configuration section lists the values)
cp .env.example apps/web/.env
# Edit apps/web/.env with your values

# Start the local database and Matrix server
pnpm matrix:up

# Generate the Prisma client and create the tables
cd apps/web && pnpm db:generate && pnpm db:push

# Start development server
pnpm dev --hostname 127.0.0.1
```

## Development Workflow

### Branch Naming

- `feature/` - New features
- `fix/` - Bug fixes
- `chore/` - Maintenance tasks
- `refactor/` - Code refactoring
- `docs/` - Documentation updates

### Commit Messages

Use clear, descriptive commit messages:

```
feat: add WhatsApp message reactions
fix: resolve Discord sync issue
chore: update dependencies
docs: improve README setup instructions
```

### Pull Request Process

1. Fork the repository
2. Create a feature branch from `main`
3. Make your changes
4. Run tests and linting:
   ```bash
   pnpm lint
   pnpm check-types
   ```
5. Commit with clear messages
6. Push to your fork
7. Open a Pull Request

### PR Guidelines

- Provide a clear description of changes
- Reference any related issues
- Include screenshots for UI changes
- Ensure CI passes
- Request review from maintainers

## Code Style

### TypeScript

- Use strict mode
- Prefer functional patterns
- Use meaningful variable names
- Keep functions small and focused
- No `any` types - use `unknown` with type guards

### React

- Use functional components with hooks
- Follow the existing component structure
- Use Tailwind CSS for styling
- Keep components focused and reusable

### File Structure

```
apps/web/
├── app/              # Next.js App Router pages
├── components/       # React components
├── lib/              # Utilities and services
│   ├── integrations/ # Platform integrations
│   └── agent/        # AI agent system
└── prisma/           # Database schema
```

## Testing

### Running Tests

```bash
# Unit tests
pnpm test

# E2E tests
cd apps/web && pnpm test:e2e

# Type checking
pnpm check-types
```

### Writing Tests

- Add tests for new features
- Maintain existing test coverage
- Use descriptive test names

## Adding Integrations

### OAuth Integration

1. Add credentials to `.env.example`
2. Create integration in `apps/web/lib/integrations/`
3. Add OAuth route in `apps/web/app/api/auth/`
4. Update the sidebar and connection UI

### Matrix Bridge

1. Add bridge to `docker-compose.yml`
2. Configure bridge registration
3. Add bridge handling in Matrix provider

## Documentation

- Update README for user-facing changes
- Add JSDoc comments for public APIs
- Update CHANGELOG for releases

## Questions?

Open an issue for questions or discussions about contributing.

Thank you for contributing!
