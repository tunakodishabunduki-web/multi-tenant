// apps/backend/src/shared/middleware/tenant-isolation.middleware.ts
import { Injectable, NestMiddleware, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { OrganizationsService } from '../../core/organizations/organizations.service';
import { CacheService } from '../services/cache.service';

interface JwtUserPayload {
  sub?: string;
  org?: string;
}

declare global {
  namespace Express {
    interface Request {
      organizationId: string;
      organization?: any;
      user?: JwtUserPayload;
    }
  }
}

@Injectable()
export class TenantIsolationMiddleware implements NestMiddleware {
  constructor(
    private organizationsService: OrganizationsService,
    private cacheService: CacheService
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // Skip for auth endpoints
    const publicPathPrefixes = ['/auth/login', '/auth/signup', '/auth/refresh', '/health'];
    if (publicPathPrefixes.some(prefix => req.path.startsWith(prefix))) {
      return next();
    }

    try {
      // Get organization ID from JWT token (extracted by JWT guard)
      const organizationId = req.user?.org;
      const userId = req.user?.sub;

      if (!userId || !organizationId) {
        throw new UnauthorizedException('User or organization claims missing in token');
      }

      // Check cache first
      const cacheKey = `org:${organizationId}`;
      let organization: any | null = null;
      try {
        organization = await this.cacheService.get(cacheKey);
      } catch {
        // Cache outages should not block request validation.
        organization = null;
      }

      if (!organization) {
        // Fetch from database
        organization = await this.organizationsService.findById(organizationId);

        if (!organization) {
          throw new ForbiddenException('Organization not found');
        }

        if (organization.status !== 'active') {
          throw new ForbiddenException('Organization is not active');
        }

        if (organization.deleted_at) {
          throw new ForbiddenException('Organization has been deleted');
        }

        // Cache for 1 hour
        try {
          await this.cacheService.set(cacheKey, organization, 3600);
        } catch {
          // Best-effort cache write.
        }
      }

      // Attach to request
      req.organizationId = organizationId;
      req.organization = organization;

      // Add header to response for tracking
      res.setHeader('X-Organization-ID', organizationId);

      return next();
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ForbiddenException) {
        throw error;
      }
      throw new UnauthorizedException('Failed to validate organization');
    }
  }
}
