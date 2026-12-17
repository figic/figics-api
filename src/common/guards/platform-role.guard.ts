import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PLATFORM_ROLES_KEY } from '../decorators/access.decorator.js';
import { AuthRequest } from '../types.js';
import { AuditService } from '../../modules/admin/audit.service.js';

@Injectable()
export class PlatformRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<
      Array<'figicsAdmin' | 'figicsSupport'>
    >(PLATFORM_ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const role = request.user?.platformRole;
    if (!request.user || !role || !required.includes(role)) {
      throw new ForbiddenException('A Figics platform role is required');
    }

    const readOnly = role === 'figicsSupport' && !['GET', 'HEAD'].includes(request.method);
    await this.audit.record({
      actorUserId: request.user.userId,
      platformRole: role,
      action: `${request.method} ${request.originalUrl}`,
      method: request.method,
      path: request.originalUrl,
      targetOrgId: request.params.orgId ?? null,
      targetProjectId: request.params.projectId ?? null,
      outcome: readOnly ? 'denied' : 'allowed',
    });

    if (readOnly) {
      throw new ForbiddenException('figicsSupport access is read-only in Phase 1');
    }
    return true;
  }
}
