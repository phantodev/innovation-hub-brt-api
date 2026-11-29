import { describe, expect, it } from 'vitest';
import { IdeaLifecycleStatus } from '@prisma/client';

describe('ideas schema (db)', () => {
  it('lifecycle_enum_members', () => {
    expect(Object.values(IdeaLifecycleStatus).sort()).toEqual(
      [
        'DELIVERED',
        'DRAFT',
        'IN_DEVELOPMENT',
        'PROTOTYPED',
        'PUBLISHED',
        'WAITING_ADJUSTMENTS',
      ].sort(),
    );
  });
});