import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CmsFieldType, EntryStatus } from '../../../common/enums.js';
import { enforceTenantScope } from '../../../common/plugins/tenant.plugin.js';

@Schema({ _id: false })
export class CmsField {
  @Prop({ required: true, trim: true })
  key: string;

  @Prop({ required: true, trim: true })
  label: string;

  @Prop({
    required: true,
    enum: ['string', 'text', 'number', 'boolean', 'date', 'richText'],
  })
  type: CmsFieldType;

  @Prop({ required: true, default: false })
  required: boolean;
}

const CmsFieldSchema = SchemaFactory.createForClass(CmsField);

@Schema({ collection: 'cms_models', timestamps: true })
export class CmsModel {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: [CmsFieldSchema], required: true, default: [] })
  fields: CmsField[];

  createdAt?: Date;
  updatedAt?: Date;
}

export type CmsModelDocument = HydratedDocument<CmsModel>;
export const CmsModelSchema = SchemaFactory.createForClass(CmsModel);
enforceTenantScope(CmsModelSchema, [{ orgId: 1, projectId: 1, slug: 1 }]);
CmsModelSchema.index({ orgId: 1, projectId: 1, slug: 1 }, { unique: true });

@Schema({ collection: 'cms_entries', timestamps: true })
export class CmsEntry {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  modelId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ required: true, enum: ['draft', 'published'], default: 'draft' })
  status: EntryStatus;

  @Prop({ type: Object, required: true, default: {} })
  data: Record<string, unknown>;

  @Prop()
  publishedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CmsEntryDocument = HydratedDocument<CmsEntry>;
export const CmsEntrySchema = SchemaFactory.createForClass(CmsEntry);
enforceTenantScope(CmsEntrySchema, [
  { orgId: 1, projectId: 1, modelId: 1, status: 1, createdAt: -1 },
]);
CmsEntrySchema.index(
  { orgId: 1, projectId: 1, modelId: 1, slug: 1 },
  { unique: true },
);

@Schema({ collection: 'cms_revisions', timestamps: true })
export class CmsRevision {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  entryId: Types.ObjectId;

  @Prop({ type: Object, required: true })
  data: Record<string, unknown>;

  @Prop({ required: true, enum: ['draft', 'published'] })
  status: EntryStatus;

  @Prop({ type: Types.ObjectId })
  createdBy?: Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CmsRevisionDocument = HydratedDocument<CmsRevision>;
export const CmsRevisionSchema = SchemaFactory.createForClass(CmsRevision);
enforceTenantScope(CmsRevisionSchema, [
  { orgId: 1, projectId: 1, entryId: 1, createdAt: -1 },
]);
