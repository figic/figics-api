import { SetMetadata } from '@nestjs/common';
import { OrgRole, PlatformRole } from '../enums.js';
import { Permission } from '../permissions.js';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const PLATFORM_ROLES_KEY = 'platformRoles';
export const PlatformRoles = (...roles: Exclude<PlatformRole, null>[]) =>
  SetMetadata(PLATFORM_ROLES_KEY, roles);

export const ORG_ROLES_KEY = 'orgRoles';
export const OrgRoles = (...roles: OrgRole[]) => SetMetadata(ORG_ROLES_KEY, roles);

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const MODULE_KEY = 'requiredModule';
export const RequireModule = (moduleName: 'crm' | 'cms' | 'connect' | 'workforce') =>
  SetMetadata(MODULE_KEY, moduleName);
