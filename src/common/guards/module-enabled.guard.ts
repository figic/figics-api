import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MODULE_KEY } from '../decorators/access.decorator.js';
import { ModuleKey } from '../enums.js';
import { AuthRequest } from '../types.js';

@Injectable()
export class ModuleEnabledGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const moduleName = this.reflector.getAllAndOverride<ModuleKey>(MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!moduleName) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const enabled = request.orgContext?.org.enabledModules[moduleName];
    if (!enabled) {
      throw new ForbiddenException(
        `${moduleName} is not enabled for this organization`,
      );
    }
    return true;
  }
}
