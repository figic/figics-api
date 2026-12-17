export const PLATFORM_ROLES = ['figicsAdmin', 'figicsSupport'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number] | null;

export const ORG_ROLES = [
  'superAdmin',
  'admin',
  'support',
  'billing',
  'member',
] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const MODULE_KEYS = ['crm', 'cms', 'connect', 'workforce'] as const;
export type ModuleKey = (typeof MODULE_KEYS)[number];

export const PROJECT_STATUSES = ['active', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'won',
  'lost',
  'archived',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = [
  'manual',
  'website_form',
  'website_lead',
  'import',
  'api',
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const ACTIVITY_TYPES = [
  'note',
  'form_submitted',
  'website_event',
  'stage_changed',
  'status_changed',
  'created',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const CRM_FORM_STATUSES = ['draft', 'published', 'archived'] as const;
export type CrmFormStatus = (typeof CRM_FORM_STATUSES)[number];

export const CRM_FORM_FIELD_TYPES = [
  'text',
  'email',
  'phone',
  'textarea',
  'select',
  'checkbox',
  'number',
] as const;
export type CrmFormFieldType = (typeof CRM_FORM_FIELD_TYPES)[number];

export const CRM_FORM_MAPS_TO = [
  'fullName',
  'email',
  'phone',
  'company',
  'title',
  'customField',
] as const;
export type CrmFormMapsTo = (typeof CRM_FORM_MAPS_TO)[number];

export const CRM_DUPLICATE_STRATEGIES = [
  'attach_to_open_lead',
  'always_create_lead',
  'update_contact_only',
] as const;
export type CrmDuplicateStrategy = (typeof CRM_DUPLICATE_STRATEGIES)[number];

export const CRM_FORM_STYLE_TYPES = ['inherit', 'styled'] as const;
export type CrmFormStyleType = (typeof CRM_FORM_STYLE_TYPES)[number];

export const CMS_FIELD_TYPES = [
  'string',
  'text',
  'number',
  'boolean',
  'date',
  'richText',
] as const;
export type CmsFieldType = (typeof CMS_FIELD_TYPES)[number];

export const ENTRY_STATUSES = ['draft', 'published'] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export const MEDIA_MODULES = ['crm', 'cms', 'media'] as const;
export type MediaModule = (typeof MEDIA_MODULES)[number];

export const MEDIA_STATUSES = ['pending', 'ready'] as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[number];

export interface EnabledModules {
  crm: boolean;
  cms: boolean;
  connect: boolean;
  workforce: boolean;
}

export const DEFAULT_ENABLED_MODULES: EnabledModules = {
  crm: true,
  cms: false,
  connect: false,
  workforce: false,
};

export function readEnabledModules(
  value: unknown,
  fallback: EnabledModules = DEFAULT_ENABLED_MODULES,
): EnabledModules {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    crm: typeof source.crm === 'boolean' ? source.crm : fallback.crm,
    cms: typeof source.cms === 'boolean' ? source.cms : fallback.cms,
    connect: typeof source.connect === 'boolean' ? source.connect : fallback.connect,
    workforce: typeof source.workforce === 'boolean' ? source.workforce : fallback.workforce,
  };
}
