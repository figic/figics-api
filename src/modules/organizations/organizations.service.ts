import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto.js';
import {
  DEFAULT_ENABLED_MODULES,
  EnabledModules,
  OrgRole,
  readEnabledModules,
} from '../../common/enums.js';
import { DomainEvents } from '../../common/events.js';
import { isDuplicateKey } from '../../common/mongo.js';
import { cursorPaginate } from '../../common/pagination.js';
import { presentOne } from '../../common/present.js';
import { ADMIN_INVITE_ROLES } from '../../common/permissions.js';
import { assertSlug, slugify } from '../../common/slug.js';
import { OrgPlanView, OrgRequestContext } from '../../common/types.js';
import { AuthService } from '../auth/auth.service.js';
import {
  CreateOrganizationDto,
  InviteMemberDto,
  UpdateMemberDto,
  UpdateModulesDto,
  UpdateOrganizationDto,
} from './dto/organization.dto.js';
import { AssignOrgPlanDto } from './dto/plan.dto.js';
import { ApiKey, ApiKeyDocument } from './schemas/api-key.schema.js';
import { Organization, OrganizationDocument } from './schemas/organization.schema.js';
import { OrgInvoice, OrgInvoiceDocument } from './schemas/org-invoice.schema.js';
import { OrgMember, OrgMemberDocument } from './schemas/org-member.schema.js';
import { PlanView, PlansService } from './plans.service.js';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectModel(Organization.name)
    private readonly organizations: Model<OrganizationDocument>,
    @InjectModel(OrgMember.name)
    private readonly members: Model<OrgMemberDocument>,
    @InjectModel(OrgInvoice.name)
    private readonly invoices: Model<OrgInvoiceDocument>,
    @InjectModel(ApiKey.name)
    private readonly apiKeys: Model<ApiKeyDocument>,
    private readonly auth: AuthService,
    private readonly events: EventEmitter2,
    private readonly plans: PlansService,
  ) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    const slug = dto.slug ? assertSlug(dto.slug) : slugify(dto.name);
    const starter = await this.plans.ensureStarter();
    try {
      const organization = await this.organizations.create({
        name: dto.name.trim(),
        slug,
        plan: { type: 'predefined', planId: starter._id },
        billingStatus: 'trialing',
        createdBy: userId,
      });
      await this.members.create({
        orgId: organization.id,
        userId,
        role: 'superAdmin',
      });
      const [presented] = await this.presentMany([organization.toObject()]);
      return { ...presented, role: 'superAdmin' as const };
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('Organization slug is already taken');
      }
      throw error;
    }
  }

  async listMine(userId: string) {
    const memberships = await this.members.find({ userId }).lean().exec();
    if (!memberships.length) {
      return [];
    }
    const organizations = await this.organizations
      .find({ _id: { $in: memberships.map((member) => member.orgId) } })
      .lean()
      .exec();
    const roleByOrg = new Map(
      memberships.map((member) => [String(member.orgId), member.role]),
    );
    const presented = await this.presentMany(organizations);
    return presented.map((organization) => ({
      ...organization,
      role: roleByOrg.get(organization.id),
    }));
  }

  async getForMember(orgId: string) {
    const organization = await this.organizations.findById(orgId).lean().exec();
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    const [presented] = await this.presentMany([organization]);
    return presented;
  }

  async update(orgId: string, actorRole: OrgRole, dto: UpdateOrganizationDto) {
    const patch: { name?: string; slug?: string } = {};
    if (dto.name) {
      patch.name = dto.name.trim();
    }
    if (dto.slug) {
      if (actorRole !== 'superAdmin') {
        throw new ForbiddenException('Only a superAdmin can change the organization slug');
      }
      patch.slug = assertSlug(dto.slug);
    }
    if (!Object.keys(patch).length) {
      return this.getForMember(orgId);
    }
    try {
      const organization = await this.organizations
        .findByIdAndUpdate(orgId, patch, { new: true })
        .lean()
        .exec();
      if (!organization) {
        throw new NotFoundException('Organization not found');
      }
      const [presented] = await this.presentMany([organization]);
      return presented;
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('Organization slug is already taken');
      }
      throw error;
    }
  }

  async remove(orgId: string) {
    const organization = await this.organizations.findByIdAndDelete(orgId).exec();
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    await this.members.deleteMany({ orgId }).exec();
    await this.invoices.deleteMany({ orgId }).exec();
    await this.apiKeys.deleteMany({ orgId }).exec();
    await this.events.emitAsync(DomainEvents.organizationDeleted, { orgId });
    return { deleted: true };
  }

  async listMembers(orgId: string) {
    const memberships = await this.members.find({ orgId }).sort({ createdAt: 1 }).lean().exec();
    const users = await this.auth.findByIds(memberships.map((member) => String(member.userId)));
    const usersById = new Map(users.map((user) => [user.id, user]));
    return memberships.map((member) => ({
      id: String(member._id),
      userId: String(member.userId),
      role: member.role,
      user: usersById.get(String(member.userId)) ?? null,
      createdAt: member.createdAt,
    }));
  }

  async invite(orgId: string, actorRole: OrgRole, dto: InviteMemberDto) {
    this.assertCanManage(actorRole, dto.role, dto.role);
    const user = await this.auth.findByEmail(dto.email);
    if (!user) {
      throw new NotFoundException('No Figics account exists for that email');
    }
    const existing = await this.members.findOne({ orgId, userId: user.id }).lean().exec();
    if (existing) {
      throw new ConflictException('That person is already a member');
    }
    const member = await this.members.create({ orgId, userId: user.id, role: dto.role });
    return {
      id: member.id,
      userId: user.id,
      role: member.role,
      user,
    };
  }

  async updateMember(orgId: string, memberId: string, actorRole: OrgRole, dto: UpdateMemberDto) {
    const member = await this.members.findOne({ _id: memberId, orgId }).exec();
    if (!member) {
      throw new NotFoundException('Member not found');
    }
    this.assertCanManage(actorRole, member.role, dto.role);
    await this.assertNotLastSuperAdmin(orgId, member.role, dto.role);
    member.role = dto.role;
    await member.save();
    return { id: member.id, userId: String(member.userId), role: member.role };
  }

  async removeMember(orgId: string, memberId: string, actorRole: OrgRole) {
    const member = await this.members.findOne({ _id: memberId, orgId }).exec();
    if (!member) {
      throw new NotFoundException('Member not found');
    }
    this.assertCanManage(actorRole, member.role);
    await this.assertNotLastSuperAdmin(orgId, member.role, undefined);
    await member.deleteOne();
    return { deleted: true };
  }

  async billing(orgId: string, query: CursorPageQueryDto) {
    const organization = await this.getForMember(orgId);
    const invoices = await cursorPaginate(this.invoices, { orgId }, query);
    return {
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      },
      plan: organization.plan,
      billingStatus: organization.billingStatus,
      invoices,
    };
  }

  async getAccess(
    userId: string,
    orgId: string,
  ): Promise<Omit<OrgRequestContext, 'project'> | null> {
    const member = await this.members.findOne({ orgId, userId }).lean().exec();
    if (!member) {
      return null;
    }
    const organization = await this.organizations.findById(orgId).lean().exec();
    if (!organization) {
      return null;
    }
    const [presented] = await this.presentMany([organization]);
    return {
      org: {
        id: presented.id,
        name: presented.name,
        slug: presented.slug,
        enabledModules: presented.enabledModules,
        plan: presented.plan,
        billingStatus: presented.billingStatus,
        createdBy: presented.createdBy,
      },
      member: {
        id: String(member._id),
        role: member.role,
        userId: String(member.userId),
      },
    };
  }

  async findBySlug(slug: string) {
    const organization = await this.organizations.findOne({ slug }).lean().exec();
    if (!organization) {
      return null;
    }
    const [presented] = await this.presentMany([organization]);
    return presented;
  }

  async findById(orgId: string) {
    const organization = await this.organizations.findById(orgId).lean().exec();
    if (!organization) {
      return null;
    }
    const [presented] = await this.presentMany([organization]);
    return presented;
  }

  async adminList(query: CursorPageQueryDto) {
    const page = await cursorPaginate(this.organizations, {}, query);
    return { ...page, data: await this.presentMany(page.data) };
  }

  async updateModules(orgId: string, dto: UpdateModulesDto) {
    const organization = await this.organizations.findById(orgId).exec();
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    const [current] = await this.presentMany([organization.toObject()]);
    this.assertModuleOnPlan(current.plan.allowlist, dto);
    const next = { ...current.enabledModules, ...this.definedModules(dto) };
    const stored = this.plans.readStored(organization.plan);
    if (stored?.type === 'predefined' && stored.planId) {
      await this.plans.setModules(stored.planId, next);
    } else {
      organization.plan.enabledModules = next;
      organization.markModified('plan');
      await organization.save();
    }
    const fresh = await this.organizations.findById(orgId).lean().exec();
    if (!fresh) {
      throw new NotFoundException('Organization not found');
    }
    const [presented] = await this.presentMany([fresh]);
    return presented;
  }

  async assignPlan(orgId: string, dto: AssignOrgPlanDto) {
    const exists = await this.organizations.exists({ _id: orgId }).exec();
    if (!exists) {
      throw new NotFoundException('Organization not found');
    }
    const update =
      dto.type === 'predefined'
        ? {
            $set: {
              'plan.type': 'predefined',
              'plan.planId': new Types.ObjectId((await this.plans.requireActive(dto.planId ?? '')).id),
            },
            $unset: { 'plan.allowlist': 1, 'plan.enabledModules': 1 },
          }
        : {
            $set: {
              'plan.type': 'other',
              'plan.allowlist': dto.allowlist ?? [],
              'plan.enabledModules': readEnabledModules(dto.enabledModules),
            },
            $unset: { 'plan.planId': 1 },
          };
    const organization = await this.organizations
      .findByIdAndUpdate(orgId, update, { new: true })
      .lean()
      .exec();
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    const [presented] = await this.presentMany([organization]);
    return presented;
  }

  private assertModuleOnPlan(allowlist: readonly string[], dto: UpdateModulesDto) {
    for (const moduleName of ['crm', 'cms'] as const) {
      if (dto[moduleName] !== true) {
        continue;
      }
      if (!allowlist.some((permission) => permission.startsWith(`${moduleName}:`))) {
        throw new BadRequestException(`${moduleName} is not included in the organization plan`);
      }
    }
  }

  private definedModules(dto: UpdateModulesDto): Partial<EnabledModules> {
    const next: Partial<EnabledModules> = {};
    for (const key of ['crm', 'cms', 'connect', 'workforce'] as const) {
      if (typeof dto[key] === 'boolean') {
        next[key] = dto[key];
      }
    }
    return next;
  }

  private assertCanManage(actorRole: OrgRole, targetRole: OrgRole, nextRole?: OrgRole) {
    if (actorRole === 'superAdmin') {
      return;
    }
    if (actorRole !== 'admin') {
      throw new ForbiddenException('You cannot manage organization members');
    }
    const allowed = new Set<string>(ADMIN_INVITE_ROLES);
    if (!allowed.has(targetRole) || (nextRole && !allowed.has(nextRole))) {
      throw new ForbiddenException(
        'Admins can invite and manage support, billing, and member roles only',
      );
    }
  }

  private async assertNotLastSuperAdmin(
    orgId: string,
    currentRole: OrgRole,
    nextRole: OrgRole | undefined,
  ) {
    if (currentRole !== 'superAdmin' || nextRole === 'superAdmin') {
      return;
    }
    const count = await this.members.countDocuments({ orgId, role: 'superAdmin' }).exec();
    if (count <= 1) {
      throw new BadRequestException('Cannot remove or demote the last superAdmin');
    }
  }

  private async presentMany(
    organizations: Array<{
      _id?: unknown;
      id?: unknown;
      name?: unknown;
      slug?: unknown;
      plan?: unknown;
      billingStatus?: unknown;
      createdBy?: unknown;
      createdAt?: unknown;
      updatedAt?: unknown;
    }>,
  ) {
    const ids = organizations.flatMap((organization) => {
      const stored = this.plans.readStored(organization.plan);
      return stored?.type === 'predefined' && stored.planId ? [stored.planId] : [];
    });
    const plans = await this.plans.findByIds(ids);
    return organizations.map((organization) => this.toView(organization, plans));
  }

  private toView(
    organization: {
      _id?: unknown;
      id?: unknown;
      name?: unknown;
      slug?: unknown;
      plan?: unknown;
      billingStatus?: unknown;
      createdBy?: unknown;
      createdAt?: unknown;
      updatedAt?: unknown;
    },
    plans: Map<string, PlanView>,
  ) {
    const json = presentOne(organization);
    const stored = this.plans.readStored(organization.plan);
    return {
      id: String(json.id),
      name: String(json.name),
      slug: String(json.slug),
      enabledModules: this.modulesFor(stored, plans),
      plan: this.viewPlan(stored, plans),
      billingStatus: String(json.billingStatus),
      createdBy: String(json.createdBy ?? ''),
      createdAt: json.createdAt ?? null,
      updatedAt: json.updatedAt ?? null,
    };
  }

  private modulesFor(
    stored: ReturnType<PlansService['readStored']>,
    plans: Map<string, PlanView>,
  ): EnabledModules {
    if (stored?.type === 'predefined' && stored.planId) {
      return plans.get(stored.planId)?.enabledModules ?? { ...DEFAULT_ENABLED_MODULES };
    }
    if (stored?.type === 'other') {
      return stored.enabledModules ?? { ...DEFAULT_ENABLED_MODULES };
    }
    return { ...DEFAULT_ENABLED_MODULES };
  }

  private viewPlan(
    stored: ReturnType<PlansService['readStored']>,
    plans: Map<string, PlanView>,
  ): OrgPlanView {
    if (!stored || stored.type === 'other') {
      return { type: 'other', allowlist: stored?.allowlist ?? [] };
    }
    const plan = stored.planId ? plans.get(stored.planId) : undefined;
    return {
      type: 'predefined',
      planId: stored.planId,
      name: plan?.name,
      allowlist: plan?.allowlist ?? [],
    };
  }
}
