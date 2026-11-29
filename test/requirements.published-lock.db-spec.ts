import { afterAll, beforeAll, describe, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { IdeaLifecycleStatus } from '@prisma/client';

import { PrismaService } from '../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../src/modules/auth/auth.constants';
import {
  agentFor,
  closeTestApp,
  createIdeaForOwner,
  createModuleForIdea,
  createRequirementForIdea,
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedUsers,
  type TestUsers,
} from './support/db-harness';

describe('requirements published lock (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('blocks_patch_delete', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { status: IdeaLifecycleStatus.PUBLISHED },
    });
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'X' })
      .expect(409);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(409);
  });
});