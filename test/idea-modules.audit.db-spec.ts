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

describe('idea-modules audit (db)', () => {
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

  it('created_audit', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);

    const events = await prisma.ideaAuditEvent.findMany({
      where: { ideaId, action: 'IDEA_MODULE_CREATED' },
    });
    expect(events).toHaveLength(1);
  });

  it('updated_audit', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    const created = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/modules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validModuleBody())
      .expect(201);

    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/modules/${created.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ name: 'Audit update' })
      .expect(200);

    const events = await prisma.ideaAuditEvent.findMany({
      where: { ideaId, action: 'IDEA_MODULE_UPDATED' },
    });
    expect(events.length).toBeGreaterThanOrEqual(1);
  });

  it('deleted_audit_diff', async () => {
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

    const event = await prisma.ideaAuditEvent.findFirst({
      where: { ideaId, action: 'IDEA_MODULE_SOFT_DELETED' },
    });
    expect(event).toBeTruthy();
    const diff = event!.diff as Record<string, unknown>;
    expect(diff.moduleId).toBe(created.body.id);
    expect(diff.name).toBe('Módulo importação');
    expect(diff.cascadedRequirementsCount).toBe(0);
  });
});