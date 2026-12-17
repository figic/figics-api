import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { OrgRole } from '../../../common/enums.js';

@Schema({ collection: 'org_members', timestamps: true })
export class OrgMember {
  @Prop({ type: Types.ObjectId, required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['superAdmin', 'admin', 'support', 'billing', 'member'],
  })
  role: OrgRole;

  createdAt?: Date;
  updatedAt?: Date;
}

export type OrgMemberDocument = HydratedDocument<OrgMember>;
export const OrgMemberSchema = SchemaFactory.createForClass(OrgMember);
OrgMemberSchema.index({ orgId: 1, userId: 1 }, { unique: true });
OrgMemberSchema.index({ userId: 1, createdAt: -1 });
