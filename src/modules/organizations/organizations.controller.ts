import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/access.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrgProjectGuard } from '../../common/guards/org-project.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { AuthRequest, RequestUser } from '../../common/types';
import { OrgContext } from './org-context.decorator';
import {
  CreateOrganizationDto,
  OrganizationResponseDto,
  UpdateOrganizationDto,
} from './dto/organization.dto';
import { OrganizationsService } from './organizations.service';

@ApiTags('organizations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard)
@Controller('orgs')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateOrganizationDto,
  ): Promise<OrganizationResponseDto> {
    return this.organizations.create(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: RequestUser): Promise<OrganizationResponseDto[]> {
    return this.organizations.listMine(user.userId);
  }

  @Get(':orgId')
  @RequirePermissions('org:read')
  get(@Param('orgId', ParseObjectIdPipe) orgId: string): Promise<OrganizationResponseDto> {
    return this.organizations.getForMember(orgId);
  }

  @Patch(':orgId')
  @RequirePermissions('org:update')
  update(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @OrgContext() context: AuthRequest['orgContext'],
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.organizations.update(orgId, context!.member.role, dto);
  }

  @Delete(':orgId')
  @RequirePermissions('org:delete')
  remove(@Param('orgId', ParseObjectIdPipe) orgId: string) {
    return this.organizations.remove(orgId);
  }
}
