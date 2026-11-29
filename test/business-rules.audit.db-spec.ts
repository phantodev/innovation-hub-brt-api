import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';

import { PrismaService } from '../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../src/modules/auth/auth.constants';
import {
  agentFor,
  closeTestApp,
  createIdeaForOwner,
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedUsers,
  type TestUsers,
} from './support/db-harness';

describe('business-rules audit (db)', () => {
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

  it('audit_actions', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const created = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/business-rules`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ description: 'Regra auditável' })
      .expect(201);
    const events = await prisma.ideaAuditEvent.findMany({
      where: { ideaId, action: 'BUSINESS_RULE_CREATED' },
    });
    expect(events.length).toBeGreaterThanOrEqual(1);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}/business-rules/${created.body.id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(204);
    const deleted = await prisma.ideaAuditEvent.findFirst({
      where: { ideaId, action: 'BUSINESS_RULE_SOFT_DELETED' },
    });
    expect(deleted).toBeTruthy();
  });
});