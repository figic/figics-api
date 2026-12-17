import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import {
  CrmDuplicateStrategy,
  CrmFormFieldType,
  LeadSource,
  LeadStatus,
} from '../../common/enums.js';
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
  CreateActivityDto,
  CreateContactDto,
  CreateFormDto,
  CreateLeadDto,
  CreatePipelineDto,
  FormFieldDto,
  ListContactsQueryDto,
  ListFormsQueryDto,
  ListLeadsQueryDto,
  ListSubmissionsQueryDto,
  PublicFormSubmitDto,
  PublicWebsiteEventDto,
  StageInputDto,
  UpdateContactDto,
  UpdateFormDto,
  UpdateLeadDto,
  UpdatePipelineDto,
} from './dto/crm.dto.js';
import {
  ContactSnapshot,
  CrmActivity,
  CrmActivityDocument,
  CrmContact,
  CrmContactDocument,
  CrmForm,
  CrmFormDocument,
  CrmFormField,
  CrmFormSubmission,
  CrmFormSubmissionDocument,
  CrmLead,
  CrmLeadDocument,
  CrmPipeline,
  CrmPipelineDocument,
  PipelineStage,
} from './schemas/crm.schemas.js';

const OPEN_LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified'];

@Injectable()
export class CrmService implements OnModuleInit {
  constructor(
    @InjectModel(CrmPipeline.name) private readonly pipelines: Model<CrmPipelineDocument>,
    @InjectModel(CrmContact.name) private readonly contacts: Model<CrmContactDocument>,
    @InjectModel(CrmLead.name) private readonly leads: Model<CrmLeadDocument>,
    @InjectModel(CrmActivity.name) private readonly activities: Model<CrmActivityDocument>,
    @InjectModel(CrmForm.name) private readonly forms: Model<CrmFormDocument>,
    @InjectModel(CrmFormSubmission.name)
    private readonly submissions: Model<CrmFormSubmissionDocument>,
    private readonly organizations: OrganizationsService,
    private readonly projects: ProjectsService,
    private readonly events: EventEmitter2,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.migrateLegacyDocuments();
  }

  async listPipelines(orgId: string, projectId: string) {
    const rows = await this.pipelines
      .find({ orgId, projectId })
      .sort({ isDefault: -1, createdAt: 1 })
      .lean()
      .exec();
    return rows.map((row) => presentOne(row));
  }

  async createPipeline(orgId: string, projectId: string, dto: CreatePipelineDto) {
    const isDefault = dto.isDefault === true || (await this.pipelines.countDocuments({ orgId, projectId })) === 0;
    if (isDefault) {
      await this.pipelines.updateMany({ orgId, projectId }, { $set: { isDefault: false } }).exec();
    }
    const pipeline = await this.pipelines.create({
      orgId,
      projectId,
      name: dto.name.trim(),
      isDefault,
      stages: this.stagesFrom(dto.stages),
    });
    return presentOne(pipeline.toObject());
  }

  async updatePipeline(
    orgId: string,
    projectId: string,
    pipelineId: string,
    dto: UpdatePipelineDto,
  ) {
    const pipeline = await this.pipelines.findOne({ _id: pipelineId, orgId, projectId }).exec();
    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }
    if (dto.name) {
      pipeline.name = dto.name.trim();
    }
    if (dto.stages) {
      const next = this.stagesFrom(dto.stages);
      const removed = pipeline.stages
        .map((stage) => stage.id)
        .filter((id) => !next.some((stage) => stage.id === id));
      if (removed.length) {
        const stuck = await this.leads
          .countDocuments({ orgId, projectId, pipelineId, stageId: { $in: removed } })
          .exec();
        if (stuck > 0) {
          throw new BadRequestException(
            'Move leads out of a stage before removing it from the pipeline',
          );
        }
      }
      pipeline.stages = next;
    }
    if (dto.isDefault === true) {
      await this.pipelines
        .updateMany({ orgId, projectId, _id: { $ne: pipeline._id } }, { $set: { isDefault: false } })
        .exec();
      pipeline.isDefault = true;
    } else if (dto.isDefault === false) {
      pipeline.isDefault = false;
    }
    await pipeline.save();
    return presentOne(pipeline.toObject());
  }

  async deletePipeline(orgId: string, projectId: string, pipelineId: string) {
    const inUse = await this.leads.countDocuments({ orgId, projectId, pipelineId }).exec();
    if (inUse > 0) {
      throw new BadRequestException('Move or delete leads before deleting this pipeline');
    }
    const pipeline = await this.pipelines
      .findOneAndDelete({ _id: pipelineId, orgId, projectId })
      .exec();
    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }
    if (pipeline.isDefault) {
      const next = await this.pipelines
        .findOneAndUpdate({ orgId, projectId }, { $set: { isDefault: true } }, { sort: { createdAt: 1 } })
        .exec();
      void next;
    }
    return { deleted: true };
  }

  async listContacts(orgId: string, projectId: string, query: ListContactsQueryDto) {
    const filter: Record<string, unknown> = { orgId, projectId };
    if (query.q) {
      const pattern = escapeRegex(query.q);
      filter.$or = [
        { fullName: { $regex: pattern, $options: 'i' } },
        { email: { $regex: pattern, $options: 'i' } },
        { phone: { $regex: pattern, $options: 'i' } },
        { company: { $regex: pattern, $options: 'i' } },
      ];
    }
    return cursorPaginate(this.contacts, filter, query);
  }

  async createContact(orgId: string, projectId: string, dto: CreateContactDto) {
    const contact = await this.contacts.create({
      orgId,
      projectId,
      fullName: dto.fullName.trim(),
      email: dto.email?.trim().toLowerCase(),
      phone: dto.phone?.trim(),
      company: dto.company?.trim(),
      tags: dto.tags ?? [],
      customFields: dto.customFields ?? {},
    });
    return presentOne(contact.toObject());
  }

  async getContact(orgId: string, projectId: string, contactId: string) {
    const contact = await this.contacts.findOne({ _id: contactId, orgId, projectId }).lean().exec();
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    const [leads, submissions, activities] = await Promise.all([
      this.leads.find({ orgId, projectId, contactId }).sort({ createdAt: -1 }).limit(50).lean().exec(),
      this.submissions
        .find({ orgId, projectId, contactId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
        .exec(),
      this.activities
        .find({ orgId, projectId, contactId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
        .exec(),
    ]);
    return {
      ...presentOne(contact),
      leads: leads.map((row) => presentOne(row)),
      submissions: submissions.map((row) => presentOne(row)),
      activities: activities.map((row) => presentOne(row)),
    };
  }

  async updateContact(
    orgId: string,
    projectId: string,
    contactId: string,
    dto: UpdateContactDto,
  ) {
    const contact = await this.contacts.findOne({ _id: contactId, orgId, projectId }).exec();
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    if (dto.fullName) contact.fullName = dto.fullName.trim();
    if (dto.email !== undefined) contact.email = dto.email.trim().toLowerCase() || undefined;
    if (dto.phone !== undefined) contact.phone = dto.phone.trim() || undefined;
    if (dto.company !== undefined) contact.company = dto.company.trim() || undefined;
    if (dto.tags) contact.tags = dto.tags;
    if (dto.customFields) contact.customFields = dto.customFields;
    await contact.save();
    const snapshot = this.snapshotFromContact(contact);
    await this.leads
      .updateMany(
        { orgId, projectId, contactId, status: { $in: OPEN_LEAD_STATUSES } },
        { $set: { contactSnapshot: snapshot } },
      )
      .exec();
    return presentOne(contact.toObject());
  }

  async listLeads(orgId: string, projectId: string, query: ListLeadsQueryDto) {
    const filter: Record<string, unknown> = { orgId, projectId };
    if (query.status) filter.status = query.status;
    if (query.source) filter.source = query.source;
    if (query.pipelineId) filter.pipelineId = query.pipelineId;
    if (query.stageId) filter.stageId = query.stageId;
    if (query.assignedToUserId) filter.assignedToUserId = query.assignedToUserId;
    if (query.q) {
      const pattern = escapeRegex(query.q);
      filter.$or = [
        { title: { $regex: pattern, $options: 'i' } },
        { 'contactSnapshot.fullName': { $regex: pattern, $options: 'i' } },
        { 'contactSnapshot.email': { $regex: pattern, $options: 'i' } },
        { 'contactSnapshot.phone': { $regex: pattern, $options: 'i' } },
        { 'contactSnapshot.company': { $regex: pattern, $options: 'i' } },
      ];
    }
    return cursorPaginate(this.leads, filter, query);
  }

  async createLead(orgId: string, projectId: string, userId: string | undefined, dto: CreateLeadDto) {
    await this.assertStage(orgId, projectId, dto.pipelineId, dto.stageId);
    const contact = dto.contactId
      ? await this.requireContact(orgId, projectId, dto.contactId)
      : await this.upsertContact(orgId, projectId, {
          fullName: dto.fullName?.trim() || dto.title?.trim() || 'Unknown',
          email: normalizeOptional(dto.email?.trim().toLowerCase()),
          phone: normalizeOptional(dto.phone?.trim()),
          company: normalizeOptional(dto.company?.trim()),
        });
    const snapshot = this.snapshotFromContact(contact);
    const title = dto.title?.trim() || snapshot.fullName;
    const now = new Date();
    const lead = await this.leads.create({
      orgId,
      projectId,
      contactId: contact._id,
      contactSnapshot: snapshot,
      title,
      pipelineId: dto.pipelineId,
      stageId: dto.stageId,
      status: dto.status ?? 'new',
      source: 'manual' satisfies LeadSource,
      assignedToUserId: dto.assignedToUserId,
      estimatedValue: dto.estimatedValue,
      lastActivityAt: now,
    });
    await this.activities.create({
      orgId,
      projectId,
      leadId: lead._id,
      contactId: contact._id,
      type: 'created',
      summary: 'Lead created',
      createdByUserId: userId,
    });
    await this.events.emitAsync(DomainEvents.crmLeadCreated, {
      orgId,
      projectId,
      leadId: String(lead._id),
      contactId: String(contact._id),
      source: 'manual',
    });
    return presentOne(lead.toObject());
  }

  async getLead(orgId: string, projectId: string, leadId: string) {
    const lead = await this.leads.findOne({ _id: leadId, orgId, projectId }).lean().exec();
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }
    return presentOne(lead);
  }

  async updateLead(orgId: string, projectId: string, leadId: string, dto: UpdateLeadDto) {
    const lead = await this.leads.findOne({ _id: leadId, orgId, projectId }).exec();
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }
    const previousStage = lead.stageId;
    const previousStatus = lead.status;
    const pipelineId = dto.pipelineId ?? String(lead.pipelineId);
    const stageId = dto.stageId ?? lead.stageId;
    if (dto.pipelineId || dto.stageId) {
      await this.assertStage(orgId, projectId, pipelineId, stageId);
      lead.pipelineId = pipelineId as unknown as CrmLead['pipelineId'];
      lead.stageId = stageId;
    }
    if (dto.title) lead.title = dto.title.trim();
    if (dto.status) lead.status = dto.status;
    if (dto.assignedToUserId !== undefined) {
      lead.assignedToUserId = dto.assignedToUserId as unknown as Types.ObjectId;
    }
    if (dto.estimatedValue !== undefined) lead.estimatedValue = dto.estimatedValue;
    if (dto.fullName || dto.email !== undefined || dto.phone !== undefined || dto.company !== undefined) {
      const contact = await this.contacts.findOne({ _id: lead.contactId, orgId, projectId }).exec();
      if (contact) {
        if (dto.fullName) contact.fullName = dto.fullName.trim();
        if (dto.email !== undefined) contact.email = dto.email.trim().toLowerCase() || undefined;
        if (dto.phone !== undefined) contact.phone = dto.phone.trim() || undefined;
        if (dto.company !== undefined) contact.company = dto.company.trim() || undefined;
        await contact.save();
        lead.contactSnapshot = this.snapshotFromContact(contact);
      }
    }
    lead.lastActivityAt = new Date();
    await lead.save();
    if (dto.stageId && dto.stageId !== previousStage) {
      await this.activities.create({
        orgId,
        projectId,
        leadId: lead._id,
        contactId: lead.contactId,
        type: 'stage_changed',
        summary: `Stage changed to ${dto.stageId}`,
        details: { from: previousStage, to: dto.stageId },
      });
    }
    if (dto.status && dto.status !== previousStatus) {
      await this.activities.create({
        orgId,
        projectId,
        leadId: lead._id,
        contactId: lead.contactId,
        type: 'status_changed',
        summary: `Status changed to ${dto.status}`,
        details: { from: previousStatus, to: dto.status },
      });
    }
    return presentOne(lead.toObject());
  }

  async deleteLead(orgId: string, projectId: string, leadId: string) {
    const lead = await this.leads.findOneAndDelete({ _id: leadId, orgId, projectId }).exec();
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }
    await this.activities.deleteMany({ orgId, projectId, leadId }).exec();
    return { deleted: true };
  }

  listActivities(orgId: string, projectId: string, leadId: string, query: ListLeadsQueryDto) {
    return cursorPaginate(this.activities, { orgId, projectId, leadId }, query);
  }

  async addActivity(
    orgId: string,
    projectId: string,
    leadId: string,
    userId: string,
    dto: CreateActivityDto,
  ) {
    const lead = await this.leads.findOne({ _id: leadId, orgId, projectId }).exec();
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }
    const activity = await this.activities.create({
      orgId,
      projectId,
      leadId,
      contactId: lead.contactId,
      type: dto.type,
      summary: dto.summary.trim(),
      details: dto.details,
      createdByUserId: userId,
    });
    lead.lastActivityAt = new Date();
    await lead.save();
    return presentOne(activity.toObject());
  }

  async board(orgId: string, projectId: string, pipelineId?: string) {
    const pipeline = pipelineId
      ? await this.pipelines.findOne({ _id: pipelineId, orgId, projectId }).lean().exec()
      : await this.pipelines
          .findOne({ orgId, projectId, isDefault: true })
          .lean()
          .exec()
          .then(
            async (row) =>
              row ??
              (await this.pipelines.findOne({ orgId, projectId }).sort({ createdAt: 1 }).lean().exec()),
          );
    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }
    const leads = await this.leads
      .find({ orgId, projectId, pipelineId: pipeline._id })
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .limit(201)
      .lean()
      .exec();
    const truncated = leads.length > 200;
    const visible = truncated ? leads.slice(0, 200) : leads;
    const columns = [...pipeline.stages]
      .sort((left, right) => left.order - right.order)
      .map((stage) => ({
        stage,
        leads: visible.filter((lead) => lead.stageId === stage.id).map((lead) => presentOne(lead)),
      }));
    return { pipeline: presentOne(pipeline), columns, truncated };
  }

  async listForms(orgId: string, projectId: string, query: ListFormsQueryDto) {
    const filter: Record<string, unknown> = { orgId, projectId };
    if (query.status) filter.status = query.status;
    return cursorPaginate(this.forms, filter, query);
  }

  async projectStats(orgId: string, projectId: string) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [
      leadsTotal,
      leadsOpen,
      leadsWon,
      contactsTotal,
      formsTotal,
      formsPublished,
      submissionsTotal,
      submissionsLast24h,
      recentActivity,
    ] = await Promise.all([
      this.leads.countDocuments({ orgId, projectId }).exec(),
      this.leads.countDocuments({ orgId, projectId, status: { $in: OPEN_LEAD_STATUSES } }).exec(),
      this.leads.countDocuments({ orgId, projectId, status: 'won' }).exec(),
      this.contacts.countDocuments({ orgId, projectId }).exec(),
      this.forms.countDocuments({ orgId, projectId }).exec(),
      this.forms.countDocuments({ orgId, projectId, status: 'published' }).exec(),
      this.submissions.countDocuments({ orgId, projectId }).exec(),
      this.submissions.countDocuments({ orgId, projectId, createdAt: { $gte: since } }).exec(),
      this.activities
        .find({ orgId, projectId })
        .sort({ createdAt: -1 })
        .limit(12)
        .lean()
        .exec(),
    ]);
    return {
      leadsTotal,
      leadsOpen,
      leadsWon,
      contactsTotal,
      formsTotal,
      formsPublished,
      submissionsTotal,
      submissionsLast24h,
      recentActivity: recentActivity.map((row) => presentOne(row)),
    };
  }

  async formsStats(orgId: string, projectId: string) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const seriesStart = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
    seriesStart.setUTCHours(0, 0, 0, 0);
    const [
      formsTotal,
      formsPublished,
      formsDraft,
      formsArchived,
      submissionsTotal,
      submissionsLast24h,
      grouped,
    ] = await Promise.all([
      this.forms.countDocuments({ orgId, projectId }).exec(),
      this.forms.countDocuments({ orgId, projectId, status: 'published' }).exec(),
      this.forms.countDocuments({ orgId, projectId, status: 'draft' }).exec(),
      this.forms.countDocuments({ orgId, projectId, status: 'archived' }).exec(),
      this.submissions.countDocuments({ orgId, projectId }).exec(),
      this.submissions.countDocuments({ orgId, projectId, createdAt: { $gte: since } }).exec(),
      this.submissions
        .aggregate<{ _id: string; count: number }>([
          {
            $match: {
              orgId: new Types.ObjectId(orgId),
              projectId: new Types.ObjectId(projectId),
              createdAt: { $gte: seriesStart },
            },
          },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ])
        .exec(),
    ]);
    const byDay = new Map(grouped.map((row) => [row._id, row.count]));
    const submissionsByDay: Array<{ date: string; count: number }> = [];
    for (let i = 0; i < 14; i += 1) {
      const day = new Date(seriesStart.getTime() + i * 24 * 60 * 60 * 1000);
      const key = day.toISOString().slice(0, 10);
      submissionsByDay.push({ date: key, count: byDay.get(key) ?? 0 });
    }
    return {
      formsTotal,
      formsPublished,
      formsDraft,
      formsArchived,
      submissionsTotal,
      submissionsLast24h,
      submissionsByDay,
    };
  }

  async createForm(orgId: string, projectId: string, dto: CreateFormDto) {
    const slug = dto.slug ? assertSlug(dto.slug) : slugify(dto.name);
    this.validateLeadSettings(dto.leadSettings);
    if (dto.leadSettings.pipelineId && dto.leadSettings.stageId) {
      await this.assertStage(orgId, projectId, dto.leadSettings.pipelineId, dto.leadSettings.stageId);
    }
    const fields = this.fieldsFrom(dto.fields);
    const layout = this.layoutFrom(dto.layout, fields);
    try {
      const form = await this.forms.create({
        orgId,
        projectId,
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim(),
        status: 'draft',
        version: 1,
        allowedOrigins: dto.allowedOrigins ?? [],
        submitRedirectUrl: dto.submitRedirectUrl?.trim(),
        successMessage: dto.successMessage?.trim(),
        style: { type: dto.style?.type ?? 'inherit' },
        fields,
        layout,
        leadSettings: {
          createLead: dto.leadSettings.createLead,
          pipelineId: dto.leadSettings.pipelineId,
          stageId: dto.leadSettings.stageId,
          duplicateStrategy: dto.leadSettings.duplicateStrategy,
        },
      });
      return presentOne(form.toObject());
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException('Form slug is already taken in this project');
      }
      throw error;
    }
  }

  async getForm(orgId: string, projectId: string, formId: string) {
    const form = await this.forms.findOne({ _id: formId, orgId, projectId }).lean().exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    return presentOne(form);
  }

  async updateForm(orgId: string, projectId: string, formId: string, dto: UpdateFormDto) {
    const form = await this.forms.findOne({ _id: formId, orgId, projectId }).exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    let bumpVersion = false;
    if (dto.name) form.name = dto.name.trim();
    if (dto.description !== undefined) form.description = dto.description.trim() || undefined;
    if (dto.allowedOrigins) form.allowedOrigins = dto.allowedOrigins;
    if (dto.submitRedirectUrl !== undefined) {
      form.submitRedirectUrl = dto.submitRedirectUrl.trim() || undefined;
    }
    if (dto.successMessage !== undefined) {
      form.successMessage = dto.successMessage.trim() || undefined;
    }
    if (dto.style) {
      form.style = { type: dto.style.type };
    }
    if (dto.fields) {
      form.fields = this.fieldsFrom(dto.fields);
      bumpVersion = true;
    }
    if (dto.layout || dto.fields) {
      form.layout = this.layoutFrom(dto.layout ?? form.layout, form.fields);
      bumpVersion = true;
    }
    if (dto.leadSettings) {
      this.validateLeadSettings(dto.leadSettings);
      if (dto.leadSettings.pipelineId && dto.leadSettings.stageId) {
        await this.assertStage(
          orgId,
          projectId,
          dto.leadSettings.pipelineId,
          dto.leadSettings.stageId,
        );
      }
      form.leadSettings = {
        createLead: dto.leadSettings.createLead,
        pipelineId: dto.leadSettings.pipelineId as unknown as Types.ObjectId | undefined,
        stageId: dto.leadSettings.stageId,
        duplicateStrategy: dto.leadSettings.duplicateStrategy,
      };
      bumpVersion = true;
    }
    if (bumpVersion) {
      form.version += 1;
    }
    await form.save();
    return presentOne(form.toObject());
  }

  async publishForm(orgId: string, projectId: string, formId: string) {
    const form = await this.forms.findOne({ _id: formId, orgId, projectId }).exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    if (!form.fields.length) {
      throw new BadRequestException('Add at least one field before publishing');
    }
    form.status = 'published';
    form.version += 1;
    await form.save();
    return presentOne(form.toObject());
  }

  async archiveForm(orgId: string, projectId: string, formId: string) {
    const form = await this.forms.findOne({ _id: formId, orgId, projectId }).exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    form.status = 'archived';
    await form.save();
    return presentOne(form.toObject());
  }

  async deleteForm(orgId: string, projectId: string, formId: string) {
    const form = await this.forms.findOneAndDelete({ _id: formId, orgId, projectId }).exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    return { deleted: true };
  }

  formIntegration(orgId: string, projectId: string, form: Record<string, unknown>) {
    const slug = String(form.slug);
    const base = this.publicBaseUrl();
    const formUrl = `${base}/v1/public/crm/projects/${projectId}/forms/${slug}`;
    const embedScriptUrl = `${base}/v1/public/crm/embed.js`;
    const fields = Array.isArray(form.fields) ? (form.fields as CrmFormField[]) : [];
    const samplePayload: Record<string, unknown> = {};
    for (const field of fields) {
      samplePayload[field.key] =
        field.type === 'checkbox' ? false : field.type === 'number' ? 0 : `sample_${field.key}`;
    }

    const embedSnippet = [
      `<script`,
      `  src=${JSON.stringify(embedScriptUrl)}`,
      `  data-project-id=${JSON.stringify(projectId)}`,
      `  data-form-slug=${JSON.stringify(slug)}`,
      `  async`,
      `></script>`,
    ].join('\n');

    return {
      formUrl,
      schemaUrl: formUrl,
      submitUrl: formUrl,
      embedScriptUrl,
      samplePayload,
      embedSnippet,
    };
  }

  async getFormIntegration(orgId: string, projectId: string, formId: string) {
    const form = await this.getForm(orgId, projectId, formId);
    return this.formIntegration(orgId, projectId, form);
  }

  async listSubmissions(orgId: string, projectId: string, query: ListSubmissionsQueryDto) {
    const filter: Record<string, unknown> = { orgId, projectId };
    if (query.formSlug) filter.formSlug = query.formSlug.toLowerCase();
    if (query.contactId) filter.contactId = query.contactId;
    if (query.leadId) filter.leadId = query.leadId;
    return cursorPaginate(this.submissions, filter, query);
  }

  async getPublicForm(projectId: string, formSlug: string) {
    const scope = await this.resolvePublicProject(projectId);
    const form = await this.forms
      .findOne({
        orgId: scope.orgId,
        projectId: scope.projectId,
        slug: formSlug.toLowerCase(),
        status: 'published',
      })
      .lean()
      .exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    return {
      name: form.name,
      slug: form.slug,
      version: form.version,
      fields: form.fields,
      layout: form.layout ?? [],
      style: { type: form.style?.type ?? 'inherit' },
      successMessage: form.successMessage,
      submitRedirectUrl: form.submitRedirectUrl,
    };
  }

  async submitPublicForm(
    projectId: string,
    formSlug: string,
    dto: PublicFormSubmitDto,
    origin?: string,
  ) {
    const scope = await this.resolvePublicProject(projectId);
    const form = await this.forms
      .findOne({
        orgId: scope.orgId,
        projectId: scope.projectId,
        slug: formSlug.toLowerCase(),
        status: 'published',
      })
      .lean()
      .exec();
    if (!form) {
      throw new NotFoundException('Form not found');
    }
    this.assertOriginAllowed(form.allowedOrigins ?? [], origin);
    const payload = this.validateFormPayload(form.fields, dto.payload ?? {});
    const mapped = this.mapPayloadToContact(form.fields, payload);
    const contact = await this.upsertContact(scope.orgId, scope.projectId, mapped.contact);
    const result = await this.applyLeadSettings({
      orgId: scope.orgId,
      projectId: scope.projectId,
      contact,
      title: mapped.title,
      source: 'website_form',
      sourceMeta: {
        formSlug: form.slug,
        pageUrl: dto.sourceMeta?.pageUrl,
        utm: dto.sourceMeta?.utm,
      },
      leadSettings: {
        createLead: form.leadSettings.createLead,
        pipelineId: form.leadSettings.pipelineId ? String(form.leadSettings.pipelineId) : undefined,
        stageId: form.leadSettings.stageId,
        duplicateStrategy: form.leadSettings.duplicateStrategy,
      },
      activityType: 'form_submitted',
      activitySummary: `Form submitted: ${form.name}`,
      activityDetails: { formSlug: form.slug, formVersion: form.version, payload },
    });
    const submission = await this.submissions.create({
      orgId: scope.orgId,
      projectId: scope.projectId,
      formId: form._id,
      formSlug: form.slug,
      formVersion: form.version,
      payload,
      sourceMeta: dto.sourceMeta,
      contactId: contact._id,
      leadId: result.leadId,
    });
    return {
      accepted: true,
      submissionId: String(submission._id),
      contactId: String(contact._id),
      leadId: result.leadId ? String(result.leadId) : null,
      createdLead: result.createdLead,
    };
  }

  async ingestWebsiteEvent(projectId: string, dto: PublicWebsiteEventDto, origin?: string) {
    const scope = await this.resolvePublicProject(projectId);
    void origin;
    const contact = await this.upsertContact(scope.orgId, scope.projectId, {
      fullName: dto.fullName.trim(),
      email: dto.email?.trim().toLowerCase(),
      phone: dto.phone?.trim(),
      company: dto.company?.trim(),
    });
    const result = await this.applyLeadSettings({
      orgId: scope.orgId,
      projectId: scope.projectId,
      contact,
      title: dto.title?.trim() || dto.fullName.trim(),
      source: 'website_lead',
      sourceMeta: {
        eventName: dto.eventName.trim(),
        pageUrl: dto.sourceMeta?.pageUrl,
        utm: dto.sourceMeta?.utm,
      },
      leadSettings: {
        createLead: true,
        duplicateStrategy: 'attach_to_open_lead',
      },
      activityType: 'website_event',
      activitySummary: `Website event: ${dto.eventName.trim()}`,
      activityDetails: {
        eventName: dto.eventName.trim(),
        pageUrl: dto.sourceMeta?.pageUrl,
      },
    });
    return {
      accepted: true,
      contactId: String(contact._id),
      leadId: result.leadId ? String(result.leadId) : null,
      createdLead: result.createdLead,
    };
  }

  @OnEvent(DomainEvents.projectCreated)
  async onProjectCreated(payload: ProjectScopePayload) {
    const organization = await this.organizations.findById(payload.orgId);
    if (!organization?.enabledModules.crm) {
      return;
    }
    const existing = await this.pipelines
      .findOne({ orgId: payload.orgId, projectId: payload.projectId })
      .select('_id')
      .lean()
      .exec();
    if (existing) {
      return;
    }
    await this.createDefaultPipeline(payload.orgId, payload.projectId);
  }

  @OnEvent(DomainEvents.cmsFormSubmitted)
  async onFormSubmitted(payload: CmsFormSubmittedPayload) {
    const organization = await this.organizations.findById(payload.orgId);
    if (!organization?.enabledModules.crm) {
      return;
    }
    const contact = await this.upsertContact(payload.orgId, payload.projectId, {
      fullName: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
    });
    await this.applyLeadSettings({
      orgId: payload.orgId,
      projectId: payload.projectId,
      contact,
      title: payload.name.trim(),
      source: 'website_form',
      sourceMeta: { formSlug: payload.modelSlug },
      leadSettings: {
        createLead: true,
        duplicateStrategy: 'attach_to_open_lead',
      },
      activityType: 'form_submitted',
      activitySummary: payload.message?.trim()
        ? `Created from CMS form ${payload.modelSlug}: ${payload.message.trim()}`
        : `Created from CMS form ${payload.modelSlug}`,
      activityDetails: { modelSlug: payload.modelSlug, message: payload.message },
    });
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
      this.pipelines.deleteMany(filter).exec(),
      this.contacts.deleteMany(filter).exec(),
      this.leads.deleteMany(filter).exec(),
      this.activities.deleteMany(filter).exec(),
      this.forms.deleteMany(filter).exec(),
      this.submissions.deleteMany(filter).exec(),
    ]);
  }

  private async createDefaultPipeline(orgId: string, projectId: string) {
    return this.pipelines.create({
      orgId,
      projectId,
      name: 'Sales',
      isDefault: true,
      stages: [
        { id: randomUUID(), name: 'New', order: 0 },
        { id: randomUUID(), name: 'Qualified', order: 1 },
        { id: randomUUID(), name: 'Proposal', order: 2 },
        { id: randomUUID(), name: 'Won', order: 3, isWon: true },
        { id: randomUUID(), name: 'Lost', order: 4, isLost: true },
      ],
    });
  }

  private stagesFrom(inputs: StageInputDto[]): PipelineStage[] {
    if (!inputs.length) {
      throw new BadRequestException('A pipeline needs at least one stage');
    }
    return inputs.map((stage, order) => ({
      id: stage.id?.trim() || randomUUID(),
      name: stage.name.trim(),
      order,
      color: stage.color?.trim(),
      isWon: Boolean(stage.isWon),
      isLost: Boolean(stage.isLost),
    }));
  }

  private layoutFrom(
    layout: unknown,
    fields: CrmFormField[],
  ): Record<string, unknown>[] {
    const fieldKeys = new Set(fields.map((field) => field.key));
    if (!Array.isArray(layout) || layout.length === 0) {
      return [
        {
          type: 'section',
          id: randomUUID(),
          children: [
            { type: 'heading', id: randomUUID(), text: 'Heading', level: 2 },
            {
              type: 'paragraph',
              id: randomUUID(),
              text: 'Tell us about your team and we will follow up within one business day.',
            },
            ...fields.map((field) => ({
              type: 'field',
              id: randomUUID(),
              fieldKey: field.key,
            })),
          ],
        },
      ];
    }

    const parseContent = (node: unknown, depth: number): Record<string, unknown> => {
      if (depth > 4) {
        throw new BadRequestException('Form layout is nested too deeply');
      }
      if (!node || typeof node !== 'object') {
        throw new BadRequestException('Invalid form layout node');
      }
      const item = node as Record<string, unknown>;
      if (item.type === 'heading') {
        const level = Number(item.level ?? 2);
        return {
          type: 'heading',
          id: String(item.id ?? randomUUID()),
          text: String(item.text ?? 'Heading').slice(0, 200),
          level: level >= 1 && level <= 6 ? level : 2,
        };
      }
      if (item.type === 'paragraph') {
        return {
          type: 'paragraph',
          id: String(item.id ?? randomUUID()),
          text: String(item.text ?? '').slice(0, 2000),
        };
      }
      if (item.type === 'field') {
        const fieldKey = String(item.fieldKey ?? '');
        if (!fieldKeys.has(fieldKey)) {
          throw new BadRequestException(`Layout references unknown field: ${fieldKey}`);
        }
        return {
          type: 'field',
          id: String(item.id ?? randomUUID()),
          fieldKey,
        };
      }
      throw new BadRequestException('Layout content must be heading, paragraph, or field');
    };

    const parseColumn = (column: unknown, depth: number): Record<string, unknown> => {
      if (!column || typeof column !== 'object') {
        throw new BadRequestException('Invalid layout column');
      }
      const col = column as Record<string, unknown>;
      const width = Number(col.width ?? 12);
      const children = Array.isArray(col.children) ? col.children : [];
      return {
        id: String(col.id ?? randomUUID()),
        width: Number.isFinite(width) && width > 0 && width <= 12 ? width : 12,
        children: children.map((child) => parseContent(child, depth + 1)),
      };
    };

    const parseBlock = (node: unknown, depth: number): Record<string, unknown> => {
      if (!node || typeof node !== 'object') {
        throw new BadRequestException('Invalid form layout node');
      }
      const item = node as Record<string, unknown>;
      if (item.type === 'row') {
        const columns = Array.isArray(item.columns) ? item.columns : [];
        if (!columns.length) {
          throw new BadRequestException('A row needs at least one column');
        }
        return {
          type: 'row',
          id: String(item.id ?? randomUUID()),
          columns: columns.map((column) => parseColumn(column, depth + 1)),
        };
      }
      return parseContent(node, depth);
    };

    const normalizeLegacySection = (item: Record<string, unknown>): Record<string, unknown> => {
      if (Array.isArray(item.children)) {
        return {
          type: 'section',
          id: String(item.id ?? randomUUID()),
          children: item.children.map((child) => parseBlock(child, 1)),
        };
      }
      const columns = Array.isArray(item.columns) ? item.columns : [];
      if (!columns.length) {
        throw new BadRequestException('A section needs at least one child');
      }
      if (columns.length === 1) {
        const only = columns[0] as Record<string, unknown>;
        const kids = Array.isArray(only.children) ? only.children : [];
        return {
          type: 'section',
          id: String(item.id ?? randomUUID()),
          children: kids.map((child) => {
            if (child && typeof child === 'object' && (child as Record<string, unknown>).type === 'section') {
              const nested = normalizeLegacySection(child as Record<string, unknown>);
              const nestedChildren = Array.isArray(nested.children) ? nested.children : [];
              return {
                type: 'row',
                id: randomUUID(),
                columns: [
                  {
                    id: randomUUID(),
                    width: 12,
                    children: nestedChildren.filter(
                      (block) =>
                        block &&
                        typeof block === 'object' &&
                        ['heading', 'paragraph', 'field'].includes(
                          String((block as Record<string, unknown>).type),
                        ),
                    ),
                  },
                ],
              };
            }
            return parseBlock(child, 1);
          }),
        };
      }
      return {
        type: 'section',
        id: String(item.id ?? randomUUID()),
        children: [
          {
            type: 'row',
            id: randomUUID(),
            columns: columns.map((column) => parseColumn(column, 1)),
          },
        ],
      };
    };

    return layout.map((node) => {
      if (!node || typeof node !== 'object') {
        throw new BadRequestException('Invalid form layout');
      }
      const item = node as Record<string, unknown>;
      if (item.type !== 'section') {
        throw new BadRequestException('Root layout nodes must be sections');
      }
      return normalizeLegacySection(item);
    });
  }

  private fieldsFrom(inputs: FormFieldDto[]): CrmFormField[] {
    if (!inputs.length) {
      throw new BadRequestException('A form needs at least one field');
    }
    const keys = new Set<string>();
    return inputs
      .slice()
      .sort((left, right) => left.order - right.order)
      .map((field, index) => {
        const key = field.key.trim();
        if (!/^[a-z][a-z0-9_]*$/.test(key)) {
          throw new BadRequestException(`Invalid field key: ${field.key}`);
        }
        if (keys.has(key)) {
          throw new BadRequestException(`Duplicate field key: ${key}`);
        }
        keys.add(key);
        if (field.type === 'select' && (!field.options || field.options.length === 0)) {
          throw new BadRequestException(`Select field ${key} needs options`);
        }
        return {
          key,
          label: field.label.trim(),
          type: field.type,
          required: Boolean(field.required),
          placeholder: field.placeholder?.trim(),
          options: field.options,
          mapsTo: field.mapsTo,
          order: index,
        };
      });
  }

  private validateLeadSettings(settings: {
    createLead: boolean;
    duplicateStrategy: CrmDuplicateStrategy;
    pipelineId?: string;
    stageId?: string;
  }) {
    if (
      settings.createLead &&
      settings.duplicateStrategy !== 'update_contact_only' &&
      ((settings.pipelineId && !settings.stageId) || (!settings.pipelineId && settings.stageId))
    ) {
      throw new BadRequestException('pipelineId and stageId must be set together');
    }
  }

  private async assertStage(orgId: string, projectId: string, pipelineId: string, stageId: string) {
    const pipeline = await this.pipelines
      .findOne({ _id: pipelineId, orgId, projectId })
      .lean()
      .exec();
    if (!pipeline) {
      throw new NotFoundException('Pipeline not found');
    }
    if (!pipeline.stages.some((stage) => stage.id === stageId)) {
      throw new BadRequestException('Stage does not belong to this pipeline');
    }
  }

  private async requireContact(orgId: string, projectId: string, contactId: string) {
    const contact = await this.contacts.findOne({ _id: contactId, orgId, projectId }).exec();
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return contact;
  }

  private snapshotFromContact(contact: {
    fullName: string;
    email?: string;
    phone?: string;
    company?: string;
  }): ContactSnapshot {
    return {
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone,
      company: contact.company,
    };
  }

  private async upsertContact(
    orgId: string,
    projectId: string,
    input: {
      fullName: string;
      email?: string;
      phone?: string;
      company?: string;
      customFields?: Record<string, unknown>;
    },
  ) {
    let contact: CrmContactDocument | null = null;
    if (input.email) {
      contact = await this.contacts.findOne({ orgId, projectId, email: input.email }).exec();
    }
    if (!contact && input.phone) {
      contact = await this.contacts.findOne({ orgId, projectId, phone: input.phone }).exec();
    }
    if (contact) {
      if (input.fullName) contact.fullName = input.fullName;
      if (input.email) contact.email = input.email;
      if (input.phone) contact.phone = input.phone;
      if (input.company !== undefined) contact.company = input.company;
      if (input.customFields) {
        contact.customFields = { ...(contact.customFields ?? {}), ...input.customFields };
        contact.markModified('customFields');
      }
      await contact.save();
      return contact;
    }
    return this.contacts.create({
      orgId,
      projectId,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      company: input.company,
      tags: [],
      customFields: input.customFields ?? {},
    });
  }

  private async applyLeadSettings(input: {
    orgId: string;
    projectId: string;
    contact: CrmContactDocument;
    title: string;
    source: LeadSource;
    sourceMeta?: {
      formSlug?: string;
      pageUrl?: string;
      eventName?: string;
      utm?: Record<string, unknown>;
    };
    leadSettings: {
      createLead: boolean;
      pipelineId?: string;
      stageId?: string;
      duplicateStrategy: CrmDuplicateStrategy;
    };
    activityType: CrmActivity['type'];
    activitySummary: string;
    activityDetails?: Record<string, unknown>;
  }) {
    const snapshot = this.snapshotFromContact(input.contact);
    if (!input.leadSettings.createLead || input.leadSettings.duplicateStrategy === 'update_contact_only') {
      return { leadId: undefined as Types.ObjectId | undefined, createdLead: false };
    }

    let lead: CrmLeadDocument | null = null;
    let createdLead = false;
    if (input.leadSettings.duplicateStrategy === 'attach_to_open_lead') {
      lead = await this.leads
        .findOne({
          orgId: input.orgId,
          projectId: input.projectId,
          contactId: input.contact._id,
          status: { $in: OPEN_LEAD_STATUSES },
        })
        .sort({ lastActivityAt: -1, createdAt: -1 })
        .exec();
    }

    if (!lead) {
      const target = await this.resolvePipelineStage(
        input.orgId,
        input.projectId,
        input.leadSettings.pipelineId,
        input.leadSettings.stageId,
      );
      const now = new Date();
      lead = await this.leads.create({
        orgId: input.orgId,
        projectId: input.projectId,
        contactId: input.contact._id,
        contactSnapshot: snapshot,
        title: input.title,
        pipelineId: target.pipelineId,
        stageId: target.stageId,
        status: 'new',
        source: input.source,
        sourceMeta: input.sourceMeta,
        lastActivityAt: now,
      });
      createdLead = true;
      await this.activities.create({
        orgId: input.orgId,
        projectId: input.projectId,
        leadId: lead._id,
        contactId: input.contact._id,
        type: 'created',
        summary: 'Lead created',
      });
      await this.events.emitAsync(DomainEvents.crmLeadCreated, {
        orgId: input.orgId,
        projectId: input.projectId,
        leadId: String(lead._id),
        contactId: String(input.contact._id),
        source: input.source,
      });
    } else {
      lead.contactSnapshot = snapshot;
      if (input.title) lead.title = input.title;
      if (input.sourceMeta) lead.sourceMeta = input.sourceMeta;
      lead.lastActivityAt = new Date();
      await lead.save();
    }

    await this.activities.create({
      orgId: input.orgId,
      projectId: input.projectId,
      leadId: lead._id,
      contactId: input.contact._id,
      type: input.activityType,
      summary: input.activitySummary,
      details: input.activityDetails,
    });
    lead.lastActivityAt = new Date();
    await lead.save();
    return { leadId: lead._id, createdLead };
  }

  private async resolvePipelineStage(
    orgId: string,
    projectId: string,
    pipelineId?: string,
    stageId?: string,
  ) {
    let pipeline = pipelineId
      ? await this.pipelines.findOne({ _id: pipelineId, orgId, projectId }).exec()
      : await this.pipelines.findOne({ orgId, projectId, isDefault: true }).exec();
    if (!pipeline) {
      pipeline = await this.pipelines.findOne({ orgId, projectId }).sort({ createdAt: 1 }).exec();
    }
    if (!pipeline) {
      pipeline = await this.createDefaultPipeline(orgId, projectId);
    }
    const stage =
      (stageId ? pipeline.stages.find((item) => item.id === stageId) : undefined) ??
      [...pipeline.stages].sort((left, right) => left.order - right.order)[0];
    if (!stage) {
      throw new BadRequestException('Pipeline has no stages');
    }
    return { pipelineId: pipeline._id, stageId: stage.id };
  }

  private validateFormPayload(fields: CrmFormField[], payload: Record<string, unknown>) {
    const sanitized: Record<string, unknown> = {};
    const allowed = new Set(fields.map((field) => field.key));
    for (const key of Object.keys(payload)) {
      if (!allowed.has(key)) {
        throw new BadRequestException(`Unexpected field: ${key}`);
      }
    }
    for (const field of fields) {
      const raw = payload[field.key];
      if (raw === undefined || raw === null || raw === '') {
        if (field.required) {
          throw new BadRequestException(`${field.label} is required`);
        }
        continue;
      }
      sanitized[field.key] = this.coerceFieldValue(field, raw);
    }
    return sanitized;
  }

  private coerceFieldValue(field: CrmFormField, raw: unknown) {
    switch (field.type as CrmFormFieldType) {
      case 'checkbox':
        if (typeof raw === 'boolean') return raw;
        if (raw === 'true' || raw === 'on' || raw === '1') return true;
        if (raw === 'false' || raw === '0') return false;
        throw new BadRequestException(`${field.label} must be a boolean`);
      case 'number': {
        const value = typeof raw === 'number' ? raw : Number(raw);
        if (!Number.isFinite(value)) {
          throw new BadRequestException(`${field.label} must be a number`);
        }
        return value;
      }
      case 'select': {
        const value = String(raw);
        if (field.options && !field.options.includes(value)) {
          throw new BadRequestException(`${field.label} has an invalid option`);
        }
        return value;
      }
      case 'email': {
        const value = String(raw).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          throw new BadRequestException(`${field.label} must be a valid email`);
        }
        return value;
      }
      default:
        return String(raw).trim();
    }
  }

  private mapPayloadToContact(fields: CrmFormField[], payload: Record<string, unknown>) {
    const contact: {
      fullName: string;
      email?: string;
      phone?: string;
      company?: string;
      customFields?: Record<string, unknown>;
    } = { fullName: 'Unknown' };
    let title: string | undefined;
    const customFields: Record<string, unknown> = {};
    for (const field of fields) {
      const value = payload[field.key];
      if (value === undefined) continue;
      switch (field.mapsTo) {
        case 'fullName':
          contact.fullName = String(value);
          break;
        case 'email':
          contact.email = String(value).toLowerCase();
          break;
        case 'phone':
          contact.phone = String(value);
          break;
        case 'company':
          contact.company = String(value);
          break;
        case 'title':
          title = String(value);
          break;
        case 'customField':
          customFields[field.key] = value;
          break;
        default:
          break;
      }
    }
    if (contact.fullName === 'Unknown' && contact.email) {
      contact.fullName = contact.email;
    }
    if (Object.keys(customFields).length) {
      contact.customFields = customFields;
    }
    return { contact, title: title || contact.fullName };
  }

  private assertOriginAllowed(allowedOrigins: string[], origin?: string) {
    if (!allowedOrigins.length) {
      return;
    }
    if (!origin || !allowedOrigins.includes(origin)) {
      throw new ForbiddenException('Origin is not allowed for this form');
    }
  }

  private async resolvePublicProject(projectId: string) {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    const organization = await this.organizations.findById(project.orgId);
    if (!organization?.enabledModules.crm) {
      throw new ForbiddenException('CRM is not enabled for this organization');
    }
    return { orgId: project.orgId, projectId: project.id };
  }

  private publicBaseUrl() {
    const configured = this.config.get<string>('PUBLIC_API_URL')?.replace(/\/$/, '');
    if (configured) return configured;
    const port = this.config.get<string>('PORT') ?? '4100';
    return `http://localhost:${port}`;
  }

  private async migrateLegacyDocuments() {
    await this.pipelines.updateMany({ isDefault: { $exists: false } }, { $set: { isDefault: false } });
    const pipelineGroups = await this.pipelines.aggregate<{
      _id: { orgId: Types.ObjectId; projectId: Types.ObjectId };
      firstId: Types.ObjectId;
    }>([
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: { orgId: '$orgId', projectId: '$projectId' },
          firstId: { $first: '$_id' },
          hasDefault: { $max: { $cond: ['$isDefault', 1, 0] } },
        },
      },
      { $match: { hasDefault: 0 } },
    ]);
    for (const group of pipelineGroups) {
      await this.pipelines.updateOne({ _id: group.firstId }, { $set: { isDefault: true } });
    }
    const pipelines = await this.pipelines.find({}).lean().exec();
    for (const pipeline of pipelines) {
      let changed = false;
      const stages = (pipeline.stages ?? []).map((stage) => {
        const next = { ...stage };
        if (stage.isWon === undefined && /^won$/i.test(stage.name)) {
          next.isWon = true;
          changed = true;
        }
        if (stage.isLost === undefined && /^lost$/i.test(stage.name)) {
          next.isLost = true;
          changed = true;
        }
        return next;
      });
      if (changed) {
        await this.pipelines.updateOne({ _id: pipeline._id }, { $set: { stages } });
      }
    }

    const legacyLeads = await this.leads.collection
      .find({ $or: [{ contactId: { $exists: false } }, { title: { $exists: false } }] })
      .toArray();
    for (const raw of legacyLeads) {
      const fullName = String(raw.name ?? raw.title ?? 'Unknown');
      const email = typeof raw.email === 'string' ? raw.email.toLowerCase() : undefined;
      const phone = typeof raw.phone === 'string' ? raw.phone : undefined;
      const company = typeof raw.company === 'string' ? raw.company : undefined;
      const contact = await this.upsertContact(String(raw.orgId), String(raw.projectId), {
        fullName,
        email,
        phone,
        company,
      });
      const source = typeof raw.source === 'string' ? raw.source : undefined;
      const nextSource =
        source && ['manual', 'website_form', 'website_lead', 'import', 'api'].includes(source)
          ? source
          : 'import';
      await this.leads.collection.updateOne(
        { _id: raw._id },
        {
          $set: {
            contactId: contact._id,
            contactSnapshot: this.snapshotFromContact(contact),
            title: typeof raw.title === 'string' ? raw.title : fullName,
            status: raw.status === 'open' ? 'new' : raw.status ?? 'new',
            source: nextSource,
            lastActivityAt: raw.updatedAt ?? raw.createdAt ?? new Date(),
          },
          $unset: { name: 1, email: 1, phone: 1, company: 1 },
        },
      );
    }

    const legacyActivities = await this.activities.collection
      .find({ $or: [{ summary: { $exists: false } }, { body: { $exists: true } }] })
      .toArray();
    for (const raw of legacyActivities) {
      const summary =
        typeof raw.summary === 'string'
          ? raw.summary
          : typeof raw.body === 'string'
            ? raw.body
            : 'Activity';
      let type = raw.type;
      if (type === 'system') type = 'created';
      if (type === 'event') type = 'note';
      await this.activities.collection.updateOne(
        { _id: raw._id },
        {
          $set: {
            summary,
            type,
            createdByUserId: raw.createdByUserId ?? raw.createdBy,
          },
          $unset: { body: 1, createdBy: 1 },
        },
      );
    }

    const formsWithoutLayout = await this.forms
      .find({ $or: [{ layout: { $exists: false } }, { layout: { $size: 0 } }] })
      .exec();
    for (const form of formsWithoutLayout) {
      form.layout = this.layoutFrom(undefined, form.fields ?? []);
      await form.save();
    }
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeOptional(value?: string) {
  return value ? value : undefined;
}
