import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { immutablePlugin } from '../../../common/plugins/tenant.plugin.js';

@Schema({ collection: 'platform_audit_logs', timestamps: { createdAt: true, updatedAt: false } })
export class PlatformAuditLog {
  @Prop({ type: Types.ObjectId, required: true })
  actorUserId: Types.ObjectId;

  @Prop({ required: true, enum: ['figicsAdmin', 'figicsSupport'] })
  platformRole: 'figicsAdmin' | 'figicsSupport';

  @Prop({ required: true })
  action: string;

  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  path: string;

  @Prop({ type: String, default: null })
  targetOrgId: string | null;

  @Prop({ type: String, default: null })
  targetProjectId: string | null;

  @Prop({ required: true, enum: ['allowed', 'denied'] })
  outcome: 'allowed' | 'denied';

  createdAt?: Date;
}

export type PlatformAuditLogDocument = HydratedDocument<PlatformAuditLog>;
export const PlatformAuditLogSchema = SchemaFactory.createForClass(PlatformAuditLog);
PlatformAuditLogSchema.index({ createdAt: -1 });
PlatformAuditLogSchema.index({ targetOrgId: 1, createdAt: -1 });
immutablePlugin(PlatformAuditLogSchema);
