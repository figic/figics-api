import { readFileSync } from 'node:fs';
import { Body, Controller, Get, Header, Headers, Param, Post, Res } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe.js';
import { CrmService } from './crm.service.js';
import {
  PublicFormResponseDto,
  PublicFormSubmitDto,
  PublicWebsiteEventDto,
} from './dto/crm.dto.js';

const embedScript = readFileSync(new URL('./public/embed.js', import.meta.url), 'utf8');

@ApiTags('public-crm')
@Controller('public/crm')
export class CrmPublicController {
  constructor(private readonly crm: CrmService) {}

  @Get('embed.js')
  @ApiProduces('application/javascript')
  @Header('Cache-Control', 'public, max-age=300')
  embedJs(@Res() res: Response) {
    res.type('application/javascript; charset=utf-8').send(embedScript);
  }

  @Get('projects/:projectId/forms/:formSlug')
  @ApiOkResponse({ type: PublicFormResponseDto })
  form(
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formSlug') formSlug: string,
  ) {
    return this.crm.getPublicForm(projectId, formSlug);
  }

  @Post('projects/:projectId/forms/:formSlug')
  @ApiCreatedResponse()
  submit(
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formSlug') formSlug: string,
    @Body() dto: PublicFormSubmitDto,
    @Headers('origin') origin?: string,
  ) {
    return this.crm.submitPublicForm(projectId, formSlug, dto, origin);
  }

  /** @deprecated Use POST on the form URL without /submit. */
  @Post('projects/:projectId/forms/:formSlug/submit')
  @ApiCreatedResponse()
  submitLegacy(
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formSlug') formSlug: string,
    @Body() dto: PublicFormSubmitDto,
    @Headers('origin') origin?: string,
  ) {
    return this.crm.submitPublicForm(projectId, formSlug, dto, origin);
  }

  @Post('projects/:projectId/events')
  @ApiCreatedResponse()
  events(
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: PublicWebsiteEventDto,
    @Headers('origin') origin?: string,
  ) {
    return this.crm.ingestWebsiteEvent(projectId, dto, origin);
  }
}
