import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DEFAULT_ENABLED_MODULES, EnabledModules, readEnabledModules } from '../../common/enums.js';
import { isDuplicateKey } from '../../common/mongo.js';
import { knownPermissions, normalizeAllowlist } from '../../common/plans.js';
import { PERMISSIONS, Permission } from '../../common/permissions.js';
import { assertSlug, slugify } from '../../common/slug.js';
import { CreatePlanDto, UpdatePlanDto } from './dto/plan.dto.js';
import { Organization, OrganizationDocument } from './schemas/organization.schema.js';
import { Plan, PlanDocument } from './schemas/plan.schema.js';

export interface PlanView {
  id: string;
  name: string;
  slug: string;
  allowlist: Permission[];
  enabledModules: EnabledModules;
  archived: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

interface StoredPlan {
  type: 'predefined' | 'other';
  planId?: string;
  allowlist: Permission[];
  enabledModules?: EnabledModules;
}

@Injectable()
export class PlansService implements OnModuleInit {
  constructor(
    @InjectModel(Plan.name) private readonly plans: Model<PlanDocument>,
    @InjectModel(Organization.name)
    private readonly organizations: Model<OrganizationDocument>,
  ) {}

  async onModuleInit() {
    const starter = await this.ensureStarter();
    await this.organizations.collection.updateMany(
      { $or: [{ plan: { $type: 'string' } }, { plan: { $exists: false } }] },
      { $set: { plan: { type: 'predefined', planId: starter._id } } },
    );
    await this.organizations.collection.updateMany(
      { 'plan.type': 'predefined' },
      { $unset: { 'plan.allowlist': 1, 'plan.enabledModules': 1 } },
    );
    await this.plans.collection.updateMany(
      { enabledModules: { $exists: false } },
      { $set: { enabledModules: { ...DEFAULT_ENABLED_MODULES } } },
    );
    const withModules = await this.organizations.collection
      .find({ enabledModules: { $exists: true } })
      .project({ plan: 1, enabledModules: 1 })
      .toArray();
    for (const organization of withModules) {
      const plan = organization.plan as { type?: string } | undefined;
      if (plan?.type === 'other') {
        await this.organizations.collection.updateOne(
          { _id: organization._id },
          {
            $set: { 'plan.enabledModules': organization.enabledModules },
            $unset: { enabledModules: 1 },
          },
        );
      } else {
        await this.organizations.collection.updateOne(
          { _id: organization._id },
          { $unset: { enabledModules: 1 } },
        );
      }
    }
  }

  async ensureStarter(): Promise<PlanDocument> {
    const existing = await this.plans.findOne({ slug: 'starter' }).exec();
    if (existing) {
      if (!existing.enabledModules) {
        existing.enabledModules = { ...DEFAULT_ENABLED_MODULES };
        await existing.save();
      }
      return existing;
    }
    return this.plans.create({
      name: 'Starter',
      slug: 'starter',
      allowlist: [...PERMISSIONS],
      enabledModules: { ...DEFAULT_ENABLED_MODULES },
      archived: false,
    });
  }

  async list(): Promise<PlanView[]> {
    const plans = await this.plans.find().sort({ name: 1 }).lean().exec();
    return plans.map((plan) => this.present(plan));
  }

  async get(planId: string): Promise<PlanView> {
    const plan = await this.plans.findById(planId).lean().exec();
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    return this.present(plan);
  }

  async requireActive(planId: string): Promise<PlanView> {
    const plan = await this.get(planId);
    if (plan.archived) {
      throw new BadRequestException('Plan is archived');
    }
    return plan;
  }

  async findByIds(ids: string[]): Promise<Map<string, PlanView>> {
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) {
      return new Map();
    }
    const plans = await this.plans.find({ _id: { $in: unique } }).lean().exec();
    return new Map(plans.map((plan) => [String(plan._id), this.present(plan)]));
  }

  readStored(value: unknown): StoredPlan | null {
    if (!value || typeof value !== 'object') {
      return null;
    }
    const plan = value as { type?: unknown; planId?: unknown; allowlist?: unknown };
    if (plan.type !== 'predefined' && plan.type !== 'other') {
      return null;
    }
    return {
      type: plan.type,
      planId: plan.planId ? String(plan.planId) : undefined,
      allowlist: knownPermissions(Array.isArray(plan.allowlist) ? plan.allowlist : []),
      enabledModules:
        plan.type === 'other'
          ? readEnabledModules(
              (plan as { enabledModules?: unknown }).enabledModules,
            )
          : undefined,
    };
  }

  async create(dto: CreatePlanDto): Promise<PlanView> {
    const slug = dto.slug ? assertSlug(dto.slug) : slugify(dto.name);
    try {
      const plan = await this.plans.create({
        name: dto.name.trim(),
        slug,
        allowlist: normalizeAllowlist(dto.allowlist),
        enabledModules: readEnabledModules(dto.enabledModules),
        archived: false,
      });
      return this.present(plan.toObject());
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('Plan slug is already taken');
      }
      throw error;
    }
  }

  async update(planId: string, dto: UpdatePlanDto): Promise<PlanView> {
    const plan = await this.plans.findById(planId).exec();
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    if (dto.name) {
      plan.name = dto.name.trim();
    }
    if (dto.allowlist) {
      plan.allowlist = normalizeAllowlist(dto.allowlist);
    }
    if (dto.enabledModules) {
      plan.enabledModules = readEnabledModules(dto.enabledModules, readEnabledModules(plan.enabledModules));
    }
    if (typeof dto.archived === 'boolean') {
      plan.archived = dto.archived;
    }
    await plan.save();
    return this.present(plan.toObject());
  }

  async setModules(planId: string, enabledModules: EnabledModules): Promise<PlanView> {
    const plan = await this.plans.findById(planId).exec();
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    plan.enabledModules = readEnabledModules(enabledModules);
    await plan.save();
    return this.present(plan.toObject());
  }

  private present(plan: {
    _id?: unknown;
    id?: string;
    name: string;
    slug: string;
    allowlist?: unknown[];
    enabledModules?: unknown;
    archived?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
  }): PlanView {
    return {
      id: String(plan.id ?? plan._id),
      name: plan.name,
      slug: plan.slug,
      allowlist: knownPermissions(plan.allowlist ?? []),
      enabledModules: readEnabledModules(plan.enabledModules),
      archived: Boolean(plan.archived),
      createdAt: plan.createdAt ?? null,
      updatedAt: plan.updatedAt ?? null,
    };
  }
}
