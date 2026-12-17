import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { firstValueFrom, isObservable } from 'rxjs';
import { IS_PUBLIC_KEY } from '../decorators/access.decorator.js';
import { ApiKeysService } from '../../modules/organizations/api-keys.service.js';
import { AuthRequest } from '../types.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeys: ApiKeysService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthRequest & { headers?: { authorization?: string } }>();
    const token = bearer(request.headers?.authorization);
    if (token?.startsWith('fgk_')) {
      const key = await this.apiKeys.authenticate(token);
      if (!request.params?.orgId) {
        throw new UnauthorizedException('API keys are only valid on organization routes');
      }
      request.user = { userId: key.createdBy, platformRole: null };
      request.apiKey = { id: key.id, orgId: key.orgId, scopes: key.scopes };
      return true;
    }

    const result = super.canActivate(context);
    if (typeof result === 'boolean') {
      return result;
    }
    if (isObservable(result)) {
      return firstValueFrom(result);
    }
    return result;
  }
}

function bearer(header: string | undefined): string | undefined {
  if (!header) {
    return undefined;
  }
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return undefined;
  }
  return token.trim();
}
