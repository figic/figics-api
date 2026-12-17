import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { MediaModule, MediaStatus } from '../../../common/enums.js';
import { enforceTenantScope } from '../../../common/plugins/tenant.plugin.js';

@Schema({ collection: 'media_assets', timestamps: true })
export class MediaAsset {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, enum: ['crm', 'cms', 'media'] })
  module: MediaModule;

  @Prop({ required: true })
  key: string;

  @Prop({ required: true })
  filename: string;

  @Prop({ required: true })
  contentType: string;

  @Prop({ required: true })
  size: number;

  @Prop({ required: true, enum: ['pending', 'ready'], default: 'pending' })
  status: MediaStatus;

  @Prop({ type: Types.ObjectId, required: true })
  createdBy: Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}

export type MediaAssetDocument = HydratedDocument<MediaAsset>;
export const MediaAssetSchema = SchemaFactory.createForClass(MediaAsset);
enforceTenantScope(MediaAssetSchema, [
  { orgId: 1, projectId: 1, status: 1, createdAt: -1 },
]);
MediaAssetSchema.index({ orgId: 1, projectId: 1, key: 1 }, { unique: true });
