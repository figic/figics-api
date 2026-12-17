import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { R2Service } from './r2.service.js';
import { MediaAsset, MediaAssetSchema } from './schemas/media-asset.schema.js';

@Module({
  imports: [
    forwardRef(() => SecurityModule),
    OrganizationsModule,
    MongooseModule.forFeature([{ name: MediaAsset.name, schema: MediaAssetSchema }]),
  ],
  controllers: [MediaController],
  providers: [MediaService, R2Service],
})
export class MediaModule {}
