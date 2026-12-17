import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsMongoId,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  ACTIVITY_TYPES,
  ActivityType,
  CRM_DUPLICATE_STRATEGIES,
  CRM_FORM_FIELD_TYPES,
  CRM_FORM_MAPS_TO,
  CRM_FORM_STATUSES,
  CRM_FORM_STYLE_TYPES,
  CrmDuplicateStrategy,
  CrmFormFieldType,
  CrmFormMapsTo,
  CrmFormStatus,
  CrmFormStyleType,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LeadSource,
  LeadStatus,
} from '../../../common/enums.js';
import { CursorPageQueryDto } from '../../../common/dto/cursor-page.dto.js';

export class StageInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  color?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isWon?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isLost?: boolean;
}

export class CreatePipelineDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiProperty({ type: [StageInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StageInputDto)
  stages: StageInputDto[];
}

export class UpdatePipelineDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ type: [StageInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StageInputDto)
  stages?: StageInputDto[];
}

export class CreateContactDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

export class UpdateContactDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

export class ListContactsQueryDto extends CursorPageQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;
}

export class CreateLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  contactId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @ApiProperty()
  @IsMongoId()
  pipelineId: string;

  @ApiProperty()
  @IsString()
  stageId: string;

  @ApiPropertyOptional({ enum: LEAD_STATUSES })
  @IsOptional()
  @IsIn(LEAD_STATUSES)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  assignedToUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  estimatedValue?: number;
}

export class UpdateLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  pipelineId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stageId?: string;

  @ApiPropertyOptional({ enum: LEAD_STATUSES })
  @IsOptional()
  @IsIn(LEAD_STATUSES)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  assignedToUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  estimatedValue?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;
}

export class CreateActivityDto {
  @ApiProperty({ enum: ['note'] })
  @IsIn(['note'])
  type: 'note';

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  summary: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}

export class ListLeadsQueryDto extends CursorPageQueryDto {
  @ApiPropertyOptional({ enum: LEAD_STATUSES })
  @IsOptional()
  @IsIn(LEAD_STATUSES)
  status?: LeadStatus;

  @ApiPropertyOptional({ enum: LEAD_SOURCES })
  @IsOptional()
  @IsIn(LEAD_SOURCES)
  source?: LeadSource;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  pipelineId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stageId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  assignedToUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;
}

export class ListActivitiesQueryDto extends CursorPageQueryDto {}

export class FormFieldDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  key: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  label: string;

  @ApiProperty({ enum: CRM_FORM_FIELD_TYPES })
  @IsIn(CRM_FORM_FIELD_TYPES)
  type: CrmFormFieldType;

  @ApiProperty()
  @IsBoolean()
  required: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  placeholder?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional({ enum: CRM_FORM_MAPS_TO })
  @IsOptional()
  @IsIn(CRM_FORM_MAPS_TO)
  mapsTo?: CrmFormMapsTo;

  @ApiProperty()
  @IsNumber()
  order: number;
}

export class FormStyleDto {
  @ApiProperty({ enum: CRM_FORM_STYLE_TYPES, default: 'inherit' })
  @IsIn(CRM_FORM_STYLE_TYPES)
  type: CrmFormStyleType;
}

export class FormLeadSettingsDto {
  @ApiProperty({ default: true })
  @IsBoolean()
  createLead: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  pipelineId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  stageId?: string;

  @ApiProperty({ enum: CRM_DUPLICATE_STRATEGIES })
  @IsIn(CRM_DUPLICATE_STRATEGIES)
  duplicateStrategy: CrmDuplicateStrategy;
}

export class CreateFormDto {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  allowedOrigins?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  submitRedirectUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  successMessage?: string;

  @ApiPropertyOptional({ type: FormStyleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => FormStyleDto)
  style?: FormStyleDto;

  @ApiProperty({ type: [FormFieldDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields: FormFieldDto[];

  @ApiPropertyOptional({
    description: 'Nested layout tree: sections with columns containing fields or nested sections',
    type: 'array',
    items: { type: 'object' },
  })
  @IsOptional()
  @IsArray()
  layout?: Record<string, unknown>[];

  @ApiProperty({ type: FormLeadSettingsDto })
  @ValidateNested()
  @Type(() => FormLeadSettingsDto)
  leadSettings: FormLeadSettingsDto;
}

export class UpdateFormDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  allowedOrigins?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  submitRedirectUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  successMessage?: string;

  @ApiPropertyOptional({ type: FormStyleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => FormStyleDto)
  style?: FormStyleDto;

  @ApiPropertyOptional({ type: [FormFieldDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields?: FormFieldDto[];

  @ApiPropertyOptional({
    description: 'Nested layout tree: sections with columns containing fields or nested sections',
    type: 'array',
    items: { type: 'object' },
  })
  @IsOptional()
  @IsArray()
  layout?: Record<string, unknown>[];

  @ApiPropertyOptional({ type: FormLeadSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => FormLeadSettingsDto)
  leadSettings?: FormLeadSettingsDto;
}

export class ListFormsQueryDto extends CursorPageQueryDto {
  @ApiPropertyOptional({ enum: CRM_FORM_STATUSES })
  @IsOptional()
  @IsIn(CRM_FORM_STATUSES)
  status?: CrmFormStatus;
}

export class ListSubmissionsQueryDto extends CursorPageQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  formSlug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  contactId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  leadId?: string;
}

export class PublicSourceMetaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  pageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  referrer?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  utm?: Record<string, unknown>;
}

export class PublicFormSubmitDto {
  @ApiProperty()
  @IsObject()
  payload: Record<string, unknown>;

  @ApiPropertyOptional({ type: PublicSourceMetaDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PublicSourceMetaDto)
  sourceMeta?: PublicSourceMetaDto;
}

export class PublicWebsiteEventDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  company?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  eventName: string;

  @ApiPropertyOptional({ type: PublicSourceMetaDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PublicSourceMetaDto)
  sourceMeta?: PublicSourceMetaDto;
}

export class ContactSnapshotDto {
  @ApiProperty() fullName: string;
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() phone?: string;
  @ApiPropertyOptional() company?: string;
}

export class LeadSourceMetaDto {
  @ApiPropertyOptional() formSlug?: string;
  @ApiPropertyOptional() pageUrl?: string;
  @ApiPropertyOptional() eventName?: string;
  @ApiPropertyOptional() utm?: Record<string, unknown>;
}

export class PipelineStageResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() order: number;
  @ApiPropertyOptional() color?: string;
  @ApiPropertyOptional() isWon?: boolean;
  @ApiPropertyOptional() isLost?: boolean;
}

export class PipelineResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() isDefault: boolean;
  @ApiProperty({ type: [PipelineStageResponseDto] }) stages: PipelineStageResponseDto[];
}

export class ContactResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() fullName: string;
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() phone?: string;
  @ApiPropertyOptional() company?: string;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiProperty() customFields: Record<string, unknown>;
  @ApiPropertyOptional() createdAt?: Date;
  @ApiPropertyOptional() updatedAt?: Date;
}

export class LeadResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() contactId: string;
  @ApiProperty({ type: ContactSnapshotDto }) contactSnapshot: ContactSnapshotDto;
  @ApiProperty() title: string;
  @ApiProperty() pipelineId: string;
  @ApiProperty() stageId: string;
  @ApiProperty({ enum: LEAD_STATUSES }) status: LeadStatus;
  @ApiProperty({ enum: LEAD_SOURCES }) source: LeadSource;
  @ApiPropertyOptional({ type: LeadSourceMetaDto }) sourceMeta?: LeadSourceMetaDto;
  @ApiPropertyOptional() assignedToUserId?: string;
  @ApiPropertyOptional() estimatedValue?: number;
  @ApiPropertyOptional() lastActivityAt?: Date;
  @ApiPropertyOptional() createdAt?: Date;
  @ApiPropertyOptional() updatedAt?: Date;
}

export class ActivityResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() leadId: string;
  @ApiPropertyOptional() contactId?: string;
  @ApiProperty({ enum: ACTIVITY_TYPES }) type: ActivityType;
  @ApiProperty() summary: string;
  @ApiPropertyOptional() details?: Record<string, unknown>;
  @ApiPropertyOptional() createdByUserId?: string;
  @ApiPropertyOptional() createdAt?: Date;
}

export class FormFieldResponseDto {
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty({ enum: CRM_FORM_FIELD_TYPES }) type: CrmFormFieldType;
  @ApiProperty() required: boolean;
  @ApiPropertyOptional() placeholder?: string;
  @ApiPropertyOptional({ type: [String] }) options?: string[];
  @ApiPropertyOptional({ enum: CRM_FORM_MAPS_TO }) mapsTo?: CrmFormMapsTo;
  @ApiProperty() order: number;
}

export class FormResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiPropertyOptional() description?: string;
  @ApiProperty({ enum: CRM_FORM_STATUSES }) status: CrmFormStatus;
  @ApiProperty() version: number;
  @ApiProperty({ type: [String] }) allowedOrigins: string[];
  @ApiPropertyOptional() submitRedirectUrl?: string;
  @ApiPropertyOptional() successMessage?: string;
  @ApiProperty({ type: FormStyleDto }) style: FormStyleDto;
  @ApiProperty({ type: [FormFieldResponseDto] }) fields: FormFieldResponseDto[];
  @ApiProperty({ type: 'array', items: { type: 'object' } }) layout: Record<string, unknown>[];
  @ApiProperty({ type: FormLeadSettingsDto }) leadSettings: FormLeadSettingsDto;
  @ApiPropertyOptional() createdAt?: Date;
  @ApiPropertyOptional() updatedAt?: Date;
}

export class FormIntegrationDto {
  @ApiProperty({ description: 'Single public form endpoint. GET schema, POST submit.' })
  formUrl: string;
  @ApiProperty({ description: 'Alias of formUrl (GET).' })
  schemaUrl: string;
  @ApiProperty({ description: 'Alias of formUrl (POST).' })
  submitUrl: string;
  @ApiProperty() embedScriptUrl: string;
  @ApiProperty() samplePayload: Record<string, unknown>;
  @ApiProperty() embedSnippet: string;
}

export class FormSubmissionResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() formId: string;
  @ApiProperty() formSlug: string;
  @ApiProperty() formVersion: number;
  @ApiProperty() payload: Record<string, unknown>;
  @ApiPropertyOptional() sourceMeta?: PublicSourceMetaDto;
  @ApiPropertyOptional() contactId?: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiPropertyOptional() createdAt?: Date;
}

export class PublicFormResponseDto {
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty() version: number;
  @ApiProperty({ type: [FormFieldResponseDto] }) fields: FormFieldResponseDto[];
  @ApiProperty({ type: 'array', items: { type: 'object' } }) layout: Record<string, unknown>[];
  @ApiProperty({ type: FormStyleDto }) style: { type: CrmFormStyleType };
  @ApiPropertyOptional() successMessage?: string;
  @ApiPropertyOptional() submitRedirectUrl?: string;
}

export class ContactDetailResponseDto extends ContactResponseDto {
  @ApiProperty({ type: [LeadResponseDto] }) leads: LeadResponseDto[];
  @ApiProperty({ type: [FormSubmissionResponseDto] }) submissions: FormSubmissionResponseDto[];
  @ApiProperty({ type: [ActivityResponseDto] }) activities: ActivityResponseDto[];
}

export class BoardColumnDto {
  @ApiProperty({ type: PipelineStageResponseDto }) stage: PipelineStageResponseDto;
  @ApiProperty({ type: [LeadResponseDto] }) leads: LeadResponseDto[];
}

export class BoardResponseDto {
  @ApiProperty({ type: PipelineResponseDto }) pipeline: PipelineResponseDto;
  @ApiProperty({ type: [BoardColumnDto] }) columns: BoardColumnDto[];
  @ApiProperty() truncated: boolean;
}

export class LeadPageDto {
  @ApiProperty({ type: [LeadResponseDto] }) data: LeadResponseDto[];
  @ApiPropertyOptional({ nullable: true }) nextCursor: string | null;
  @ApiProperty() hasMore: boolean;
}

export class ContactPageDto {
  @ApiProperty({ type: [ContactResponseDto] }) data: ContactResponseDto[];
  @ApiPropertyOptional({ nullable: true }) nextCursor: string | null;
  @ApiProperty() hasMore: boolean;
}

export class ActivityPageDto {
  @ApiProperty({ type: [ActivityResponseDto] }) data: ActivityResponseDto[];
  @ApiPropertyOptional({ nullable: true }) nextCursor: string | null;
  @ApiProperty() hasMore: boolean;
}

export class FormPageDto {
  @ApiProperty({ type: [FormResponseDto] }) data: FormResponseDto[];
  @ApiPropertyOptional({ nullable: true }) nextCursor: string | null;
  @ApiProperty() hasMore: boolean;
}

export class FormSubmissionPageDto {
  @ApiProperty({ type: [FormSubmissionResponseDto] }) data: FormSubmissionResponseDto[];
  @ApiPropertyOptional({ nullable: true }) nextCursor: string | null;
  @ApiProperty() hasMore: boolean;
}

export class CrmStatsDto {
  @ApiProperty() leadsTotal: number;
  @ApiProperty() leadsOpen: number;
  @ApiProperty() leadsWon: number;
  @ApiProperty() contactsTotal: number;
  @ApiProperty() formsTotal: number;
  @ApiProperty() formsPublished: number;
  @ApiProperty() submissionsTotal: number;
  @ApiProperty() submissionsLast24h: number;
  @ApiProperty({ type: [ActivityResponseDto] }) recentActivity: ActivityResponseDto[];
}

export class FormsStatsSeriesPointDto {
  @ApiProperty() date: string;
  @ApiProperty() count: number;
}

export class FormsStatsDto {
  @ApiProperty() formsTotal: number;
  @ApiProperty() formsPublished: number;
  @ApiProperty() formsDraft: number;
  @ApiProperty() formsArchived: number;
  @ApiProperty() submissionsTotal: number;
  @ApiProperty() submissionsLast24h: number;
  @ApiProperty({ type: [FormsStatsSeriesPointDto] }) submissionsByDay: FormsStatsSeriesPointDto[];
}
