import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { R2Service } from './r2.service';
import { MediaAsset, MediaAssetSchema } from './schemas/media-asset.schema';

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
