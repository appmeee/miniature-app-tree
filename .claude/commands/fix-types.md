# Fix TypeScript Errors

Run type checking and fix all errors.

## Commands

```bash
# Check all packages
pnpm check-types

# Check specific app
pnpm -F appmeee-web check-types
pnpm -F appmeee-desktop type-check
```

## Common Fixes

### Missing types

```typescript
// Bad
const data = response.json();

// Good
interface ResponseData {
  id: string;
  name: string;
}
const data: ResponseData = await response.json();
```

### Nullable access

```typescript
// Bad
user.name.toUpperCase();

// Good
user?.name?.toUpperCase() ?? "";
// OR
if (user?.name) {
  user.name.toUpperCase();
}
```

### Event handlers

```typescript
// Bad
onClick={(e) => handleClick(e)}

// Good
onClick={(e: React.MouseEvent<HTMLButtonElement>) => handleClick(e)}
```

### Async functions

```typescript
// Bad
async function getData() {
  return fetch("/api/data");
}

// Good
async function getData(): Promise<Response> {
  return fetch("/api/data");
}
```

After fixing, run `pnpm check-types` again to verify all errors are resolved.
