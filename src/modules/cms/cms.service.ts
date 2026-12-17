import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  CmsFormSubmittedPayload,
  DomainEvents,
  OrganizationDeletedPayload,
  ProjectScopePayload,
} from '../../common/events.js';
import { isDuplicateKey } from '../../common/mongo.js';
import { cursorPaginate } from '../../common/pagination.js';
import { presentOne } from '../../common/present.js';
import { assertSlug, slugify } from '../../common/slug.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import {
  CmsFieldDto,
  CreateEntryDto,
  CreateModelDto,
  FormSubmissionDto,
  ListEntriesQueryDto,
  UpdateEntryDto,
  UpdateModelDto,
} from './dto/cms.dto.js';
import {
  CmsEntry,
  CmsEntryDocument,
  CmsField,
  CmsModel,
  CmsModelDocument,
  CmsRevision,
  CmsRevisionDocument,
} from './schemas/cms.schemas.js';

const FIELD_KEY = /^[a-z][a-z0-9_]*$/;

@Injectable()
export class CmsService {
  constructor(
    @InjectModel(CmsModel.name) private readonly models: Model<CmsModelDocument>,
    @InjectModel(CmsEntry.name) private readonly entries: Model<CmsEntryDocument>,
    @InjectModel(CmsRevision.name) private readonly revisions: Model<CmsRevisionDocument>,
    private readonly organizations: OrganizationsService,
    private readonly projects: ProjectsService,
    private readonly events: EventEmitter2,
  ) {}

  async listModels(orgId: string, projectId: string) {
    const rows = await this.models.find({ orgId, projectId }).sort({ name: 1 }).lean().exec();
    return rows.map((row) => presentOne(row));
  }

  async createModel(orgId: string, projectId: string, dto: CreateModelDto) {
    try {
      const model = await this.models.create({
        orgId,
        projectId,
        name: dto.name.trim(),
        slug: dto.slug ? assertSlug(dto.slug) : slugify(dto.name),
        fields: this.normalizeFields(dto.fields),
      });
      return presentOne(model.toObject());
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('A content model with that slug already exists');
      }
      throw error;
    }
  }

  async getModel(orgId: string, projectId: string, modelId: string) {
    const model = await this.requireModel(orgId, projectId, modelId);
    return presentOne(model);
  }

  async updateModel(orgId: string, projectId: string, modelId: string, dto: UpdateModelDto) {
    const model = await this.models.findOne({ _id: modelId, orgId, projectId }).exec();
    if (!model) {
      throw new NotFoundException('Content model not found');
    }
    if (dto.name) model.name = dto.name.trim();
    if (dto.fields) model.fields = this.normalizeFields(dto.fields);
    await model.save();
    return presentOne(model.toObject());
  }

  async deleteModel(orgId: string, projectId: string, modelId: string) {
    const count = await this.entries.countDocuments({ orgId, projectId, modelId }).exec();
    if (count > 0) {
      throw new BadRequestException('Delete entries before deleting this content model');
    }
    const model = await this.models.findOneAndDelete({ _id: modelId, orgId, projectId }).exec();
    if (!model) {
      throw new NotFoundException('Content model not found');
    }
    return { deleted: true };
  }

  listEntries(orgId: string, projectId: string, modelId: string, query: ListEntriesQueryDto) {
    const filter: Record<string, unknown> = { orgId, projectId, modelId };
    if (query.status) filter.status = query.status;
    return cursorPaginate(this.entries, filter, query);
  }

  async createEntry(orgId: string, projectId: string, modelId: string, dto: CreateEntryDto) {
    const model = await this.requireModel(orgId, projectId, modelId);
    try {
      const entry = await this.entries.create({
        orgId,
        projectId,
        modelId,
        slug: assertSlug(dto.slug),
        status: 'draft',
        data: this.sanitizeData(model.fields, dto.data ?? {}),
      });
      return presentOne(entry.toObject());
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('An entry with that slug already exists');
      }
      throw error;
    }
  }

  async getEntry(orgId: string, projectId: string, modelId: string, entryId: string) {
    const entry = await this.entries
      .findOne({ _id: entryId, orgId, projectId, modelId })
      .lean()
      .exec();
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    return presentOne(entry);
  }

  async updateEntry(
    orgId: string,
    projectId: string,
    modelId: string,
    entryId: string,
    userId: string,
    dto: UpdateEntryDto,
  ) {
    const [model, entry] = await Promise.all([
      this.requireModel(orgId, projectId, modelId),
      this.entries.findOne({ _id: entryId, orgId, projectId, modelId }).exec(),
    ]);
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    if (entry.status === 'published' && (dto.data || dto.slug || dto.status)) {
      await this.snapshot(entry, userId);
    }
    if (dto.slug) entry.slug = assertSlug(dto.slug);
    if (dto.data) entry.data = this.sanitizeData(model.fields, dto.data);
    if (dto.status) {
      entry.status = dto.status;
      if (dto.status === 'published') entry.publishedAt = new Date();
    }
    try {
      await entry.save();
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('An entry with that slug already exists');
      }
      throw error;
    }
    return presentOne(entry.toObject());
  }

  async publish(orgId: string, projectId: string, modelId: string, entryId: string, userId: string) {
    const entry = await this.entries.findOne({ _id: entryId, orgId, projectId, modelId }).exec();
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    entry.status = 'published';
    entry.publishedAt = new Date();
    await entry.save();
    await this.snapshot(entry, userId);
    return presentOne(entry.toObject());
  }

  async deleteEntry(orgId: string, projectId: string, modelId: string, entryId: string) {
    const entry = await this.entries
      .findOneAndDelete({ _id: entryId, orgId, projectId, modelId })
      .exec();
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    await this.revisions.deleteMany({ orgId, projectId, entryId }).exec();
    return { deleted: true };
  }

  listRevisions(orgId: string, projectId: string, entryId: string, query: ListEntriesQueryDto) {
    return cursorPaginate(this.revisions, { orgId, projectId, entryId }, query);
  }

  async listPublished(orgSlug: string, projectSlug: string, modelSlug: string, query: ListEntriesQueryDto) {
    const located = await this.locatePublic(orgSlug, projectSlug, modelSlug);
    return cursorPaginate(
      this.entries,
      { orgId: located.orgId, projectId: located.projectId, modelId: located.modelId, status: 'published' },
      query,
    );
  }

  async getPublished(orgSlug: string, projectSlug: string, modelSlug: string, entrySlug: string) {
    const located = await this.locatePublic(orgSlug, projectSlug, modelSlug);
    const entry = await this.entries
      .findOne({
        orgId: located.orgId,
        projectId: located.projectId,
        modelId: located.modelId,
        slug: entrySlug,
        status: 'published',
      })
      .lean()
      .exec();
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    return {
      organization: { id: located.orgId, slug: orgSlug },
      project: { id: located.projectId, slug: projectSlug },
      model: { id: located.modelId, slug: modelSlug },
      entry: presentOne(entry),
    };
  }

  async submit(orgSlug: string, projectSlug: string, modelSlug: string, dto: FormSubmissionDto) {
    const located = await this.locatePublic(orgSlug, projectSlug, modelSlug);
    const payload: CmsFormSubmittedPayload = {
      orgId: located.orgId,
      projectId: located.projectId,
      modelSlug,
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      message: dto.message?.trim(),
    };
    await this.events.emitAsync(DomainEvents.cmsFormSubmitted, payload);
    const organization = await this.organizations.findById(located.orgId);
    return {
      accepted: true,
      routedToCrm: Boolean(organization?.enabledModules.crm),
    };
  }

  @OnEvent(DomainEvents.projectDeleted)
  async onProjectDeleted(payload: ProjectScopePayload) {
    await this.deleteScope({ orgId: payload.orgId, projectId: payload.projectId });
  }

  @OnEvent(DomainEvents.organizationDeleted)
  async onOrganizationDeleted(payload: OrganizationDeletedPayload) {
    await this.deleteScope({ orgId: payload.orgId });
  }

  private async deleteScope(filter: { orgId: string; projectId?: string }) {
    await Promise.all([
      this.models.deleteMany(filter).exec(),
      this.entries.deleteMany(filter).exec(),
      this.revisions.deleteMany(filter).exec(),
    ]);
  }

  private async locatePublic(orgSlug: string, projectSlug: string, modelSlug: string) {
    const organization = await this.organizations.findBySlug(orgSlug);
    if (!organization || !organization.enabledModules.cms) {
      throw new NotFoundException('Content not found');
    }
    const project = await this.projects.findByOrgAndSlug(organization.id, projectSlug);
    if (!project || project.status !== 'active') {
      throw new NotFoundException('Content not found');
    }
    const model = await this.models
      .findOne({ orgId: organization.id, projectId: project.id, slug: modelSlug })
      .select('_id')
      .lean()
      .exec();
    if (!model) {
      throw new NotFoundException('Content not found');
    }
    return { orgId: organization.id, projectId: project.id, modelId: String(model._id) };
  }

  private async requireModel(orgId: string, projectId: string, modelId: string) {
    const model = await this.models.findOne({ _id: modelId, orgId, projectId }).lean().exec();
    if (!model) {
      throw new NotFoundException('Content model not found');
    }
    return model;
  }

  private normalizeFields(fields: CmsFieldDto[]): CmsField[] {
    const seen = new Set<string>();
    return fields.map((field) => {
      const key = field.key.trim();
      if (!FIELD_KEY.test(key)) {
        throw new BadRequestException(
          `Field key "${field.key}" must start with a letter and use lowercase letters, numbers, or underscores`,
        );
      }
      if (seen.has(key)) {
        throw new BadRequestException(`Field key "${key}" is duplicated`);
      }
      seen.add(key);
      return {
        key,
        label: field.label.trim(),
        type: field.type,
        required: field.required,
      };
    });
  }

  private sanitizeData(fields: CmsField[], data: Record<string, unknown>) {
    const clean: Record<string, unknown> = {};
    for (const field of fields) {
      const value = data[field.key];
      const empty = value === undefined || value === null || value === '';
      if (empty && field.required) {
        throw new BadRequestException(`${field.label} is required`);
      }
      if (!empty) {
        clean[field.key] = value;
      }
    }
    return clean;
  }

  private async snapshot(entry: CmsEntryDocument, userId?: string) {
    await this.revisions.create({
      orgId: entry.orgId,
      projectId: entry.projectId,
      entryId: entry._id,
      data: entry.data,
      status: entry.status,
      createdBy: userId,
    });
  }
}
