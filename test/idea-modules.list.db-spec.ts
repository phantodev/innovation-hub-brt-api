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
  validModuleBody,
  type TestUsers,
} from './support/db-harness';

describe('idea-modules list (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let otherAgent: TestAgent;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    otherAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    await loginAgent(otherAgent, users.other.email, users.other.password);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('lists_active_for_owner', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);

    const res = await ownerAgent.get(`/api/v1/ideas/${ideaId}/modules`).expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].deletedAt).toBeUndefined();
  });

  it('forbids_foreign_owner', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await otherAgent.get(`/api/v1/ideas/${ideaId}/modules`).expect(403);
  });

  it('idea_deleted_404', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { deletedAt: new Date() },
    });
    await ownerAgent.get(`/api/v1/ideas/${ideaId}/modules`).expect(404);
  });
});