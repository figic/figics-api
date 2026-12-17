import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class EnabledModulesProps {
  @Prop({ required: true, default: true })
  crm: boolean;

  @Prop({ required: true, default: true })
  cms: boolean;

  @Prop({ required: true, default: false })
  connect: boolean;

  @Prop({ required: true, default: false })
  workforce: boolean;
}

export const EnabledModulesSchema = SchemaFactory.createForClass(EnabledModulesProps);
