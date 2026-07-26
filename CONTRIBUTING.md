# Contributing Guidelines

## Development Setup

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 14+ (or use Docker)
- Redis 6+ (or use Docker)

### Initial Setup

```bash
# Clone repository
git clone <repo-url>
cd multi-tenant-saas

# Copy environment file
cp .env.example .env

# Install dependencies
npm install

# Start services with Docker Compose
docker-compose up -d

# Run migrations
npm run migrate

# Seed development data
npm run seed

# Start development servers
npm run dev
```

## Code Standards

### TypeScript

- Use strict mode (`"strict": true`)
- Define interfaces for all objects
- Avoid `any` type - use `unknown` and type guards instead
- Use type unions over enums when possible

### Naming Conventions

```typescript
// Classes and types: PascalCase
class UserService {}
interface UserResponse {}
type UserRole = 'admin' | 'user';

// Functions and variables: camelCase
function getUserById() {}
const userId = '123';

// Constants: UPPER_SNAKE_CASE
const MAX_RETRIES = 3;
const DEFAULT_TIMEOUT = 5000;

// Files: kebab-case
user.service.ts
user.entity.ts
```

### Code Organization

```typescript
// Order of class members:
// 1. Static properties
// 2. Instance properties (private, then public)
// 3. Constructor
// 4. Public methods
// 5. Protected methods
// 6. Private methods
```

### Async/Await

Always use `async/await` over `.then()` chains:

```typescript
// ✅ Good
async function getUser(id: string) {
  const user = await userRepository.findOne(id);
  return user;
}

// ❌ Bad
function getUser(id: string) {
  return userRepository.findOne(id).then(user => user);
}
```

## Database Changes

### Creating Migrations

```bash
npm run migrate:create AddNewColumnToUsers

# Edit the generated migration file
# Then run:
npm run migrate:up
```

### Migration Rules

- Always include rollback (down method)
- Use transactions for data safety
- Test with rollback before committing
- Document any data transformations

## Testing

### Running Tests

```bash
# Unit tests
npm run test

# Integration tests
npm run test:integration

# E2E tests (requires running services)
npm run test:e2e

# Test coverage
npm run test:coverage
```

### Test Structure

```typescript
describe('UserService', () => {
  let service: UserService;
  let repository: UserRepository;

  beforeEach(async () => {
    // Setup
  });

  describe('getUser', () => {
    it('should return a user by id', async () => {
      // Arrange
      const userId = 'test-id';

      // Act
      const result = await service.getUser(userId);

      // Assert
      expect(result).toBeDefined();
      expect(result.id).toBe(userId);
    });
  });
});
```

### Test Coverage Requirements

- Unit tests: 80% coverage minimum
- Integration tests: Critical paths only
- E2E tests: Main user flows

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Code style (no logic change)
- `refactor`: Code refactoring
- `perf`: Performance improvement
- `test`: Test additions
- `chore`: Build, dependency, CI/CD changes

### Examples

```
feat(auth): add two-factor authentication support

- Implement TOTP-based MFA
- Add MFA configuration API
- Update login flow to support MFA codes

Closes #123
```

```
fix(invoice): correct tax calculation for multi-line items

The tax was being applied incorrectly when multiple items
had different tax rates.

Fixes #456
```

## Pull Request Process

1. **Create branch** from `develop`:
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feature/your-feature-name
   ```

2. **Make changes** following code standards

3. **Test thoroughly**:
   ```bash
   npm run lint
   npm run test
   npm run test:e2e
   ```

4. **Commit with meaningful messages**

5. **Push to remote**:
   ```bash
   git push origin feature/your-feature-name
   ```

6. **Create Pull Request**:
   - Clear title and description
   - Reference related issues
   - Screenshots for UI changes
   - Migration instructions if applicable

7. **Code Review**:
   - Address reviewer comments
   - Re-request review once resolved

8. **Merge**:
   - Use "Squash and merge" for feature branches
   - Use "Create a merge commit" for release branches

## Release Process

### Semantic Versioning

- `MAJOR`: Breaking changes
- `MINOR`: New features (backward compatible)
- `PATCH`: Bug fixes

### Release Steps

```bash
# Update version in package.json
npm version minor  # or patch, major

# Create changelog entry
# Commit and push
git push origin main

# Tag release
git tag v1.0.1
git push origin v1.0.1

# Build and deploy
npm run build
npm run deploy:staging
npm run deploy:production
```

## Performance Guidelines

### Database Queries

- Always use pagination (max 100 per page)
- Add indexes for filtered columns
- Use `EXPLAIN ANALYZE` for complex queries
- Cache frequently accessed data

### API Responses

- Target < 200ms for 95th percentile
- Compress large responses (gzip)
- Use sparse fieldsets for listing endpoints
- Implement caching headers

### Frontend

- Code split by route
- Lazy load images
- Minify and compress assets
- Monitor Core Web Vitals

## Security Checklist

Before committing:

- [ ] No hardcoded secrets (use .env)
- [ ] Input validated and sanitized
- [ ] SQL injection protection (parameterized queries)
- [ ] XSS protection (escape output)
- [ ] CSRF tokens included
- [ ] Rate limiting tested
- [ ] Error messages don't leak info
- [ ] Sensitive data encrypted

## Documentation

### Code Comments

```typescript
// ✅ Good: explains WHY, not WHAT
// We cache organization settings for 1 hour to reduce DB queries
// during busy times (load test showed 40% improvement)
const cachedSettings = await cache.get(orgKey);

// ❌ Bad: obvious from code
// Set cached settings
const cachedSettings = await cache.get(orgKey);
```

### Function Documentation

```typescript
/**
 * Get user by ID with permission checks
 * 
 * @param userId - UUID of the user to fetch
 * @param organizationId - Tenant organization ID for isolation
 * @returns User object without sensitive fields
 * @throws UnauthorizedException if user not in organization
 * 
 * @example
 * const user = await getUserById('user-123', 'org-456');
 */
async getUserById(userId: string, organizationId: string): Promise<User>
```

## Useful Commands

```bash
# Development
npm run dev           # Start all services
npm run dev:backend   # Start backend only
npm run dev:frontend  # Start frontend only

# Testing
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm test -- --coverage

# Code quality
npm run lint          # ESLint + Prettier check
npm run lint:fix      # Auto-fix issues
npm run type-check    # TypeScript check

# Database
npm run migrate       # Run migrations
npm run migrate:create [name]
npm run seed          # Seed development data
npm run reset         # Drop and recreate DB

# Build & Deploy
npm run build         # Build all packages
npm run build:docker  # Build Docker images
npm run deploy:staging
npm run deploy:production

# Utilities
npm run format        # Format code with Prettier
npm run clean         # Clean build artifacts
```

---

**Questions?** Check existing issues or create a new one.

**Security Issues?** Email security@example.com instead of using issues.
