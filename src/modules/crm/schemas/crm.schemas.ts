import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import {
  ActivityType,
  CrmDuplicateStrategy,
  CrmFormFieldType,
  CrmFormMapsTo,
  CrmFormStatus,
  CrmFormStyleType,
  LeadSource,
  LeadStatus,
} from '../../../common/enums.js';
import { enforceTenantScope } from '../../../common/plugins/tenant.plugin.js';

@Schema({ _id: false })
export class PipelineStage {
  @Prop({ required: true })
  id: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true })
  order: number;

  @Prop({ trim: true })
  color?: string;

  @Prop({ default: false })
  isWon?: boolean;

  @Prop({ default: false })
  isLost?: boolean;
}

const PipelineStageSchema = SchemaFactory.createForClass(PipelineStage);

@Schema({ collection: 'crm_pipelines', timestamps: true })
export class CrmPipeline {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, default: false })
  isDefault: boolean;

  @Prop({ type: [PipelineStageSchema], required: true })
  stages: PipelineStage[];

  createdAt?: Date;
  updatedAt?: Date;
}

export type CrmPipelineDocument = HydratedDocument<CrmPipeline>;
export const CrmPipelineSchema = SchemaFactory.createForClass(CrmPipeline);
enforceTenantScope(CrmPipelineSchema);

@Schema({ collection: 'crm_contacts', timestamps: true })
export class CrmContact {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  company?: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  customFields: Record<string, unknown>;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CrmContactDocument = HydratedDocument<CrmContact>;
export const CrmContactSchema = SchemaFactory.createForClass(CrmContact);
enforceTenantScope(CrmContactSchema, [
  { orgId: 1, projectId: 1, email: 1 },
  { orgId: 1, projectId: 1, phone: 1 },
]);

@Schema({ _id: false })
export class ContactSnapshot {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  company?: string;
}

const ContactSnapshotSchema = SchemaFactory.createForClass(ContactSnapshot);

@Schema({ _id: false })
export class LeadSourceMeta {
  @Prop({ trim: true })
  formSlug?: string;

  @Prop({ trim: true })
  pageUrl?: string;

  @Prop({ trim: true })
  eventName?: string;

  @Prop({ type: SchemaTypes.Mixed })
  utm?: Record<string, unknown>;
}

const LeadSourceMetaSchema = SchemaFactory.createForClass(LeadSourceMeta);

@Schema({ collection: 'crm_leads', timestamps: true })
export class CrmLead {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'CrmContact' })
  contactId: Types.ObjectId;

  @Prop({ type: ContactSnapshotSchema, required: true })
  contactSnapshot: ContactSnapshot;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ type: Types.ObjectId, required: true })
  pipelineId: Types.ObjectId;

  @Prop({ required: true })
  stageId: string;

  @Prop({
    required: true,
    enum: ['new', 'contacted', 'qualified', 'won', 'lost', 'archived'],
    default: 'new',
  })
  status: LeadStatus;

  @Prop({
    required: true,
    enum: ['manual', 'website_form', 'website_lead', 'import', 'api'],
    default: 'manual',
  })
  source: LeadSource;

  @Prop({ type: LeadSourceMetaSchema })
  sourceMeta?: LeadSourceMeta;

  @Prop({ type: Types.ObjectId })
  assignedToUserId?: Types.ObjectId;

  @Prop()
  estimatedValue?: number;

  @Prop({ type: Date })
  lastActivityAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CrmLeadDocument = HydratedDocument<CrmLead>;
export const CrmLeadSchema = SchemaFactory.createForClass(CrmLead);
enforceTenantScope(CrmLeadSchema, [
  { orgId: 1, projectId: 1, stageId: 1, lastActivityAt: -1 },
  { orgId: 1, projectId: 1, status: 1, createdAt: -1 },
  { orgId: 1, projectId: 1, pipelineId: 1, stageId: 1 },
  { orgId: 1, projectId: 1, contactId: 1 },
]);

@Schema({ collection: 'crm_activities', timestamps: true })
export class CrmActivity {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  leadId: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  contactId?: Types.ObjectId;

  @Prop({
    required: true,
    enum: [
      'note',
      'form_submitted',
      'website_event',
      'stage_changed',
      'status_changed',
      'created',
    ],
  })
  type: ActivityType;

  @Prop({ required: true, trim: true })
  summary: string;

  @Prop({ type: SchemaTypes.Mixed })
  details?: Record<string, unknown>;

  @Prop({ type: Types.ObjectId })
  createdByUserId?: Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CrmActivityDocument = HydratedDocument<CrmActivity>;
export const CrmActivitySchema = SchemaFactory.createForClass(CrmActivity);
enforceTenantScope(CrmActivitySchema, [
  { orgId: 1, projectId: 1, leadId: 1, createdAt: -1 },
  { orgId: 1, projectId: 1, contactId: 1, createdAt: -1 },
]);

@Schema({ _id: false })
export class CrmFormStyle {
  @Prop({ required: true, enum: ['inherit', 'styled'], default: 'inherit' })
  type: CrmFormStyleType;

  @Prop({ type: SchemaTypes.Mixed, default: undefined })
  theme?: Record<string, unknown>;
}

const CrmFormStyleSchema = SchemaFactory.createForClass(CrmFormStyle);

@Schema({ _id: false })
export class CrmFormField {
  @Prop({ required: true, trim: true })
  key: string;

  @Prop({ required: true, trim: true })
  label: string;

  @Prop({
    required: true,
    enum: ['text', 'email', 'phone', 'textarea', 'select', 'checkbox', 'number'],
  })
  type: CrmFormFieldType;

  @Prop({ required: true, default: false })
  required: boolean;

  @Prop({ trim: true })
  placeholder?: string;

  @Prop({ type: [String] })
  options?: string[];

  @Prop({
    enum: ['fullName', 'email', 'phone', 'company', 'title', 'customField'],
  })
  mapsTo?: CrmFormMapsTo;

  @Prop({ required: true })
  order: number;
}

const CrmFormFieldSchema = SchemaFactory.createForClass(CrmFormField);

@Schema({ _id: false })
export class CrmFormLeadSettings {
  @Prop({ required: true, default: true })
  createLead: boolean;

  @Prop({ type: Types.ObjectId })
  pipelineId?: Types.ObjectId;

  @Prop()
  stageId?: string;

  @Prop({
    required: true,
    enum: ['attach_to_open_lead', 'always_create_lead', 'update_contact_only'],
    default: 'attach_to_open_lead',
  })
  duplicateStrategy: CrmDuplicateStrategy;
}

const CrmFormLeadSettingsSchema = SchemaFactory.createForClass(CrmFormLeadSettings);

@Schema({ collection: 'crm_forms', timestamps: true })
export class CrmForm {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({
    required: true,
    enum: ['draft', 'published', 'archived'],
    default: 'draft',
  })
  status: CrmFormStatus;

  @Prop({ required: true, default: 1 })
  version: number;

  @Prop({ type: [String], default: [] })
  allowedOrigins: string[];

  @Prop({ trim: true })
  submitRedirectUrl?: string;

  @Prop({ trim: true })
  successMessage?: string;

  @Prop({ type: CrmFormStyleSchema, required: true })
  style: CrmFormStyle;

  @Prop({ type: [CrmFormFieldSchema], required: true, default: [] })
  fields: CrmFormField[];

  /** Nested canvas: sections → columns → fields/sections. Stored as Mixed for recursion. */
  @Prop({ type: [SchemaTypes.Mixed], default: [] })
  layout: Record<string, unknown>[];

  @Prop({ type: CrmFormLeadSettingsSchema, required: true })
  leadSettings: CrmFormLeadSettings;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CrmFormDocument = HydratedDocument<CrmForm>;
export const CrmFormSchema = SchemaFactory.createForClass(CrmForm);
CrmFormSchema.index({ orgId: 1, projectId: 1, slug: 1 }, { unique: true });
enforceTenantScope(CrmFormSchema, [{ orgId: 1, projectId: 1, status: 1 }]);

@Schema({ _id: false })
export class FormSubmissionSourceMeta {
  @Prop({ trim: true })
  pageUrl?: string;

  @Prop({ trim: true })
  referrer?: string;

  @Prop({ type: SchemaTypes.Mixed })
  utm?: Record<string, unknown>;
}

const FormSubmissionSourceMetaSchema = SchemaFactory.createForClass(FormSubmissionSourceMeta);

@Schema({ collection: 'crm_form_submissions', timestamps: true })
export class CrmFormSubmission {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  formId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  formSlug: string;

  @Prop({ required: true })
  formVersion: number;

  @Prop({ type: SchemaTypes.Mixed, required: true })
  payload: Record<string, unknown>;

  @Prop({ type: FormSubmissionSourceMetaSchema })
  sourceMeta?: FormSubmissionSourceMeta;

  @Prop({ type: Types.ObjectId })
  contactId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  leadId?: Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CrmFormSubmissionDocument = HydratedDocument<CrmFormSubmission>;
export const CrmFormSubmissionSchema = SchemaFactory.createForClass(CrmFormSubmission);
enforceTenantScope(CrmFormSubmissionSchema, [
  { orgId: 1, projectId: 1, formSlug: 1, createdAt: -1 },
  { orgId: 1, projectId: 1, contactId: 1, createdAt: -1 },
  { orgId: 1, projectId: 1, leadId: 1, createdAt: -1 },
]);
