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

describe('idea-modules overview gate (db)', () => {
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

  it('blocks_create_without_approval', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(409);

    expect(res.body.message).toBe('OVERVIEW_NOT_APPROVED');
  });

  it('allows_after_approval', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);
  });

  it('get_list_always_allowed', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await ownerAgent.get(`/api/v1/ideas/${ideaId}/modules`).expect(200);
  });

  it('blocks_when_stale', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ problem: 'Problema reescrito com mais detalhes operacionais no financeiro.' })
      .expect(200);

    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(409);
  });
});