import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, ValidateIf } from 'class-validator';
import { PLATFORM_ROLES } from '../../../common/enums.js';

export class UpdatePlatformRoleDto {
  @ApiProperty({ nullable: true, enum: PLATFORM_ROLES })
  @ValidateIf((_, value) => value !== null)
  @IsIn(PLATFORM_ROLES)
  platformRole: 'figicsAdmin' | 'figicsSupport' | null;
}
