import { forwardRef, Global, Module } from '@nestjs/common';
import { AdminModule } from '../modules/admin/admin.module';
import { AuthModule } from '../modules/auth/auth.module';
import { OrganizationsModule } from '../modules/organizations/organizations.module';
import { ProjectsModule } from '../modules/projects/projects.module';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ModuleEnabledGuard } from './guards/module-enabled.guard';
import { OrgProjectGuard } from './guards/org-project.guard';
import { PlatformRoleGuard } from './guards/platform-role.guard';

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
