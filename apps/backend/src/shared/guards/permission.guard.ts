// apps/backend/src/shared/guards/permission.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException
} from '@nestjs/common';
import { Reflector, SetMetadata } from '@nestjs/core';
import { RbacService } from '../../core/rbac/rbac.service';

interface AuthenticatedUser {
  sub?: string;
  userId?: string;
  org?: string;
}

export const RequirePermissions = (permissions: string[]) => {
  return SetMetadata('permissions', permissions);
};

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private rbacService: RbacService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required permissions from decorator
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      'permissions',
      [context.getHandler(), context.getClass()]
    );

    // If no permissions required, allow access
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = request.user;
    const userId = user?.sub ?? user?.userId;
    const organizationId = user?.org;

    if (!userId || !organizationId) {
      throw new UnauthorizedException('User information not found');
    }

    // Get user permissions (cached for 10 minutes)
    const userPermissions = await this.rbacService.getUserPermissions(
      userId,
      organizationId
    );

    // Check if user has all required permissions
    const hasAllPermissions = requiredPermissions.every(permission =>
      userPermissions.includes(permission)
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException(
        `User lacks required permissions: ${requiredPermissions.join(', ')}`
      );
    }

    return true;
  }
}
