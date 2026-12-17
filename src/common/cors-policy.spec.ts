import { isPublicBrowserPath } from './cors-policy.js';

describe('isPublicBrowserPath', () => {
  it('allows a customer site to call published forms and cms', () => {
    expect(isPublicBrowserPath('/v1/public/crm/projects/abc/forms/contact')).toBe(true);
    expect(isPublicBrowserPath('/v1/public/crm/embed.js')).toBe(true);
    expect(isPublicBrowserPath('/v1/public/crm/projects/abc/events')).toBe(true);
    expect(isPublicBrowserPath('/v1/public/cms/acme/site/blog')).toBe(true);
    expect(isPublicBrowserPath('/v1/public/cms/acme/site/blog/submissions')).toBe(true);
  });

  it('keeps dashboard routes on the configured origin list', () => {
    expect(isPublicBrowserPath('/v1/auth/login')).toBe(false);
    expect(isPublicBrowserPath('/health')).toBe(false);
    expect(isPublicBrowserPath('/v1/orgs/abc/projects/def/crm/forms')).toBe(false);
  });
});
