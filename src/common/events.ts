export const DomainEvents = {
  projectCreated: 'project.created',
  projectDeleted: 'project.deleted',
  organizationDeleted: 'organization.deleted',
  cmsFormSubmitted: 'cms.form.submitted',
  crmLeadCreated: 'crm.lead.created',
} as const;

export interface ProjectScopePayload {
  orgId: string;
  projectId: string;
}

export interface OrganizationDeletedPayload {
  orgId: string;
}

export interface CmsFormSubmittedPayload extends ProjectScopePayload {
  modelSlug: string;
  name: string;
  email: string;
  message?: string;
}

export interface CrmLeadCreatedPayload extends ProjectScopePayload {
  leadId: string;
  contactId: string;
  source: string;
}
