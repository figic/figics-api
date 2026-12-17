import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto';
import { cursorPaginate } from '../../common/pagination';
import { RequestUser } from '../../common/types';
import { AuthService } from '../auth/auth.service';
import { UpdateModulesDto } from '../organizations/dto/organization.dto';
import { AssignOrgPlanDto, CreatePlanDto, UpdatePlanDto } from '../organizations/dto/plan.dto';
import { OrganizationsService } from '../organizations/organizations.service';
import { PlansService } from '../organizations/plans.service';
import { ProjectsService } from '../projects/projects.service';
import { UpdatePlatformRoleDto } from './dto/admin.dto';
import { AuditService } from './audit.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly auth: AuthService,
    private readonly organizations: OrganizationsService,
    private readonly plans: PlansService,
    private readonly projects: ProjectsService,
    private readonly audit: AuditService,
  ) {}

  listUsers(query: CursorPageQueryDto) {
    return this.auth.list(query);
  }

  async setPlatformRole(actor: RequestUser, userId: string, dto: UpdatePlatformRoleDto) {
    if (actor.platformRole !== 'figicsAdmin') {
      throw new ForbiddenException('Only figicsAdmin can change platform roles');
    }
    if (actor.userId === userId && dto.platformRole !== 'figicsAdmin') {
      throw new BadRequestException('You cannot remove your own figicsAdmin role');
    }
    return this.auth.setPlatformRole(userId, dto.platformRole ?? null);
  }

  listOrganizations(query: CursorPageQueryDto) {
    return this.organizations.adminList(query);
  }

  async getOrganization(orgId: string) {
    const organization = await this.organizations.findById(orgId);
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    const projects = await this.projects.list(orgId, { limit: 20 });
    return { organization, projects };
  }

  updateModules(orgId: string, dto: UpdateModulesDto) {
    return this.organizations.updateModules(orgId, dto);
  }

  listPlans() {
    return this.plans.list();
  }

  getPlan(planId: string) {
    return this.plans.get(planId);
  }

  createPlan(dto: CreatePlanDto) {
    return this.plans.create(dto);
  }

  updatePlan(planId: string, dto: UpdatePlanDto) {
    return this.plans.update(planId, dto);
  }

  assignPlan(orgId: string, dto: AssignOrgPlanDto) {
    return this.organizations.assignPlan(orgId, dto);
  }

  listAuditLogs(query: CursorPageQueryDto) {
    return cursorPaginate(this.audit.model, {}, query);
  }
}
