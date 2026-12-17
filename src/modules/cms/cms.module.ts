import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { CmsPublicController } from './cms-public.controller.js';
import { CmsController } from './cms.controller.js';
import { CmsService } from './cms.service.js';
import {
  CmsEntry,
  CmsEntrySchema,
  CmsModel,
  CmsModelSchema,
  CmsRevision,
  CmsRevisionSchema,
} from './schemas/cms.schemas.js';

@Module({
  imports: [
    forwardRef(() => SecurityModule),
    OrganizationsModule,
    ProjectsModule,
    MongooseModule.forFeature([
      { name: CmsModel.name, schema: CmsModelSchema },
      { name: CmsEntry.name, schema: CmsEntrySchema },
      { name: CmsRevision.name, schema: CmsRevisionSchema },
    ]),
  ],
  controllers: [CmsController, CmsPublicController],
  providers: [CmsService],
})
export class CmsModule {}
