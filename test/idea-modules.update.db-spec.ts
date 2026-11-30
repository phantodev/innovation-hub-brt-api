import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { IdeaLifecycleStatus, IdeaModuleStatus } from '@prisma/client';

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

describe('idea-modules update (db)', () => {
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

  async function createModule(ideaId: string, csrf: string) {
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);
    return res.body.id as string;
  }

  it('partial_patch_trim', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModule(ideaId, csrf);

    const res = await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/modules/${moduleId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: '  Renomeado ', status: IdeaModuleStatus.VALIDATED })
      .expect(200);

    expect(res.body.name).toBe('Renomeado');
    expect(res.body.status).toBe(IdeaModuleStatus.VALIDATED);
  });

  it('rejects_when_idea_locked', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModule(ideaId, csrf);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { status: IdeaLifecycleStatus.PUBLISHED },
    });
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/modules/${moduleId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'Bloqueado' })
      .expect(409);
  });

  it('deleted_module_patch_404', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModule(ideaId, csrf);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/modules/${moduleId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(200);
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/modules/${moduleId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'x' })
      .expect(404);
  });
});