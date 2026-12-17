import {
  BadRequestException,
  CanActivate,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Types } from 'mongoose';
import {
  PERMISSIONS_KEY,
  ORG_ROLES_KEY,
} from '../decorators/access.decorator.js';
import { OrgRole } from '../enums.js';
import { Permission, roleAllows } from '../permissions.js';
import { AuthRequest } from '../types.js';
import { OrganizationsService } from '../../modules/organizations/organizations.service.js';
import { ProjectsService } from '../../modules/projects/projects.service.js';

@Injectable()
export class OrgProjectGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly organizations: OrganizationsService,
    private readonly projects: ProjectsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const orgId = request.params.orgId;
    if (!orgId) {
      return true;
    }
    if (!Types.ObjectId.isValid(orgId)) {
      throw new BadRequestException('Invalid id');
    }
    if (!request.user) {
      throw new UnauthorizedException();
    }

    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) ?? [];
    if (!required.length) {
      throw new ForbiddenException('Route is missing permission metadata');
    }

    if (request.apiKey) {
      return this.activateApiKey(context, request, required, orgId);
    }

    const access = await this.organizations.getAccess(request.user.userId, orgId);
    if (!access) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    const roleLimit = this.reflector.getAllAndOverride<OrgRole[]>(ORG_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roleLimit?.length && !roleLimit.includes(access.member.role)) {
      throw new ForbiddenException('Your organization role cannot access this route');
    }
    if (required.some((permission) => !roleAllows(access.member.role, permission))) {
      throw new ForbiddenException('Your organization role cannot perform this action');
    }
    if (required.some((permission) => !access.org.plan.allowlist.includes(permission))) {
      throw new ForbiddenException('This action is not included in the organization plan');
    }

    const projectId = request.params.projectId;
    if (projectId) {
      if (!Types.ObjectId.isValid(projectId)) {
        throw new BadRequestException('Invalid id');
      }
      const project = await this.projects.findInOrg(orgId, projectId);
      if (!project) {
        throw new NotFoundException('Project not found');
      }
      const managesProject = required.some(
        (permission) => permission === 'projects:update' || permission === 'projects:delete',
      );
      if (
        project.status === 'archived' &&
        !['GET', 'HEAD'].includes(request.method) &&
        !managesProject
      ) {
        throw new ConflictException('Project is archived');
      }
      request.orgContext = { ...access, project };
      return true;
    }

    request.orgContext = access;
    return true;
  }

  private async activateApiKey(
    context: ExecutionContext,
    request: AuthRequest,
    required: Permission[],
    orgId: string,
  ): Promise<boolean> {
    const apiKey = request.apiKey;
    if (!apiKey || !request.user) {
      throw new UnauthorizedException();
    }
    if (apiKey.orgId !== orgId) {
      throw new ForbiddenException('API key does not belong to this organization');
    }
    const roleLimit = this.reflector.getAllAndOverride<OrgRole[]>(ORG_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roleLimit?.length) {
      throw new ForbiddenException('API key cannot perform this action');
    }
    const organization = await this.organizations.findById(orgId);
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    const allowed = new Set(organization.plan.allowlist);
    if (required.some((permission) => !apiKey.scopes.includes(permission) || !allowed.has(permission))) {
      throw new ForbiddenException('API key cannot perform this action');
    }

    const projectId = request.params.projectId;
    if (projectId) {
      if (!Types.ObjectId.isValid(projectId)) {
        throw new BadRequestException('Invalid id');
      }
      const project = await this.projects.findInOrg(orgId, projectId);
      if (!project) {
        throw new NotFoundException('Project not found');
      }
      if (project.status === 'archived' && !['GET', 'HEAD'].includes(request.method)) {
        throw new ConflictException('Project is archived');
      }
      request.orgContext = {
        org: organization,
        member: { id: apiKey.id, userId: request.user.userId, role: 'member' },
        project,
      };
      return true;
    }

    request.orgContext = {
      org: organization,
      member: { id: apiKey.id, userId: request.user.userId, role: 'member' },
    };
    return true;
  }
}
