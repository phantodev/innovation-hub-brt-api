import { describe, expect, it } from 'vitest';
import { IdeaModuleStatus } from '@prisma/client';

describe('idea-modules schema (db)', () => {
  it('schema_shape', () => {
    expect(Object.values(IdeaModuleStatus).sort()).toEqual(
      ['IN_DISCOVERY', 'IN_SCOPE', 'ON_HOLD', 'VALIDATED'].sort(),
    );
  });
});