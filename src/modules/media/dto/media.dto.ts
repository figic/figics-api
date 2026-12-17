import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, Max, MaxLength, Min } from 'class-validator';
import { MEDIA_MODULES, MediaModule } from '../../../common/enums.js';

export class PresignUploadDto {
  @ApiProperty({ example: 'hero.png' })
  @IsString()
  @MaxLength(120)
  filename: string;

  @ApiProperty({ example: 'image/png' })
  @IsString()
  @MaxLength(120)
  contentType: string;

  @ApiProperty({ enum: MEDIA_MODULES })
  @IsIn(MEDIA_MODULES)
  module: MediaModule;

  @ApiProperty({ description: 'File size in bytes' })
  @IsInt()
  @Min(1)
  @Max(25 * 1024 * 1024)
  size: number;
}
