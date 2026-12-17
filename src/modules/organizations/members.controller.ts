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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrgProjectGuard } from '../../common/guards/org-project.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { AuthRequest } from '../../common/types';
import { InviteMemberDto, UpdateMemberDto } from './dto/organization.dto';
import { OrgContext } from './org-context.decorator';
import { OrganizationsService } from './organizations.service';

@ApiTags('members')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard)
@Controller('orgs/:orgId/members')
export class MembersController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get()
  @RequirePermissions('members:read')
  list(@Param('orgId', ParseObjectIdPipe) orgId: string) {
    return this.organizations.listMembers(orgId);
  }

  @Post()
  @RequirePermissions('members:invite')
  invite(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @OrgContext() context: NonNullable<AuthRequest['orgContext']>,
    @Body() dto: InviteMemberDto,
  ) {
    return this.organizations.invite(orgId, context.member.role, dto);
  }

  @Patch(':memberId')
  @RequirePermissions('members:update')
  update(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('memberId', ParseObjectIdPipe) memberId: string,
    @OrgContext() context: NonNullable<AuthRequest['orgContext']>,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.organizations.updateMember(orgId, memberId, context.member.role, dto);
  }

  @Delete(':memberId')
  @RequirePermissions('members:remove')
  remove(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('memberId', ParseObjectIdPipe) memberId: string,
    @OrgContext() context: NonNullable<AuthRequest['orgContext']>,
  ) {
    return this.organizations.removeMember(orgId, memberId, context.member.role);
  }
}
