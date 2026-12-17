import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { decodeCursor, encodeCursor } from './pagination.js';

describe('cursor pagination', () => {
  it('round-trips a createdAt and id cursor', () => {
    const createdAt = new Date('2026-12-17T00:00:00.000Z');
    const id = new Types.ObjectId().toHexString();
    const cursor = encodeCursor(createdAt, id);
    const decoded = decodeCursor(cursor);
    expect(decoded.createdAt.toISOString()).toBe(createdAt.toISOString());
    expect(decoded.id.toHexString()).toBe(id);
  });

  it('rejects a malformed cursor', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrow(BadRequestException);
  });
});
