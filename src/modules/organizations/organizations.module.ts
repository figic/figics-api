import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BillingController } from './billing.controller.js';
import { MembersController } from './members.controller.js';
import { OrganizationsController } from './organizations.controller.js';
import { ApiKeysController } from './api-keys.controller.js';
import { ApiKeysService } from './api-keys.service.js';
import { OrganizationsService } from './organizations.service.js';
import { PlansService } from './plans.service.js';
import { ApiKey, ApiKeySchema } from './schemas/api-key.schema.js';
import { OrgInvoice, OrgInvoiceSchema } from './schemas/org-invoice.schema.js';
import { OrgMember, OrgMemberSchema } from './schemas/org-member.schema.js';
import { Organization, OrganizationSchema } from './schemas/organization.schema.js';
import { Plan, PlanSchema } from './schemas/plan.schema.js';

@Module({
  imports: [
    forwardRef(() => SecurityModule),
    AuthModule,
    MongooseModule.forFeature([
      { name: Organization.name, schema: OrganizationSchema },
      { name: OrgMember.name, schema: OrgMemberSchema },
      { name: OrgInvoice.name, schema: OrgInvoiceSchema },
      { name: Plan.name, schema: PlanSchema },
      { name: ApiKey.name, schema: ApiKeySchema },
    ]),
  ],
  controllers: [OrganizationsController, MembersController, BillingController, ApiKeysController],
  providers: [OrganizationsService, PlansService, ApiKeysService],
  exports: [OrganizationsService, PlansService, ApiKeysService],
})
export class OrganizationsModule {}
