import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { IdeaLifecycleStatus } from '@prisma/client';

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

describe('idea-modules delete (db)', () => {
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

  it('soft_deletes', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const created = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);

    const del = await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/modules/${created.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(200);

    expect(del.body.cascadedRequirementsCount).toBe(0);

    const row = await prisma.ideaModule.findUnique({ where: { id: created.body.id } });
    expect(row?.deletedAt).not.toBeNull();
  });

  it('hidden_after_delete', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const created = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);

    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/modules/${created.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(200);

    const list = await ownerAgent.get(`/api/v1/ideas/${ideaId}/modules`).expect(200);
    expect(list.body).toHaveLength(0);
  });

  it('rejects_when_idea_locked', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const created = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { status: IdeaLifecycleStatus.DELIVERED },
    });
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/modules/${created.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(409);
  });

  it('delete_without_requirements_table', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const created = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/modules/${created.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(200);
  });
});