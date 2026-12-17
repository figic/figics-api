import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SecurityModule } from '../../common/security.module';
import { AuthModule } from '../auth/auth.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { ProjectsModule } from '../projects/projects.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditService } from './audit.service';
import {
  PlatformAuditLog,
  PlatformAuditLogSchema,
} from './schemas/platform-audit-log.schema';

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
