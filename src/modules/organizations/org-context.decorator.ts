import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthRequest, OrgRequestContext } from '../../common/types.js';

export const OrgContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OrgRequestContext => {
    const request = ctx.switchToHttp().getRequest<AuthRequest>();
    if (!request.orgContext) {
      throw new Error('Organization context is missing');
    }
    return request.orgContext;
  },
);
