import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AuditService } from './audit.service.js';
import {
  PlatformAuditLog,
  PlatformAuditLogSchema,
} from './schemas/platform-audit-log.schema.js';

@Module({
  imports: [
    forwardRef(() => SecurityModule),
    AuthModule,
    OrganizationsModule,
    ProjectsModule,
    MongooseModule.forFeature([
      { name: PlatformAuditLog.name, schema: PlatformAuditLogSchema },
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService, AuditService],
  exports: [AuditService],
})
export class AdminModule {}
