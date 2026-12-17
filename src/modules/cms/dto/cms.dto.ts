import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Allow } from 'class-validator';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CMS_FIELD_TYPES, CmsFieldType, ENTRY_STATUSES, EntryStatus } from '../../../common/enums.js';
import { CursorPageQueryDto } from '../../../common/dto/cursor-page.dto.js';

export class CmsFieldDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  key: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  label: string;

  @ApiProperty({ enum: CMS_FIELD_TYPES })
  @IsIn(CMS_FIELD_TYPES)
  type: CmsFieldType;

  @ApiProperty()
  @IsBoolean()
  required: boolean;
}

export class CreateModelDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  slug?: string;

  @ApiProperty({ type: [CmsFieldDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CmsFieldDto)
  fields: CmsFieldDto[];
}

export class UpdateModelDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ type: [CmsFieldDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CmsFieldDto)
  fields?: CmsFieldDto[];
}

export class CreateEntryDto {
  @ApiProperty()
  @IsString()
  @MaxLength(60)
  slug: string;

  @ApiProperty({ type: Object })
  @Allow()
  data: Record<string, unknown>;
}

export class UpdateEntryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  slug?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @Allow()
  data?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: ENTRY_STATUSES })
  @IsOptional()
  @IsIn(ENTRY_STATUSES)
  status?: EntryStatus;
}

export class ListEntriesQueryDto extends CursorPageQueryDto {
  @ApiPropertyOptional({ enum: ENTRY_STATUSES })
  @IsOptional()
  @IsIn(ENTRY_STATUSES)
  status?: EntryStatus;
}

export class FormSubmissionDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  message?: string;
}
