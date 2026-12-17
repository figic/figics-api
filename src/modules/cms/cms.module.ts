import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { ProjectsModule } from '../projects/projects.module';
import { CmsPublicController } from './cms-public.controller';
import { CmsController } from './cms.controller';
import { CmsService } from './cms.service';
import {
  CmsEntry,
  CmsEntrySchema,
  CmsModel,
  CmsModelSchema,
  CmsRevision,
  CmsRevisionSchema,
} from './schemas/cms.schemas';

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
