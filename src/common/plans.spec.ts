import { knownPermissions, normalizeAllowlist } from './plans.js';

describe('plan allowlists', () => {
  it('keeps the first copy of each known permission', () => {
    expect(knownPermissions(['crm:read', 'crm:read', 'nope', 'cms:read'])).toEqual([
      'crm:read',
      'cms:read',
    ]);
  });

  it('rejects an unknown permission when a plan is saved', () => {
    expect(() => normalizeAllowlist(['crm:read', 'billing:own'])).toThrow(
      'Unknown permission billing:own',
    );
  });
});
