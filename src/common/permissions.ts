import { OrgRole } from './enums.js';

export const PERMISSIONS = [
  'org:read',
  'org:update',
  'org:delete',
  'billing:read',
  'billing:transfer',
  'members:read',
  'members:invite',
  'members:update',
  'members:remove',
  'projects:read',
  'projects:create',
  'projects:update',
  'projects:delete',
  'crm:read',
  'crm:write',
  'crm:delete',
  'cms:read',
  'cms:write',
  'cms:delete',
  'cms:models:write',
  'cms:models:delete',
  'media:read',
  'media:write',
  'media:delete',
  'apiKeys:read',
  'apiKeys:write',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL_PERMISSIONS: readonly Permission[] = PERMISSIONS;

const ADMIN_PERMISSIONS = ALL_PERMISSIONS.filter(
  (permission) =>
    permission !== 'org:delete' && permission !== 'billing:transfer',
);

export const ROLE_PERMISSIONS: Record<OrgRole, readonly Permission[]> = {
  superAdmin: ALL_PERMISSIONS,
  admin: ADMIN_PERMISSIONS,
  support: [
    'org:read',
    'projects:read',
    'crm:read',
    'crm:write',
    'cms:read',
    'cms:write',
    'media:read',
    'media:write',
  ],
  billing: ['billing:read'],
  member: ['org:read', 'projects:read'],
};

export function roleAllows(role: OrgRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export const API_KEY_SCOPES = [
  'projects:read',
  'crm:read',
  'crm:write',
  'crm:delete',
  'cms:read',
  'cms:write',
  'cms:delete',
  'cms:models:write',
  'cms:models:delete',
  'media:read',
  'media:write',
  'media:delete',
] as const satisfies readonly Permission[];

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const ADMIN_INVITE_ROLES = ['support', 'billing', 'member'] as const;
