import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PlatformRoles } from '../../common/decorators/access.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRoleGuard } from '../../common/guards/platform-role.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { RequestUser } from '../../common/types';
import { UpdateModulesDto } from '../organizations/dto/organization.dto';
import { AssignOrgPlanDto, CreatePlanDto, PlanResponseDto, UpdatePlanDto } from '../organizations/dto/plan.dto';
import { AdminService } from './admin.service';
import { UpdatePlatformRoleDto } from './dto/admin.dto';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformRoleGuard)
@PlatformRoles('figicsAdmin', 'figicsSupport')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  users(@Query() query: CursorPageQueryDto) {
    return this.admin.listUsers(query);
  }

  @Patch('users/:userId/platform-role')
  setPlatformRole(
    @CurrentUser() actor: RequestUser,
    @Param('userId', ParseObjectIdPipe) userId: string,
    @Body() dto: UpdatePlatformRoleDto,
  ) {
    return this.admin.setPlatformRole(actor, userId, dto);
  }

  @Get('organizations')
  organizations(@Query() query: CursorPageQueryDto) {
    return this.admin.listOrganizations(query);
  }

  @Get('organizations/:orgId')
  organization(@Param('orgId', ParseObjectIdPipe) orgId: string) {
    return this.admin.getOrganization(orgId);
  }

  @Get('plans')
  plans(): Promise<PlanResponseDto[]> {
    return this.admin.listPlans();
  }

  @Post('plans')
  createPlan(@Body() dto: CreatePlanDto): Promise<PlanResponseDto> {
    return this.admin.createPlan(dto);
  }

  @Get('plans/:planId')
  plan(@Param('planId', ParseObjectIdPipe) planId: string): Promise<PlanResponseDto> {
    return this.admin.getPlan(planId);
  }

  @Patch('plans/:planId')
  updatePlan(
    @Param('planId', ParseObjectIdPipe) planId: string,
    @Body() dto: UpdatePlanDto,
  ): Promise<PlanResponseDto> {
    return this.admin.updatePlan(planId, dto);
  }

  @Patch('organizations/:orgId/plan')
  assignPlan(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Body() dto: AssignOrgPlanDto,
  ) {
    return this.admin.assignPlan(orgId, dto);
  }

  @Patch('organizations/:orgId/modules')
  modules(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Body() dto: UpdateModulesDto,
  ) {
    return this.admin.updateModules(orgId, dto);
  }

  @Get('audit-logs')
  auditLogs(@Query() query: CursorPageQueryDto) {
    return this.admin.listAuditLogs(query);
  }
}
