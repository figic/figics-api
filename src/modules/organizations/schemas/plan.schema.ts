import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { EnabledModules } from '../../../common/enums.js';
import { PERMISSIONS, Permission } from '../../../common/permissions.js';
import { EnabledModulesSchema } from './enabled-modules.schema.js';

@Schema({ collection: 'plans', timestamps: true })
export class Plan {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: [String], required: true, enum: PERMISSIONS })
  allowlist: Permission[];

  @Prop({ type: EnabledModulesSchema, required: true })
  enabledModules: EnabledModules;

  @Prop({ required: true, default: false })
  archived: boolean;

  createdAt?: Date;
  updatedAt?: Date;
}

export type PlanDocument = HydratedDocument<Plan>;
export const PlanSchema = SchemaFactory.createForClass(Plan);
