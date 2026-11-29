import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../auth/auth-user.types';
import { IdeasController } from './ideas.controller';
import { IdeasService } from './ideas.service';

describe('IdeasController', () => {
  const user = { id: 'user-1', departmentId: 'dept-1' } as AuthUser;

  it('delete_route', async () => {
    const softDelete = vi.fn().mockResolvedValue(undefined);
    const controller = new IdeasController({ softDelete } as unknown as IdeasService);
    await controller.remove(user, 'idea-1');
    expect(softDelete).toHaveBeenCalledWith(user, 'idea-1');
  });
});