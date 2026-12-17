/** Customer sites call these paths. They are not limited to CORS_ORIGINS. */
export function isPublicBrowserPath(path: string): boolean {
  const pathname = path.split('?')[0] ?? path;
  return /\/public\/(?:crm|cms)(?:\/|$)/.test(pathname);
}
