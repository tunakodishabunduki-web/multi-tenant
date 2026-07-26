// apps/backend/src/shared/interceptors/audit.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { AuditLogService } from '../../core/audit/audit-log.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private auditLogService: AuditLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const { method, path, user, ip } = request;

    const startTime = Date.now();

    return next.handle().pipe(
      tap(response => {
        const duration = Date.now() - startTime;

        // Don't log read operations for noise reduction
        if (method === 'GET') {
          return;
        }

        this.auditLogService.log({
          action: this.mapMethodToAction(method),
          entity_type: this.extractEntityType(path),
          entity_id: this.extractEntityId(path, request.body),
          user_id: user?.sub,
          organization_id: user?.org,
          ip_address: ip,
          user_agent: request.get('user-agent'),
          status: 'success',
          status_code: response?.statusCode || 200,
          duration_ms: duration,
          request_path: path,
          request_method: method,
          changes: {
            before: null,
            after: this.sanitizeResponse(response)
          }
        }).catch(err => {
          this.logger.error('Failed to log audit', err);
        });
      }),
      catchError(error => {
        const duration = Date.now() - startTime;

        this.auditLogService.log({
          action: this.mapMethodToAction(method),
          entity_type: this.extractEntityType(path),
          entity_id: this.extractEntityId(path, request.body),
          user_id: user?.sub,
          organization_id: user?.org,
          ip_address: ip,
          user_agent: request.get('user-agent'),
          status: 'failure',
          status_code: error.status || 500,
          duration_ms: duration,
          request_path: path,
          request_method: method,
          error_message: error.message,
          error_code: error.code
        }).catch(err => {
          this.logger.error('Failed to log audit error', err);
        });

        return throwError(() => error);
      })
    );
  }

  private mapMethodToAction(method: string): string {
    const map: Record<string, string> = {
      'GET': 'read',
      'POST': 'create',
      'PUT': 'update',
      'PATCH': 'update',
      'DELETE': 'delete'
    };
    return map[method] || 'unknown';
  }

  private extractEntityType(path: string): string {
    const match = path.match(/\/(?:v\d+\/)?([a-z-]+)/);
    return match ? match[1] : 'unknown';
  }

  private extractEntityId(path: string, body: any): string | null {
    // Try to extract UUID from path
    const match = path.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/);
    if (match) {
      return match[1];
    }

    // Try to get from body
    return body?.id || null;
  }

  private sanitizeResponse(response: any): any {
    // Don't log sensitive fields
    if (!response) return null;

    const sensitiveFields = new Set(['password', 'password_hash', 'mfa_secret', 'api_key', 'refreshToken', 'accessToken']);
    const seen = new WeakSet<object>();
    const maxDepth = 6;
    const maxStringLength = 1024;

    const redact = (value: any, depth = 0): any => {
      if (depth > maxDepth) {
        return '[TRUNCATED]';
      }
      if (Array.isArray(value)) {
        return value.slice(0, 100).map(item => redact(item, depth + 1));
      }
      if (value && typeof value === 'object') {
        if (seen.has(value)) {
          return '[CIRCULAR]';
        }
        seen.add(value);

        const copy: Record<string, any> = {};
        Object.keys(value).slice(0, 100).forEach(key => {
          copy[key] = sensitiveFields.has(key) ? '***REDACTED***' : redact(value[key], depth + 1);
        });
        return copy;
      }
      if (typeof value === 'string' && value.length > maxStringLength) {
        return `${value.slice(0, maxStringLength)}...[TRUNCATED]`;
      }
      return value;
    };

    return redact(response);
  }
}
