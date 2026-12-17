import { BadRequestException } from '@nestjs/common';
import { PERMISSIONS, Permission } from './permissions.js';

const PERMISSION_SET = new Set<string>(PERMISSIONS);

export function knownPermissions(values: readonly unknown[]): Permission[] {
  const seen = new Set<string>();
  const next: Permission[] = [];
  for (const value of values) {
    if (typeof value !== 'string' || !PERMISSION_SET.has(value) || seen.has(value)) {
      continue;
    }
    seen.add(value);
    next.push(value as Permission);
  }
  return next;
}

export function normalizeAllowlist(values: readonly string[]): Permission[] {
  for (const value of values) {
    if (!PERMISSION_SET.has(value)) {
      throw new BadRequestException(`Unknown permission ${value}`);
    }
  }
  return knownPermissions(values);
}
