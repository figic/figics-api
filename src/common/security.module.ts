import { forwardRef, Global, Module } from '@nestjs/common';
import { AdminModule } from '../modules/admin/admin.module.js';
import { AuthModule } from '../modules/auth/auth.module.js';
import { OrganizationsModule } from '../modules/organizations/organizations.module.js';
import { ProjectsModule } from '../modules/projects/projects.module.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { ModuleEnabledGuard } from './guards/module-enabled.guard.js';
import { OrgProjectGuard } from './guards/org-project.guard.js';
import { PlatformRoleGuard } from './guards/platform-role.guard.js';

@Global()
@Module({
  imports: [
    forwardRef(() => AuthModule),
    forwardRef(() => OrganizationsModule),
    forwardRef(() => ProjectsModule),
    forwardRef(() => AdminModule),
  ],
  providers: [JwtAuthGuard, PlatformRoleGuard, OrgProjectGuard, ModuleEnabledGuard],
  exports: [
    JwtAuthGuard,
    PlatformRoleGuard,
    OrgProjectGuard,
    ModuleEnabledGuard,
    forwardRef(() => OrganizationsModule),
    forwardRef(() => ProjectsModule),
    forwardRef(() => AdminModule),
  ],
})
export class SecurityModule {}
