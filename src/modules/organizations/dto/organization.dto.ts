import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ORG_ROLES, OrgRole } from '../../../common/enums.js';
import { PERMISSIONS } from '../../../common/permissions.js';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Northwind Studio' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ example: 'northwind-studio' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  slug?: string;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  slug?: string;
}

export class InviteMemberDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty({ enum: ORG_ROLES })
  @IsIn(ORG_ROLES)
  role: OrgRole;
}

export class UpdateMemberDto {
  @ApiProperty({ enum: ORG_ROLES })
  @IsIn(ORG_ROLES)
  role: OrgRole;
}

export class UpdateModulesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  crm?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  cms?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  connect?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  workforce?: boolean;
}

export class EnabledModulesResponseDto {
  @ApiProperty() crm: boolean;
  @ApiProperty() cms: boolean;
  @ApiProperty() connect: boolean;
  @ApiProperty() workforce: boolean;
}

export class OrgPlanResponseDto {
  @ApiProperty({ enum: ['predefined', 'other'] })
  type: 'predefined' | 'other';

  @ApiPropertyOptional()
  planId?: string;

  @ApiPropertyOptional()
  name?: string;

  @ApiProperty({ isArray: true, enum: PERMISSIONS })
  allowlist: string[];
}

export class OrganizationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty({ type: EnabledModulesResponseDto })
  enabledModules: EnabledModulesResponseDto;
  @ApiProperty({ type: OrgPlanResponseDto })
  plan: OrgPlanResponseDto;
  @ApiProperty() billingStatus: string;
  @ApiPropertyOptional({ enum: ORG_ROLES })
  role?: OrgRole;
}
