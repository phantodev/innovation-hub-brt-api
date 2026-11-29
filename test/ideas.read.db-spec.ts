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

describe('ideas read (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let otherAgent: TestAgent;
  let ideaId: string;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    otherAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    await loginAgent(otherAgent, users.other.email, users.other.password);

    const csrf = await fetchCsrf(ownerAgent);
    const created = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send(validIdeaBody())
      .expect(201);
    ideaId = created.body.id;
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('forbids_foreign_owner', async () => {
    await otherAgent.get(`/api/v1/ideas/${ideaId}`).expect(403);
  });

  it('deleted_returns_404', async () => {
    let csrf = await fetchCsrf(ownerAgent);
    await ownerAgent
      .delete(`/api/v1/ideas/${ideaId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(204);

    await ownerAgent.get(`/api/v1/ideas/${ideaId}`).expect(404);
  });
});