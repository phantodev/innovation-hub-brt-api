import { describe, expect, it } from 'vitest';
import { RequirementLayer, RequirementStatus } from '@prisma/client';

describe('requirements schema (db)', () => {
  it('schema_enums_fks', () => {
    expect(RequirementLayer.BUSINESS).toBe('BUSINESS');
    expect(RequirementStatus.DELIVERED).toBe('DELIVERED');
  });
});