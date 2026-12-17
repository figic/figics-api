import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/access.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OrgProjectGuard } from '../../common/guards/org-project.guard.js';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe.js';
import { RequestUser } from '../../common/types.js';
import { ApiKeysService } from './api-keys.service.js';
import { ApiKeyResponseDto, CreateApiKeyDto, IssuedApiKeyResponseDto } from './dto/api-key.dto.js';

@ApiTags('api-keys')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard)
@Controller('orgs/:orgId/api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Get()
  @RequirePermissions('apiKeys:read')
  list(@Param('orgId', ParseObjectIdPipe) orgId: string): Promise<ApiKeyResponseDto[]> {
    return this.apiKeys.list(orgId);
  }

  @Post()
  @RequirePermissions('apiKeys:write')
  create(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateApiKeyDto,
  ): Promise<IssuedApiKeyResponseDto> {
    return this.apiKeys.create(orgId, user.userId, dto);
  }

  @Delete(':keyId')
  @RequirePermissions('apiKeys:write')
  revoke(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('keyId', ParseObjectIdPipe) keyId: string,
  ) {
    return this.apiKeys.revoke(orgId, keyId);
  }
}
