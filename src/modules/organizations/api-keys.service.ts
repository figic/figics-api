import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Model } from 'mongoose';
import { isDuplicateKey } from '../../common/mongo.js';
import { API_KEY_SCOPES, ApiKeyScope, Permission } from '../../common/permissions.js';
import { ApiKeyPrincipal } from '../../common/types.js';
import { CreateApiKeyDto } from './dto/api-key.dto.js';
import { ApiKey, ApiKeyDocument } from './schemas/api-key.schema.js';
import { Organization, OrganizationDocument } from './schemas/organization.schema.js';
import { PlansService } from './plans.service.js';

export interface ApiKeyView {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date | null;
}

const KEY_PATTERN = /^fgk_[a-f0-9]{56}$/;

@Injectable()
export class ApiKeysService {
  constructor(
    @InjectModel(ApiKey.name) private readonly keys: Model<ApiKeyDocument>,
    @InjectModel(Organization.name)
    private readonly organizations: Model<OrganizationDocument>,
    private readonly plans: PlansService,
  ) {}

  async list(orgId: string): Promise<ApiKeyView[]> {
    const keys = await this.keys.find({ orgId }).sort({ createdAt: -1 }).lean().exec();
    return keys.map((key) => this.present(key));
  }

  async create(orgId: string, userId: string, dto: CreateApiKeyDto): Promise<ApiKeyView & { key: string }> {
    const allowlist = await this.allowlistFor(orgId);
    if (!allowlist.includes('apiKeys:write')) {
      throw new ForbiddenException('This plan does not include API keys');
    }
    const scopes = dto.scopes.filter((scope, index) => dto.scopes.indexOf(scope) === index);
    const outside = scopes.filter((scope) => !allowlist.includes(scope));
    if (outside.length) {
      throw new BadRequestException('API key scopes must be included in the organization plan');
    }
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : undefined;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException('Expiry is not a valid date');
    }
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Expiry must be in the future');
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const generated = this.generate();
      try {
        const key = await this.keys.create({
          orgId,
          name: dto.name.trim(),
          prefix: generated.prefix,
          keyHash: generated.keyHash,
          scopes,
          createdBy: userId,
          expiresAt,
        });
        return { ...this.present(key.toObject()), key: generated.key };
      } catch (error) {
        if (isDuplicateKey(error) && attempt < 2) {
          continue;
        }
        if (isDuplicateKey(error)) {
          throw new ConflictException('Could not issue a unique API key');
        }
        throw error;
      }
    }
    throw new ConflictException('Could not issue a unique API key');
  }

  async revoke(orgId: string, keyId: string) {
    const key = await this.keys.findOne({ _id: keyId, orgId }).exec();
    if (!key) {
      throw new NotFoundException('API key not found');
    }
    if (!key.revokedAt) {
      key.revokedAt = new Date();
      await key.save();
    }
    return { revoked: true };
  }

  async authenticate(token: string): Promise<ApiKeyPrincipal & { createdBy: string }> {
    const prefix = token.length >= 12 ? token.slice(0, 12) : '';
    if (!KEY_PATTERN.test(token)) {
      throw new UnauthorizedException('Invalid API key');
    }
    const key = await this.keys.findOne({ prefix }).select('+keyHash').exec();
    const actual = createHash('sha256').update(token).digest();
    const stored = Buffer.from(key?.keyHash ?? '', 'hex');
    if (!key || stored.length !== actual.length || !timingSafeEqual(actual, stored)) {
      throw new UnauthorizedException('Invalid API key');
    }
    if (key.revokedAt || (key.expiresAt && key.expiresAt.getTime() <= Date.now())) {
      throw new UnauthorizedException('Invalid API key');
    }
    void this.keys
      .updateOne({ _id: key._id }, { $set: { lastUsedAt: new Date() } })
      .exec()
      .catch(() => undefined);
    return {
      id: key.id,
      orgId: String(key.orgId),
      createdBy: String(key.createdBy),
      scopes: key.scopes,
    };
  }

  private async allowlistFor(orgId: string): Promise<Permission[]> {
    const organization = await this.organizations.findById(orgId).lean().exec();
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    const stored = this.plans.readStored(organization.plan);
    if (!stored) {
      return [];
    }
    if (stored.type === 'other') {
      return stored.allowlist;
    }
    if (!stored.planId) {
      return [];
    }
    const plans = await this.plans.findByIds([stored.planId]);
    return plans.get(stored.planId)?.allowlist ?? [];
  }

  private generate() {
    const prefix = `fgk_${randomBytes(4).toString('hex')}`;
    const key = `${prefix}${randomBytes(24).toString('hex')}`;
    return {
      key,
      prefix,
      keyHash: createHash('sha256').update(key).digest('hex'),
    };
  }

  private present(key: {
    _id?: unknown;
    id?: string;
    name: string;
    prefix: string;
    scopes: ApiKeyScope[];
    lastUsedAt?: Date;
    revokedAt?: Date;
    expiresAt?: Date;
    createdAt?: Date;
  }): ApiKeyView {
    return {
      id: String(key.id ?? key._id),
      name: key.name,
      prefix: key.prefix,
      scopes: key.scopes.filter((scope) => (API_KEY_SCOPES as readonly string[]).includes(scope)),
      lastUsedAt: key.lastUsedAt ?? null,
      revokedAt: key.revokedAt ?? null,
      expiresAt: key.expiresAt ?? null,
      createdAt: key.createdAt ?? null,
    };
  }
}
