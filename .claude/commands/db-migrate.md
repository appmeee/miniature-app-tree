# Database Migration

Make database schema changes for: $ARGUMENTS

## Steps

1. **Edit Schema**

   ```bash
   # Open schema file
   apps/web/prisma/schema.prisma
   ```

2. **Generate Migration**

   ```bash
   cd apps/web
   pnpm db:push        # For dev (no migration file)
   # OR
   npx prisma migrate dev --name descriptive_name  # For production
   ```

3. **Regenerate Client**

   ```bash
   pnpm db:generate
   ```

4. **Verify**
   ```bash
   pnpm db:studio      # Open Prisma Studio to inspect
   ```

## Schema Patterns

### New Model

```prisma
model NewModel {
  id        String   @id @default(cuid())
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}
```

### New Enum

```prisma
enum NewType {
  VALUE_ONE
  VALUE_TWO
}
```

### Add Field to Existing Model

```prisma
// Add with default for existing rows
newField String @default("")

// Or make nullable
newField String?
```

## Checklist

- [ ] Added appropriate indexes for query patterns
- [ ] Relations have correct onDelete behavior
- [ ] New fields have defaults or are nullable
- [ ] Enum values are SCREAMING_SNAKE_CASE
- [ ] Client regenerated after changes
