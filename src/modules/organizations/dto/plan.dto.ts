import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PERMISSIONS, Permission } from '../../../common/permissions.js';

export class EnabledModulesDto {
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

export class CreatePlanDto {
  @ApiProperty({ example: 'Starter' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ example: 'starter' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  slug?: string;

  @ApiProperty({ isArray: true, enum: PERMISSIONS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(PERMISSIONS, { each: true })
  allowlist: Permission[];

  @ApiPropertyOptional({ type: EnabledModulesDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EnabledModulesDto)
  enabledModules?: EnabledModulesDto;
}

export class UpdatePlanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ isArray: true, enum: PERMISSIONS })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(PERMISSIONS, { each: true })
  allowlist?: Permission[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @ApiPropertyOptional({ type: EnabledModulesDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EnabledModulesDto)
  enabledModules?: EnabledModulesDto;
}

export class AssignOrgPlanDto {
  @ApiProperty({ enum: ['predefined', 'other'] })
  @IsIn(['predefined', 'other'])
  type: 'predefined' | 'other';

  @ApiPropertyOptional()
  @ValidateIf((dto: AssignOrgPlanDto) => dto.type === 'predefined')
  @IsMongoId()
  planId?: string;

  @ApiPropertyOptional({ isArray: true, enum: PERMISSIONS })
  @ValidateIf((dto: AssignOrgPlanDto) => dto.type === 'other')
  @IsArray()
  @ArrayUnique()
  @IsIn(PERMISSIONS, { each: true })
  allowlist?: Permission[];

  @ApiPropertyOptional({ type: EnabledModulesDto })
  @ValidateIf((dto: AssignOrgPlanDto) => dto.type === 'other')
  @IsOptional()
  @ValidateNested()
  @Type(() => EnabledModulesDto)
  enabledModules?: EnabledModulesDto;
}

export class PlanResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty({ isArray: true, enum: PERMISSIONS }) allowlist: Permission[];
  @ApiProperty({ type: EnabledModulesDto }) enabledModules: EnabledModulesDto;
  @ApiProperty() archived: boolean;
}
