import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { ProjectsModule } from '../projects/projects.module';
import { CrmPublicController } from './crm-public.controller';
import { CrmController } from './crm.controller';
import { CrmService } from './crm.service';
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
} from './schemas/crm.schemas';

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
