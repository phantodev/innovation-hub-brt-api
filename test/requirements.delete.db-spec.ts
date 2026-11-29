import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';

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

describe('requirements delete (db)', () => {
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
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id, code } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(204);
    await ownerAgent.get(`/api/v1/ideas/${ideaId}/requirements/${id}`).expect(404);
    const audit = await prisma.ideaAuditEvent.findFirst({
      where: { ideaId, action: 'REQUIREMENT_SOFT_DELETED' },
      orderBy: { createdAt: 'desc' },
    });
    expect(audit?.diff).toMatchObject({ requirementId: id, code });
  });
});