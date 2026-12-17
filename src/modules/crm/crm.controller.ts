import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RequireModule, RequirePermissions } from '../../common/decorators/access.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { ModuleEnabledGuard } from '../../common/guards/module-enabled.guard.js';
import { OrgProjectGuard } from '../../common/guards/org-project.guard.js';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe.js';
import { RequestUser } from '../../common/types.js';
import { CrmService } from './crm.service.js';
import {
  ActivityPageDto,
  ActivityResponseDto,
  BoardResponseDto,
  ContactDetailResponseDto,
  ContactPageDto,
  ContactResponseDto,
  CreateActivityDto,
  CreateContactDto,
  CreateFormDto,
  CreateLeadDto,
  CreatePipelineDto,
  CrmStatsDto,
  FormIntegrationDto,
  FormPageDto,
  FormResponseDto,
  FormsStatsDto,
  FormSubmissionPageDto,
  LeadPageDto,
  LeadResponseDto,
  ListActivitiesQueryDto,
  ListContactsQueryDto,
  ListFormsQueryDto,
  ListLeadsQueryDto,
  ListSubmissionsQueryDto,
  PipelineResponseDto,
  UpdateContactDto,
  UpdateFormDto,
  UpdateLeadDto,
  UpdatePipelineDto,
} from './dto/crm.dto.js';

@ApiTags('crm')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgProjectGuard, ModuleEnabledGuard)
@RequireModule('crm')
@Controller('orgs/:orgId/projects/:projectId/crm')
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('pipelines')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: [PipelineResponseDto] })
  pipelines(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.crm.listPipelines(orgId, projectId);
  }

  @Post('pipelines')
  @RequirePermissions('crm:write')
  @ApiCreatedResponse({ type: PipelineResponseDto })
  createPipeline(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: CreatePipelineDto,
  ) {
    return this.crm.createPipeline(orgId, projectId, dto);
  }

  @Patch('pipelines/:pipelineId')
  @RequirePermissions('crm:write')
  @ApiOkResponse({ type: PipelineResponseDto })
  updatePipeline(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('pipelineId', ParseObjectIdPipe) pipelineId: string,
    @Body() dto: UpdatePipelineDto,
  ) {
    return this.crm.updatePipeline(orgId, projectId, pipelineId, dto);
  }

  @Delete('pipelines/:pipelineId')
  @RequirePermissions('crm:delete')
  deletePipeline(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('pipelineId', ParseObjectIdPipe) pipelineId: string,
  ) {
    return this.crm.deletePipeline(orgId, projectId, pipelineId);
  }

  @Get('board')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: BoardResponseDto })
  board(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Query('pipelineId') pipelineId?: string,
  ) {
    return this.crm.board(orgId, projectId, pipelineId);
  }

  @Get('contacts')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: ContactPageDto })
  contacts(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Query() query: ListContactsQueryDto,
  ) {
    return this.crm.listContacts(orgId, projectId, query);
  }

  @Post('contacts')
  @RequirePermissions('crm:write')
  @ApiCreatedResponse({ type: ContactResponseDto })
  createContact(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: CreateContactDto,
  ) {
    return this.crm.createContact(orgId, projectId, dto);
  }

  @Get('contacts/:contactId')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: ContactDetailResponseDto })
  contact(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('contactId', ParseObjectIdPipe) contactId: string,
  ) {
    return this.crm.getContact(orgId, projectId, contactId);
  }

  @Patch('contacts/:contactId')
  @RequirePermissions('crm:write')
  @ApiOkResponse({ type: ContactResponseDto })
  updateContact(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('contactId', ParseObjectIdPipe) contactId: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.crm.updateContact(orgId, projectId, contactId, dto);
  }

  @Get('leads')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: LeadPageDto })
  leads(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Query() query: ListLeadsQueryDto,
  ) {
    return this.crm.listLeads(orgId, projectId, query);
  }

  @Post('leads')
  @RequirePermissions('crm:write')
  @ApiCreatedResponse({ type: LeadResponseDto })
  createLead(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateLeadDto,
  ) {
    return this.crm.createLead(orgId, projectId, user.userId, dto);
  }

  @Get('leads/:leadId')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: LeadResponseDto })
  lead(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('leadId', ParseObjectIdPipe) leadId: string,
  ) {
    return this.crm.getLead(orgId, projectId, leadId);
  }

  @Patch('leads/:leadId')
  @RequirePermissions('crm:write')
  @ApiOkResponse({ type: LeadResponseDto })
  updateLead(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('leadId', ParseObjectIdPipe) leadId: string,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.crm.updateLead(orgId, projectId, leadId, dto);
  }

  @Delete('leads/:leadId')
  @RequirePermissions('crm:delete')
  deleteLead(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('leadId', ParseObjectIdPipe) leadId: string,
  ) {
    return this.crm.deleteLead(orgId, projectId, leadId);
  }

  @Get('leads/:leadId/activities')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: ActivityPageDto })
  activities(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('leadId', ParseObjectIdPipe) leadId: string,
    @Query() query: ListActivitiesQueryDto,
  ) {
    return this.crm.listActivities(orgId, projectId, leadId, query);
  }

  @Post('leads/:leadId/activities')
  @RequirePermissions('crm:write')
  @ApiCreatedResponse({ type: ActivityResponseDto })
  addActivity(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('leadId', ParseObjectIdPipe) leadId: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateActivityDto,
  ) {
    return this.crm.addActivity(orgId, projectId, leadId, user.userId, dto);
  }

  @Get('stats')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: CrmStatsDto })
  stats(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.crm.projectStats(orgId, projectId);
  }

  @Get('forms/stats')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: FormsStatsDto })
  formsStats(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
  ) {
    return this.crm.formsStats(orgId, projectId);
  }

  @Get('forms')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: FormPageDto })
  forms(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Query() query: ListFormsQueryDto,
  ) {
    return this.crm.listForms(orgId, projectId, query);
  }

  @Post('forms')
  @RequirePermissions('crm:write')
  @ApiCreatedResponse({ type: FormResponseDto })
  createForm(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Body() dto: CreateFormDto,
  ) {
    return this.crm.createForm(orgId, projectId, dto);
  }

  @Get('forms/:formId')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: FormResponseDto })
  form(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formId', ParseObjectIdPipe) formId: string,
  ) {
    return this.crm.getForm(orgId, projectId, formId);
  }

  @Patch('forms/:formId')
  @RequirePermissions('crm:write')
  @ApiOkResponse({ type: FormResponseDto })
  updateForm(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formId', ParseObjectIdPipe) formId: string,
    @Body() dto: UpdateFormDto,
  ) {
    return this.crm.updateForm(orgId, projectId, formId, dto);
  }

  @Post('forms/:formId/publish')
  @RequirePermissions('crm:write')
  @ApiOkResponse({ type: FormResponseDto })
  publishForm(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formId', ParseObjectIdPipe) formId: string,
  ) {
    return this.crm.publishForm(orgId, projectId, formId);
  }

  @Post('forms/:formId/archive')
  @RequirePermissions('crm:write')
  @ApiOkResponse({ type: FormResponseDto })
  archiveForm(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formId', ParseObjectIdPipe) formId: string,
  ) {
    return this.crm.archiveForm(orgId, projectId, formId);
  }

  @Delete('forms/:formId')
  @RequirePermissions('crm:delete')
  deleteForm(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formId', ParseObjectIdPipe) formId: string,
  ) {
    return this.crm.deleteForm(orgId, projectId, formId);
  }

  @Get('forms/:formId/integration')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: FormIntegrationDto })
  formIntegration(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Param('formId', ParseObjectIdPipe) formId: string,
  ) {
    return this.crm.getFormIntegration(orgId, projectId, formId);
  }

  @Get('form-submissions')
  @RequirePermissions('crm:read')
  @ApiOkResponse({ type: FormSubmissionPageDto })
  formSubmissions(
    @Param('orgId', ParseObjectIdPipe) orgId: string,
    @Param('projectId', ParseObjectIdPipe) projectId: string,
    @Query() query: ListSubmissionsQueryDto,
  ) {
    return this.crm.listSubmissions(orgId, projectId, query);
  }
}
