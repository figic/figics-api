import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CmsService } from './cms.service.js';
import { FormSubmissionDto, ListEntriesQueryDto } from './dto/cms.dto.js';

@ApiTags('public-cms')
@Controller('public/cms')
export class CmsPublicController {
  constructor(private readonly cms: CmsService) {}

  @Get(':orgSlug/:projectSlug/:modelSlug')
  list(
    @Param('orgSlug') orgSlug: string,
    @Param('projectSlug') projectSlug: string,
    @Param('modelSlug') modelSlug: string,
    @Query() query: ListEntriesQueryDto,
  ) {
    return this.cms.listPublished(orgSlug, projectSlug, modelSlug, query);
  }

  @Get(':orgSlug/:projectSlug/:modelSlug/:entrySlug')
  entry(
    @Param('orgSlug') orgSlug: string,
    @Param('projectSlug') projectSlug: string,
    @Param('modelSlug') modelSlug: string,
    @Param('entrySlug') entrySlug: string,
  ) {
    return this.cms.getPublished(orgSlug, projectSlug, modelSlug, entrySlug);
  }

  @Post(':orgSlug/:projectSlug/:modelSlug/submissions')
  submit(
    @Param('orgSlug') orgSlug: string,
    @Param('projectSlug') projectSlug: string,
    @Param('modelSlug') modelSlug: string,
    @Body() dto: FormSubmissionDto,
  ) {
    return this.cms.submit(orgSlug, projectSlug, modelSlug, dto);
  }
}
