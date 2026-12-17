import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/access.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OrgProjectGuard } from '../../common/guards/org-project.guard.js';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe.js';
import { RequestUser } from '../../common/types.js';
import { PresignUploadDto } from './dto/media.dto.js';
import { MediaService } from './media.service.js';

@ApiTags('media')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard)
@Controller('orgs/:orgId/projects/:projectId/media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('presign')
  @RequirePermissions('media:write')
  presign(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: PresignUploadDto,
  ) {
    return this.media.presign(orgId, projectId, user.userId, dto);
  }

  @Post(':assetId/confirm')
  @RequirePermissions('media:write')
  confirm(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('assetId', ParseObjectIdPipe) assetId: string,
  ) {
    return this.media.confirm(orgId, projectId, assetId);
  }

  @Get()
  @RequirePermissions('media:read')
  list(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Query() query: CursorPageQueryDto,
  ) {
    return this.media.list(orgId, projectId, query);
  }

  @Get(':assetId/url')
  @RequirePermissions('media:read')
  url(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('assetId', ParseObjectIdPipe) assetId: string,
  ) {
    return this.media.downloadUrl(orgId, projectId, assetId);
  }

  @Delete(':assetId')
  @RequirePermissions('media:delete')
  remove(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('assetId', ParseObjectIdPipe) assetId: string,
  ) {
    return this.media.remove(orgId, projectId, assetId);
  }
}
