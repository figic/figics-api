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
import { RequirePermissions } from '../../common/decorators/access.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OrgProjectGuard } from '../../common/guards/org-project.guard.js';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe.js';
import { RequestUser } from '../../common/types.js';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard)
@Controller('orgs/:orgId/projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @RequirePermissions('projects:create')
  create(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projects.create(orgId, user.userId, dto);
  }

  @Get()
  @RequirePermissions('projects:read')
  list(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Query() query: CursorPageQueryDto,
  ) {
    return this.projects.list(orgId, query);
  }

  @Get(':projectId')
  @RequirePermissions('projects:read')
  get(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.projects.get(orgId, projectId);
  }

  @Patch(':projectId')
  @RequirePermissions('projects:update')
  update(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(orgId, projectId, dto);
  }

  @Delete(':projectId')
  @RequirePermissions('projects:delete')
  remove(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.projects.remove(orgId, projectId);
  }
}
