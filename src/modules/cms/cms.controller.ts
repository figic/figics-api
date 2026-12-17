import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequireModule, RequirePermissions } from '../../common/decorators/access.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { ModuleEnabledGuard } from '../../common/guards/module-enabled.guard.js';
import { OrgProjectGuard } from '../../common/guards/org-project.guard.js';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe.js';
import { RequestUser } from '../../common/types.js';
import { CmsService } from './cms.service.js';
import {
  CreateEntryDto,
  CreateModelDto,
  ListEntriesQueryDto,
  UpdateEntryDto,
  UpdateModelDto,
} from './dto/cms.dto.js';

@ApiTags('cms')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard, ModuleEnabledGuard)
@RequireModule('cms')
@Controller('orgs/:orgId/projects/:projectId/cms')
export class CmsController {
  constructor(private readonly cms: CmsService) {}

  @Get('models')
  @RequirePermissions('cms:read')
  models(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.cms.listModels(orgId, projectId);
  }

  @Post('models')
  @RequirePermissions('cms:models:write')
  createModel(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: CreateModelDto,
  ) {
    return this.cms.createModel(orgId, projectId, dto);
  }

  @Get('models/:modelId')
  @RequirePermissions('cms:read')
  model(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
  ) {
    return this.cms.getModel(orgId, projectId, modelId);
  }

  @Patch('models/:modelId')
  @RequirePermissions('cms:models:write')
  updateModel(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Body() dto: UpdateModelDto,
  ) {
    return this.cms.updateModel(orgId, projectId, modelId, dto);
  }

  @Delete('models/:modelId')
  @RequirePermissions('cms:models:delete')
  deleteModel(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
  ) {
    return this.cms.deleteModel(orgId, projectId, modelId);
  }

  @Get('models/:modelId/entries')
  @RequirePermissions('cms:read')
  entries(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Query() query: ListEntriesQueryDto,
  ) {
    return this.cms.listEntries(orgId, projectId, modelId, query);
  }

  @Post('models/:modelId/entries')
  @RequirePermissions('cms:write')
  createEntry(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Body() dto: CreateEntryDto,
  ) {
    return this.cms.createEntry(orgId, projectId, modelId, dto);
  }

  @Get('models/:modelId/entries/:entryId')
  @RequirePermissions('cms:read')
  entry(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Param('entryId', ParseObjectIdPipe) entryId: string,
  ) {
    return this.cms.getEntry(orgId, projectId, modelId, entryId);
  }

  @Patch('models/:modelId/entries/:entryId')
  @RequirePermissions('cms:write')
  updateEntry(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Param('entryId', ParseObjectIdPipe) entryId: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateEntryDto,
  ) {
    return this.cms.updateEntry(orgId, projectId, modelId, entryId, user.userId, dto);
  }

  @Post('models/:modelId/entries/:entryId/publish')
  @RequirePermissions('cms:write')
  publish(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Param('entryId', ParseObjectIdPipe) entryId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.cms.publish(orgId, projectId, modelId, entryId, user.userId);
  }

  @Delete('models/:modelId/entries/:entryId')
  @RequirePermissions('cms:delete')
  deleteEntry(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('modelId', ParseObjectIdPipe) modelId: string,
    @Param('entryId', ParseObjectIdPipe) entryId: string,
  ) {
    return this.cms.deleteEntry(orgId, projectId, modelId, entryId);
  }

  @Get('models/:modelId/entries/:entryId/revisions')
  @RequirePermissions('cms:read')
  revisions(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('entryId', ParseObjectIdPipe) entryId: string,
    @Query() query: ListEntriesQueryDto,
  ) {
    return this.cms.listRevisions(orgId, projectId, entryId, query);
  }
}
