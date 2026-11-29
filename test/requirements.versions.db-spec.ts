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

describe('requirements versions (db)', () => {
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

  it('appends_content_and_audit', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}/content`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ content: 'DESCRIÇÃO\n\nTexto longo v2' })
      .expect(200);
    const audit = await prisma.ideaAuditEvent.findFirst({
      where: { ideaId, action: 'REQUIREMENT_CONTENT_VERSIONED' },
      orderBy: { createdAt: 'desc' },
    });
    expect(audit?.diff).toMatchObject({ toVersion: 2 });
  });

  it('lists_versions', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    const res = await ownerAgent
      .get(`/api/v1/ideas/${ideaId}/requirements/${id}/versions`)
      .expect(200);
    expect(res.body[0].version).toBeGreaterThanOrEqual(1);
    expect(res.body[0].authorUserId).toBeDefined();
  });
});