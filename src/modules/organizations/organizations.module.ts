import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module';
import { AuthModule } from '../auth/auth.module';
import { BillingController } from './billing.controller';
import { MembersController } from './members.controller';
import { OrganizationsController } from './organizations.controller';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';
import { OrganizationsService } from './organizations.service';
import { PlansService } from './plans.service';
import { ApiKey, ApiKeySchema } from './schemas/api-key.schema';
import { OrgInvoice, OrgInvoiceSchema } from './schemas/org-invoice.schema';
import { OrgMember, OrgMemberSchema } from './schemas/org-member.schema';
import { Organization, OrganizationSchema } from './schemas/organization.schema';
import { Plan, PlanSchema } from './schemas/plan.schema';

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
