import { Permission } from './permissions.js';

export interface RequestUser {
  userId: string;
  platformRole: 'figicsAdmin' | 'figicsSupport' | null;
}

export interface OrgPlanView {
  type: 'predefined' | 'other';
  planId?: string;
  name?: string;
  allowlist: Permission[];
}

export interface ApiKeyPrincipal {
  id: string;
  orgId: string;
  scopes: Permission[];
}

export interface EnabledModulesView {
  crm: boolean;
  cms: boolean;
  connect: boolean;
  workforce: boolean;
}

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  enabledModules: EnabledModulesView;
  plan: OrgPlanView;
  billingStatus: string;
}

export interface OrgRequestContext {
  org: OrgSummary & { createdBy: string };
  member: {
    id: string;
    role: 'superAdmin' | 'admin' | 'support' | 'billing' | 'member';
    userId: string;
  };
  project?: {
    id: string;
    name: string;
    slug: string;
    status: 'active' | 'archived';
  };
}

export interface AuthRequest {
  user?: RequestUser;
  apiKey?: ApiKeyPrincipal;
  params: Record<string, string>;
  method: string;
  originalUrl: string;
  orgContext?: OrgRequestContext;
}
