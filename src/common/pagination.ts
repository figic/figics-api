import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { CursorPageQueryDto } from './dto/cursor-page.dto.js';

interface PaginatableModel {
  find(filter: object): {
    sort(sort: object): {
      limit(limit: number): {
        lean(): { exec(): Promise<TimedDocument[]> };
      };
    };
  };
}

export interface CursorPage<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

interface CursorPayload {
  c: string;
  i: string;
}

interface TimedDocument {
  _id?: Types.ObjectId | string;
  createdAt?: Date | string;
}

export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(
    JSON.stringify({ c: createdAt.toISOString(), i: id } satisfies CursorPayload),
    'utf8',
  ).toString('base64url');
}

export function decodeCursor(cursor: string): { createdAt: Date; id: Types.ObjectId } {
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as Partial<CursorPayload>;
    if (!parsed.c || !parsed.i || !Types.ObjectId.isValid(parsed.i)) {
      throw new Error('invalid');
    }
    const createdAt = new Date(parsed.c);
    if (Number.isNaN(createdAt.getTime())) {
      throw new Error('invalid date');
    }
    return { createdAt, id: new Types.ObjectId(parsed.i) };
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException('Invalid cursor');
  }
}

export async function cursorPaginate(
  model: object,
  filter: Record<string, unknown>,
  query: CursorPageQueryDto,
): Promise<CursorPage<Record<string, unknown>>> {
  const limit = query.limit ?? 20;
  const clauses: Record<string, unknown>[] = [filter];
  if (query.cursor) {
    const parsed = decodeCursor(query.cursor);
    clauses.push({
      $or: [
        { createdAt: { $lt: parsed.createdAt } },
        { createdAt: parsed.createdAt, _id: { $lt: parsed.id } },
      ],
    });
  }

  const rows = await (model as PaginatableModel)
    .find({ $and: clauses })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()
    .exec();

  const hasMore = rows.length > limit;
  const page = (hasMore ? rows.slice(0, limit) : rows) as TimedDocument[];
  const last = page.at(-1);
  const lastId = last?._id ? String(last._id) : undefined;
  const lastCreatedAt =
    last?.createdAt instanceof Date
      ? last.createdAt
      : last?.createdAt
        ? new Date(last.createdAt)
        : undefined;

  return {
    data: page.map((row) => {
      const json = JSON.parse(JSON.stringify(row)) as Record<string, unknown>;
      if (json._id !== undefined) {
        json.id = json._id;
        delete json._id;
      }
      delete json.__v;
      delete json.passwordHash;
      return json;
    }),
    nextCursor:
      hasMore && lastId && lastCreatedAt && !Number.isNaN(lastCreatedAt.getTime())
        ? encodeCursor(lastCreatedAt, lastId)
        : null,
    hasMore,
  };
}
