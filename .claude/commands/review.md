# Code Review

Review the code changes for:

## Security

- [ ] No hardcoded secrets or API keys
- [ ] Input validation on all API endpoints
- [ ] Proper authentication checks
- [ ] No SQL injection vulnerabilities
- [ ] XSS prevention in place

## Code Quality

- [ ] TypeScript types are correct and explicit
- [ ] No `any` types without justification
- [ ] Error handling is comprehensive
- [ ] No console.log statements (use proper logging)
- [ ] Functions are small and single-purpose

## Performance

- [ ] No N+1 query problems
- [ ] Appropriate use of indexes
- [ ] No unnecessary re-renders in React components
- [ ] Large lists are virtualized or paginated

## Architecture

- [ ] Follows existing patterns in the codebase
- [ ] No circular dependencies
- [ ] Proper separation of concerns

$ARGUMENTS
