import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { EnabledModules } from '../../../common/enums.js';
import { PERMISSIONS, Permission } from '../../../common/permissions.js';
import { EnabledModulesSchema } from './enabled-modules.schema.js';

@Schema({ _id: false })
export class OrganizationPlan {
  @Prop({ required: true, enum: ['predefined', 'other'] })
  type: 'predefined' | 'other';

  @Prop({ type: Types.ObjectId, ref: 'Plan' })
  planId?: Types.ObjectId;

  @Prop({ type: [String], enum: PERMISSIONS, default: undefined })
  allowlist?: Permission[];

  @Prop({ type: EnabledModulesSchema, default: undefined })
  enabledModules?: EnabledModules;
}

const OrganizationPlanSchema = SchemaFactory.createForClass(OrganizationPlan);

@Schema({ collection: 'organizations', timestamps: true })
export class Organization {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: OrganizationPlanSchema, required: true })
  plan: OrganizationPlan;

  @Prop({ required: true, default: 'trialing' })
  billingStatus: string;

  @Prop({ type: Types.ObjectId, required: true })
  createdBy: Types.ObjectId;

  createdAt?: Date;
  updatedAt?: Date;
}

export type OrganizationDocument = HydratedDocument<Organization>;
export const OrganizationSchema = SchemaFactory.createForClass(Organization);
OrganizationSchema.index({ 'plan.planId': 1 });
