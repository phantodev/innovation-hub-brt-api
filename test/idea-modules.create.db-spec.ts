import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { IdeaLifecycleStatus, IdeaModuleStatus } from '@prisma/client';

import { PrismaService } from '../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../src/modules/auth/auth.constants';
import {
  agentFor,
  closeTestApp,
  approveOverviewForIdea,
  createIdeaForOwner,
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedUsers,
  validModuleBody,
  type TestUsers,
} from './support/db-harness';

describe('idea-modules create (db)', () => {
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

  it('creates_with_defaults', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);

    expect(res.body.status).toBe(IdeaModuleStatus.IN_DISCOVERY);
    expect(res.body.ideaId).toBe(ideaId);
    expect(res.body.name).toBe('Módulo importação');
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(res.body.moduleId).toBeUndefined();
  });

  it('rejects_empty_fields', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: '  ', description: 'x' })
      .expect(400);
  });

  it('only_owner_creates', async () => {
    const csrfOwner = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrfOwner);
    const csrfOther = await fetchCsrf(otherAgent);
    await otherAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrfOther)
      .send(validModuleBody())
      .expect(403);
  });

  it('allows_post_when_idea_published', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { status: IdeaLifecycleStatus.PUBLISHED },
    });
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'Novo pós publicação', description: 'Descrição válida do módulo.' })
      .expect(201);
  });
});