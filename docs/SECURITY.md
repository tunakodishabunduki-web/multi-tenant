# Security Framework

## Authentication System

### JWT Implementation

```typescript
// auth/jwt.strategy.ts
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';

interface JwtPayload {
  sub: string;           // User ID
  org: string;          // Organization ID
  iat: number;          // Issued at
  exp: number;          // Expiration
  iss: string;          // Issuer
  aud: string;          // Audience
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_SECRET'),
      algorithms: ['HS256'],
      issuer: 'saas-platform',
      audience: 'saas-platform-api'
    });
  }

  async validate(payload: JwtPayload) {
    return {
      userId: payload.sub,
      organizationId: payload.org,
      issuedAt: new Date(payload.iat * 1000),
      expiresAt: new Date(payload.exp * 1000)
    };
  }
}

// auth/auth.service.ts
@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService
  ) {}

  async login(email: string, password: string, organizationId?: string) {
    // Find user by email
    const user = await this.usersService.findByEmail(email);
    
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password with bcrypt (cost factor 12)
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      user.failed_login_attempts++;
      if (user.failed_login_attempts >= 5) {
        user.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 min lockout
      }
      await this.usersService.save(user);
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if account is locked
    if (user.locked_until && user.locked_until > new Date()) {
      throw new UnauthorizedException('Account locked due to failed attempts');
    }

    // Validate MFA if enabled
    if (user.mfa_enabled && !this.validateMFACode(mfaCode, user)) {
      throw new UnauthorizedException('Invalid MFA code');
    }

    // Reset failed attempts
    user.failed_login_attempts = 0;
    user.locked_until = null;
    user.last_login_at = new Date();
    await this.usersService.save(user);

    // Generate tokens
    const accessToken = this.generateAccessToken(user, organizationId);
    const refreshToken = await this.generateRefreshToken(user);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        organizations: user.organizations
      },
      accessToken,
      refreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
      tokenType: 'Bearer'
    };
  }

  private generateAccessToken(user: User, organizationId?: string): string {
    const payload = {
      sub: user.id,
      org: organizationId || user.organizations[0]?.id,
      email: user.email,
      roles: user.roles,
      permissions: user.permissions,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (15 * 60), // 15 min
      iss: 'saas-platform',
      aud: 'saas-platform-api'
    };

    return this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_SECRET'),
      algorithm: 'HS256'
    });
  }

  private async generateRefreshToken(user: User): Promise<string> {
    const refreshToken = randomBytes(32).toString('hex');
    const hashedToken = await bcrypt.hash(refreshToken, 10);
    
    // Store in database
    const session = new Session();
    session.user_id = user.id;
    session.refresh_token_hash = hashedToken;
    session.expires_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    session.ip_address = request.ip;
    session.user_agent = request.get('user-agent');
    
    await this.sessionsRepository.save(session);

    return refreshToken; // Return plaintext to client
  }

  async refreshAccessToken(refreshToken: string): Promise<string> {
    // Hash the received token and find in DB
    const hashedToken = await bcrypt.hash(refreshToken, 10);
    const session = await this.sessionsRepository.findOne({
      where: { refresh_token_hash: hashedToken, is_active: true }
    });

    if (!session || session.expires_at < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const user = await this.usersService.findById(session.user_id);
    return this.generateAccessToken(user, session.organization_id);
  }
}
```

### Password Hashing

```typescript
// bcrypt configuration
const BCRYPT_SALT_ROUNDS = 12; // Cost factor
const MAX_PASSWORD_LENGTH = 72; // bcrypt limitation

// Hash password during user creation
const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

// Verify password during login
const isValid = await bcrypt.compare(plainPassword, hash);
```

## Role-Based Access Control (RBAC)

### Permission Checking

```typescript
// guards/permission.guard.ts
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private rbacService: RbacService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required permissions from decorator
    const requiredPermissions = this.reflector.get<string[]>(
      'permissions',
      context.getHandler()
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true; // No permissions required
    }

    const request = context.switchToHttp().getRequest();
    const { userId, organizationId } = request.user;

    // Get user permissions
    const userPermissions = await this.rbacService.getUserPermissions(
      userId,
      organizationId
    );

    // Check if user has all required permissions
    const hasPermission = requiredPermissions.every(permission =>
      userPermissions.includes(permission)
    );

    if (!hasPermission) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}

// Decorator usage
@Controller('invoices')
export class InvoicesController {
  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermissions('invoices:create')
  async createInvoice(@Body() dto: CreateInvoiceDto) {
    // ...
  }

  @Patch(':id')
  @RequirePermissions('invoices:update')
  async updateInvoice(@Param('id') id: string, @Body() dto: UpdateInvoiceDto) {
    // ...
  }

  @Delete(':id')
  @RequirePermissions('invoices:delete')
  async deleteInvoice(@Param('id') id: string) {
    // ...
  }
}
```

### Dynamic Permission Checking

```typescript
// rbac/rbac.service.ts
@Injectable()
export class RbacService {
  constructor(
    private usersRepository: Repository<User>,
    private rolesRepository: Repository<Role>,
    private permissionsRepository: Repository<Permission>,
    private cacheService: CacheService
  ) {}

  async getUserPermissions(userId: string, organizationId: string): Promise<string[]> {
    // Check cache first (10 min TTL)
    const cacheKey = `user:${userId}:${organizationId}:permissions`;
    const cached = await this.cacheService.get(cacheKey);
    
    if (cached) {
      return cached;
    }

    // Get user roles
    const userRoles = await this.usersRepository.createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'role')
      .where('user.id = :userId', { userId })
      .andWhere('user.organization_id = :organizationId', { organizationId })
      .getOne();

    // Get all permissions for those roles
    const permissions = await this.permissionsRepository.createQueryBuilder('permission')
      .innerJoin(
        'role_permissions',
        'rp',
        'rp.permission_id = permission.id'
      )
      .whereInIds(
        userRoles.roles.map(r => r.id),
        { parametrizedProperty: 'rp.role_id' }
      )
      .getMany();

    const permissionIds = permissions.map(p => `${p.resource}:${p.action}`);

    // Cache result
    await this.cacheService.set(cacheKey, permissionIds, 10 * 60);

    return permissionIds;
  }

  async hasPermission(
    userId: string,
    organizationId: string,
    requiredPermission: string
  ): Promise<boolean> {
    const permissions = await this.getUserPermissions(userId, organizationId);
    return permissions.includes(requiredPermission);
  }

  // Clear permission cache when roles change
  async invalidateUserPermissions(userId: string, organizationId: string) {
    const cacheKey = `user:${userId}:${organizationId}:permissions`;
    await this.cacheService.del(cacheKey);
  }
}
```

## Rate Limiting

### Implementation

```typescript
// middleware/rate-limit.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible';

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private rateLimiter: RateLimiterMemory;
  private rateLimiterByUser: RateLimiterMemory;

  constructor(
    private configService: ConfigService,
    private cacheService: CacheService
  ) {
    // Global rate limiter: 1000 requests per minute
    this.rateLimiter = new RateLimiterMemory({
      points: 1000,
      duration: 60,
      blockDurationSeconds: 60
    });

    // Per-user rate limiter: 100 requests per minute
    this.rateLimiterByUser = new RateLimiterMemory({
      points: 100,
      duration: 60,
      blockDurationSeconds: 60
    });
  }

  async use(req: Request, res: Response, next: NextFunction) {
    try {
      // Check global rate limit by IP
      const ipKey = req.ip || 'unknown';
      await this.rateLimiter.consume(ipKey);

      // Check per-user rate limit
      if (req.user?.id) {
        const userKey = req.user.id;
        const userLimitResult = await this.rateLimiterByUser.consume(userKey);

        // Add rate limit headers
        res.setHeader('X-RateLimit-Limit', 100);
        res.setHeader('X-RateLimit-Remaining', Math.floor(userLimitResult.remainingPoints));
        res.setHeader('X-RateLimit-Reset', new Date(Date.now() + userLimitResult.msBeforeNext).toISOString());
      }

      next();
    } catch (rateLimiterRes: any) {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests',
          retryAfter: Math.ceil(rateLimiterRes.msBeforeNext / 1000)
        }
      });
      res.setHeader('Retry-After', Math.ceil(rateLimiterRes.msBeforeNext / 1000));
    }
  }
}
```

### Rate Limit Configuration

```typescript
// Different limits by subscription tier
const rateLimits = {
  free: { requests: 100, window: 60 },      // 100/min
  starter: { requests: 1000, window: 60 },  // 1000/min
  professional: { requests: 10000, window: 60 }, // 10k/min
  enterprise: { requests: null, window: null }  // Unlimited
};
```

## Multi-Tenant Isolation

### Tenant Middleware

```typescript
// middleware/tenant-isolation.middleware.ts
@Injectable()
export class TenantIsolationMiddleware implements NestMiddleware {
  constructor(
    private organizationsService: OrganizationsService,
    private cacheService: CacheService
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    try {
      // Get tenant ID from JWT
      const organizationId = req.user?.org;

      if (!organizationId) {
        throw new UnauthorizedException('Organization ID not found in token');
      }

      // Verify organization exists and is active
      const cachedOrg = await this.cacheService.get(`org:${organizationId}`);
      let organization = cachedOrg;

      if (!organization) {
        organization = await this.organizationsService.findById(organizationId);
        if (!organization || organization.status !== 'active') {
          throw new ForbiddenException('Organization not accessible');
        }
        // Cache for 1 hour
        await this.cacheService.set(`org:${organizationId}`, organization, 3600);
      }

      // Attach to request
      req.organizationId = organizationId;
      req.organization = organization;

      next();
    } catch (error) {
      throw new UnauthorizedException(error.message);
    }
  }
}

// Enforce organization_id in all queries
// Every repository method MUST include:
const result = await this.repository.find({
  where: {
    organization_id: req.organizationId,
    // ... other filters
  }
});
```

## Input Validation

### Sanitization & Validation

```typescript
// Using Zod with class-validator
import { z } from 'zod';

// Define schema
const CreateInvoiceSchema = z.object({
  invoice_number: z.string()
    .min(1)
    .max(50)
    .regex(/^[A-Z0-9\-]*$/, 'Only alphanumeric and hyphens allowed'),
  
  customer_email: z.string().email().toLowerCase(),
  
  amount: z.number()
    .positive()
    .multipleOf(0.01), // 2 decimal places
  
  description: z.string()
    .min(1)
    .max(1000)
    .refine(val => !/<script|javascript:/i.test(val), {
      message: 'Contains invalid content'
    }),
  
  metadata: z.record(z.string(), z.any()).optional()
}).strict(); // Reject unknown properties

type CreateInvoiceDto = z.infer<typeof CreateInvoiceSchema>;

// Use in controller
@Controller('invoices')
export class InvoicesController {
  @Post()
  async create(@Body() dto: unknown) {
    const validated = CreateInvoiceSchema.parse(dto);
    // validated is now safely typed
    return this.invoicesService.create(validated);
  }
}
```

### XSS Protection

```typescript
// Sanitize HTML content
import DOMPurify from 'isomorphic-dompurify';

function sanitizeHtml(input: string): string {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'ol', 'li'],
    ALLOWED_ATTR: []
  });
}

// Content Security Policy headers
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: https:; " +
    "font-src 'self' data:; " +
    "connect-src 'self' api.example.com; " +
    "frame-ancestors 'none';"
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});
```

## SQL Injection Protection

### ORM Best Practices

```typescript
// ✅ SAFE: Using ORM with parameterized queries
const users = await this.usersRepository.find({
  where: {
    organization_id: organizationId,
    email: userEmail,
    status: 'active'
  }
});

// ✅ SAFE: Using QueryBuilder with parameters
const invoices = await this.invoicesRepository
  .createQueryBuilder('invoice')
  .where('invoice.organization_id = :orgId', { orgId: organizationId })
  .andWhere('invoice.status = :status', { status: 'paid' })
  .andWhere('invoice.amount > :minAmount', { minAmount: 1000 })
  .orderBy('invoice.created_at', 'DESC')
  .getMany();

// ❌ UNSAFE: String concatenation (NEVER DO THIS)
const query = `SELECT * FROM invoices WHERE org_id = '${organizationId}'`;

// ❌ UNSAFE: User input in raw queries
const raw = `SELECT * FROM invoices WHERE status = '${userInput}'`;
```

## Audit Logging

### Comprehensive Audit Trail

```typescript
// interceptor/audit.interceptor.ts
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private auditLogService: AuditLogService,
    private reflector: Reflector
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, path, user, body } = request;

    const startTime = Date.now();

    return next.handle().pipe(
      tap(response => {
        const duration = Date.now() - startTime;

        // Log successful operation
        this.auditLogService.log({
          action: this.mapMethodToAction(method),
          entity_type: this.extractEntityType(path),
          entity_id: this.extractEntityId(path, body),
          user_id: user?.id,
          organization_id: user?.org,
          ip_address: request.ip,
          user_agent: request.get('user-agent'),
          status: 'success',
          status_code: response?.statusCode || 200,
          duration_ms: duration,
          changes: {
            before: null,
            after: response
          }
        });
      }),
      catchError(error => {
        // Log failed operation
        this.auditLogService.log({
          action: this.mapMethodToAction(method),
          entity_type: this.extractEntityType(path),
          user_id: user?.id,
          organization_id: user?.org,
          ip_address: request.ip,
          status: 'failure',
          status_code: error.status || 500,
          error_message: error.message
        });

        throw error;
      })
    );
  }

  private mapMethodToAction(method: string): string {
    const map = {
      'GET': 'read',
      'POST': 'create',
      'PATCH': 'update',
      'DELETE': 'delete'
    };
    return map[method] || 'unknown';
  }

  private extractEntityType(path: string): string {
    const match = path.match(/\/(\w+)\/[^/]+(?:\/|$)/);
    return match ? match[1] : 'unknown';
  }

  private extractEntityId(path: string, body: any): string | null {
    const match = path.match(/\/([a-f0-9\-]+)(?:\/|$)/);
    return match ? match[1] : body?.id || null;
  }
}
```

## Data Encryption

### Encryption at Rest

```typescript
// Using libsodium or crypto-js
import { Secret as LibsodiumSecret } from 'libsodium.js';

@Injectable()
export class EncryptionService {
  private encryptionKey: Buffer;

  constructor(configService: ConfigService) {
    // Load encryption key from environment (32 bytes)
    this.encryptionKey = Buffer.from(
      configService.get('ENCRYPTION_KEY'),
      'base64'
    );
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // Format: iv:authTag:encrypted
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  decrypt(encrypted: string): string {
    const [ivHex, authTagHex, ciphertext] = encrypted.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }
}

// Encrypt sensitive fields in entities
@Entity('users')
export class User {
  @Column()
  email: string;

  @Column('text', {
    transformer: {
      to: (value) => encryptionService.encrypt(value),
      from: (value) => encryptionService.decrypt(value)
    }
  })
  mfa_secret: string; // Encrypted
}
```

### Encryption in Transit

```typescript
// HTTPS/TLS enforced
app.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production' && req.protocol !== 'https') {
    return res.redirect(`https://${req.get('host')}${req.url}`);
  }
  next();
});

// HSTS header
app.use((req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
```

## API Key Management

```typescript
// Secure API key generation and storage
@Injectable()
export class ApiKeyService {
  async generateApiKey(organizationId: string, name: string): Promise<string> {
    // Generate cryptographically secure random key
    const rawKey = crypto.randomBytes(32).toString('base64url');
    const prefix = 'sk_live_'; // Prefix for visibility
    const apiKey = prefix + rawKey;

    // Store hash only
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    await this.apiKeysRepository.save({
      organization_id: organizationId,
      key_hash: keyHash,
      key_prefix: prefix + rawKey.substring(0, 8),
      name,
      is_active: true
    });

    return apiKey; // Return once to user
  }

  async validateApiKey(apiKey: string): Promise<any> {
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    
    const record = await this.apiKeysRepository.findOne({
      where: { key_hash: keyHash, is_active: true }
    });

    if (!record || record.expires_at < new Date()) {
      throw new UnauthorizedException('Invalid API key');
    }

    return record;
  }
}
```

## Data Privacy & Compliance

### GDPR Compliance

```typescript
// Right to be forgotten - safe deletion
@Injectable()
export class UserDeletionService {
  async deleteUserData(userId: string, organizationId: string) {
    const user = await this.usersRepository.findOne({
      where: { id: userId, organization_id: organizationId }
    });

    // Anonymize personal data
    user.first_name = '[DELETED]';
    user.last_name = '[DELETED]';
    user.email = `deleted-${Date.now()}@deleted.example.com`;
    user.avatar_url = null;
    user.phone = null;
    user.deleted_at = new Date();

    await this.usersRepository.save(user);

    // Delete related data
    await this.sessionsRepository.delete({ user_id: userId });
    
    // Archive audit logs
    await this.auditLogService.archiveForUser(userId);

    // Clear caches
    await this.cacheService.del(`user:${userId}:*`);
  }
}
```

---

**Next**: See [DEPLOYMENT.md](DEPLOYMENT.md) for infrastructure setup.
