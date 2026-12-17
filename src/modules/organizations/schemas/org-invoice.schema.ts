import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ collection: 'org_invoices', timestamps: true })
export class OrgInvoice {
  @Prop({ type: Types.ObjectId, required: true })
  orgId: Types.ObjectId;

  @Prop({ required: true })
  number: string;

  @Prop({ required: true })
  amountCents: number;

  @Prop({ required: true, default: 'USD' })
  currency: string;

  @Prop({ required: true, enum: ['draft', 'open', 'paid', 'void'] })
  status: 'draft' | 'open' | 'paid' | 'void';

  @Prop()
  issuedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export type OrgInvoiceDocument = HydratedDocument<OrgInvoice>;
export const OrgInvoiceSchema = SchemaFactory.createForClass(OrgInvoice);
OrgInvoiceSchema.index({ orgId: 1, createdAt: -1 });
