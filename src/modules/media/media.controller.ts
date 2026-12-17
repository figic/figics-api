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
import { RequirePermissions } from '../../common/decorators/access.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrgProjectGuard } from '../../common/guards/org-project.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { RequestUser } from '../../common/types';
import { PresignUploadDto } from './dto/media.dto';
import { MediaService } from './media.service';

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
