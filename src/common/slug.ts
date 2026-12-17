import { BadRequestException } from '@nestjs/common';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(input: string): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  if (!slug || !SLUG_PATTERN.test(slug)) {
    throw new BadRequestException('Name must contain letters or numbers');
  }
  return slug;
}

export function assertSlug(input: string): string {
  const slug = input.toLowerCase().trim();
  if (!SLUG_PATTERN.test(slug) || slug.length > 60) {
    throw new BadRequestException(
      'Slug must be lowercase letters, numbers, and hyphens',
    );
  }
  return slug;
}
