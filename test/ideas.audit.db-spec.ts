import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';

import { PrismaService } from '../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../src/modules/auth/auth.constants';
import {
  agentFor,
  closeTestApp,
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedUsers,
  validIdeaBody,
  type TestUsers,
} from './support/db-harness';

describe('ideas audit (db)', () => {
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
    let csrf = await fetchCsrf(ownerAgent);
    const created = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send(validIdeaBody())
      .expect(201);
    const ideaId = created.body.id as string;

    let events = await prisma.ideaAuditEvent.findMany({
      where: { ideaId },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((e) => e.action)).toContain('IDEA_CREATED');

    csrf = await fetchCsrf(ownerAgent);
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'Audit update title' })
      .expect(200);

    events = await prisma.ideaAuditEvent.findMany({
      where: { ideaId },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((e) => e.action)).toContain('IDEA_UPDATED');

    csrf = await fetchCsrf(ownerAgent);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(204);

    events = await prisma.ideaAuditEvent.findMany({
      where: { ideaId },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((e) => e.action)).toContain('IDEA_SOFT_DELETED');
  });
});