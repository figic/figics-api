import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto.js';
import { DomainEvents, OrganizationDeletedPayload, ProjectScopePayload } from '../../common/events.js';
import { cursorPaginate } from '../../common/pagination.js';
import { presentOne } from '../../common/present.js';
import { OrganizationsService } from '../organizations/organizations.service.js';
import { PresignUploadDto } from './dto/media.dto.js';
import { R2Service } from './r2.service.js';
import { MediaAsset, MediaAssetDocument } from './schemas/media-asset.schema.js';

const CONTENT_TYPE = /^[\w.+-]+\/[\w.+-]+$/;

@Injectable()
export class MediaService {
  constructor(
    @InjectModel(MediaAsset.name) private readonly assets: Model<MediaAssetDocument>,
    private readonly r2: R2Service,
    private readonly organizations: OrganizationsService,
  ) {}

  async presign(orgId: string, projectId: string, userId: string, dto: PresignUploadDto) {
    await this.assertMediaEnabled(orgId);
    if (!CONTENT_TYPE.test(dto.contentType)) {
      throw new BadRequestException('Invalid content type');
    }
    const key = this.r2.objectKey(orgId, projectId, dto.module, dto.filename);
    const asset = await this.assets.create({
      orgId,
      projectId,
      module: dto.module,
      key,
      filename: dto.filename,
      contentType: dto.contentType,
      size: dto.size,
      status: 'pending',
      createdBy: userId,
    });
    const signed = await this.r2.presignPut(key, dto.contentType);
    return {
      assetId: asset.id,
      key,
      uploadUrl: signed.uploadUrl,
      expiresIn: signed.expiresIn,
      headers: { 'Content-Type': dto.contentType },
    };
  }

  async confirm(orgId: string, projectId: string, assetId: string) {
    const asset = await this.assets.findOne({ _id: assetId, orgId, projectId }).exec();
    if (!asset) {
      throw new NotFoundException('Media asset not found');
    }
    asset.status = 'ready';
    await asset.save();
    return presentOne(asset.toObject());
  }

  list(orgId: string, projectId: string, query: CursorPageQueryDto) {
    return cursorPaginate(this.assets, { orgId, projectId, status: 'ready' }, query);
  }

  async downloadUrl(orgId: string, projectId: string, assetId: string) {
    const asset = await this.assets.findOne({ _id: assetId, orgId, projectId, status: 'ready' }).lean().exec();
    if (!asset) {
      throw new NotFoundException('Media asset not found');
    }
    const signed = await this.r2.presignGet(asset.key);
    return { assetId: String(asset._id), ...signed };
  }

  async remove(orgId: string, projectId: string, assetId: string) {
    const asset = await this.assets.findOne({ _id: assetId, orgId, projectId }).exec();
    if (!asset) {
      throw new NotFoundException('Media asset not found');
    }
    try {
      await this.r2.deleteObject(asset.key);
    } catch {
      // Keep local cleanup working when R2 is unconfigured or the object is already gone.
    }
    await asset.deleteOne();
    return { deleted: true };
  }

  @OnEvent(DomainEvents.projectDeleted)
  async onProjectDeleted(payload: ProjectScopePayload) {
    await this.assets.deleteMany({ orgId: payload.orgId, projectId: payload.projectId }).exec();
  }

  @OnEvent(DomainEvents.organizationDeleted)
  async onOrganizationDeleted(payload: OrganizationDeletedPayload) {
    await this.assets.deleteMany({ orgId: payload.orgId }).exec();
  }

  private async assertMediaEnabled(orgId: string) {
    const organization = await this.organizations.findById(orgId);
    if (!organization?.enabledModules.crm && !organization?.enabledModules.cms) {
      throw new ForbiddenException('Media is available when CRM or CMS is enabled');
    }
  }
}
