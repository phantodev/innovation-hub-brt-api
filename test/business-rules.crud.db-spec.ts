import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

describe('business-rules crud (db)', () => {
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

  it('owner_creates_rn', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const req = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/business-rules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ description: 'RN válida', requirementId: req.id })
      .expect(201);
    expect(res.body.code).toMatch(/^RN-\d{3}$/);
  });

  it('published_lock_mutations', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { status: IdeaLifecycleStatus.PUBLISHED },
    });
    const createRes = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/business-rules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ description: 'RN publicada' })
      .expect(201);
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/business-rules/${createRes.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ description: 'Não pode' })
      .expect(409);
  });
});