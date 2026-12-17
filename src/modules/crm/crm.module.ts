import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { CrmPublicController } from './crm-public.controller.js';
import { CrmController } from './crm.controller.js';
import { CrmService } from './crm.service.js';
import {
  CrmActivity,
  CrmActivitySchema,
  CrmContact,
  CrmContactSchema,
  CrmForm,
  CrmFormSchema,
  CrmFormSubmission,
  CrmFormSubmissionSchema,
  CrmLead,
  CrmLeadSchema,
  CrmPipeline,
  CrmPipelineSchema,
} from './schemas/crm.schemas.js';

@Module({
  imports: [
    forwardRef(() => SecurityModule),
    OrganizationsModule,
    ProjectsModule,
    MongooseModule.forFeature([
      { name: CrmPipeline.name, schema: CrmPipelineSchema },
      { name: CrmContact.name, schema: CrmContactSchema },
      { name: CrmLead.name, schema: CrmLeadSchema },
      { name: CrmActivity.name, schema: CrmActivitySchema },
      { name: CrmForm.name, schema: CrmFormSchema },
      { name: CrmFormSubmission.name, schema: CrmFormSubmissionSchema },
    ]),
  ],
  controllers: [CrmController, CrmPublicController],
  providers: [CrmService],
  exports: [CrmService],
})
export class CrmModule {}
