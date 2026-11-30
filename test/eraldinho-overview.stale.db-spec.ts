import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';

import { PrismaService } from '../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../src/modules/auth/auth.constants';
import {
  agentFor,
  approveOverviewForIdea,
  closeTestApp,
  createIdeaForOwner,
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedUsers,
  type TestUsers,
} from './support/db-harness';

describe('eraldinho-overview stale (db)', () => {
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
    await purgeIdeasForUsers(prisma, [users.owner.id]);
    await closeTestApp();
  });

  it('marks_stale_after_patch', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);

    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ impact: 'Impacto revisado após feedback do ERALDINHO no financeiro.' })
      .expect(200);

    const res = await ownerAgent
      .get(`/api/v1/ideas/${ideaId}/overview-reviews/latest`)
      .expect(200);

    expect(res.body.isStale).toBe(true);
    expect(res.body.isApprovedForModules).toBe(false);
    expect(res.body.review.isStale).toBe(true);
  });
});