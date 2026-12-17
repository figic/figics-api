import { API_KEY_SCOPES, PERMISSIONS, roleAllows } from './permissions.js';

describe('organization permissions', () => {
  it('gives superAdmin org deletion and billing transfer', () => {
    expect(roleAllows('superAdmin', 'org:delete')).toBe(true);
    expect(roleAllows('superAdmin', 'billing:transfer')).toBe(true);
  });

  it('keeps admin off org deletion and billing ownership transfer', () => {
    expect(roleAllows('admin', 'org:delete')).toBe(false);
    expect(roleAllows('admin', 'billing:transfer')).toBe(false);
    expect(roleAllows('admin', 'crm:delete')).toBe(true);
    expect(roleAllows('admin', 'cms:models:delete')).toBe(true);
  });

  it('limits support to operational CRM, CMS entry, and media writes', () => {
    expect(roleAllows('support', 'crm:write')).toBe(true);
    expect(roleAllows('support', 'cms:write')).toBe(true);
    expect(roleAllows('support', 'media:write')).toBe(true);
    expect(roleAllows('support', 'crm:delete')).toBe(false);
    expect(roleAllows('support', 'cms:models:delete')).toBe(false);
    expect(roleAllows('support', 'projects:delete')).toBe(false);
    expect(roleAllows('support', 'members:read')).toBe(false);
    expect(roleAllows('support', 'billing:read')).toBe(false);
  });

  it('limits billing to billing reads', () => {
    expect(roleAllows('billing', 'billing:read')).toBe(true);
    expect(roleAllows('billing', 'crm:read')).toBe(false);
    expect(roleAllows('billing', 'cms:read')).toBe(false);
    expect(roleAllows('billing', 'media:read')).toBe(false);
    expect(roleAllows('billing', 'org:read')).toBe(false);
  });

  it('lets admins manage API keys and keeps that off support', () => {
    expect(roleAllows('superAdmin', 'apiKeys:write')).toBe(true);
    expect(roleAllows('admin', 'apiKeys:read')).toBe(true);
    expect(roleAllows('admin', 'apiKeys:write')).toBe(true);
    expect(roleAllows('support', 'apiKeys:read')).toBe(false);
    expect(roleAllows('billing', 'apiKeys:read')).toBe(false);
    expect(roleAllows('member', 'apiKeys:write')).toBe(false);
    for (const scope of API_KEY_SCOPES) {
      expect(PERMISSIONS).toContain(scope);
    }
  });

  it('keeps members out of billing and CRM or CMS writes in phase 1', () => {
    expect(roleAllows('member', 'projects:read')).toBe(true);
    expect(roleAllows('member', 'org:read')).toBe(true);
    expect(roleAllows('member', 'billing:read')).toBe(false);
    expect(roleAllows('member', 'crm:write')).toBe(false);
    expect(roleAllows('member', 'cms:write')).toBe(false);
    expect(roleAllows('member', 'members:invite')).toBe(false);
  });
});
