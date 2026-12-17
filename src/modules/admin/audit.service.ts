import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PlatformAuditLog, PlatformAuditLogDocument } from './schemas/platform-audit-log.schema.js';

export interface AuditRecord {
  actorUserId: string;
  platformRole: 'figicsAdmin' | 'figicsSupport';
  action: string;
  method: string;
  path: string;
  targetOrgId: string | null;
  targetProjectId: string | null;
  outcome: 'allowed' | 'denied';
}

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(PlatformAuditLog.name)
    private readonly logs: Model<PlatformAuditLogDocument>,
  ) {}

  async record(entry: AuditRecord) {
    await this.logs.create(entry);
  }

  get model() {
    return this.logs;
  }
}
