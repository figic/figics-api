import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/access.decorator';
import { CursorPageQueryDto } from '../../common/dto/cursor-page.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrgProjectGuard } from '../../common/guards/org-project.guard';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { OrganizationsService } from './organizations.service';

@ApiTags('billing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard)
@Controller('orgs/:orgId/billing')
export class BillingController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get()
  @RequirePermissions('billing:read')
  summary(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Query() query: CursorPageQueryDto,
  ) {
    return this.organizations.billing(orgId, query);
  }

  @Get('invoices')
  @RequirePermissions('billing:read')
  invoices(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Query() query: CursorPageQueryDto,
  ) {
    return this.organizations.billing(orgId, query);
  }
}
