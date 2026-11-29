import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { IdeaLifecycleStatus } from '@prisma/client';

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

describe('ideas create (db)', () => {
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

  it('creates_draft_with_user_department', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const res = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send(validIdeaBody())
      .expect(201);

    expect(res.body.status).toBe(IdeaLifecycleStatus.DRAFT);
    expect(res.body.departmentId).toBe(users.owner.departmentId);
    expect(res.body.submitterUserId).toBe(users.owner.id);
  });

  it('rejects_validation', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'ab', problem: 'curto', impact: 'x' })
      .expect(400);
  });

  it('ignores_client_submitter', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const res = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        ...validIdeaBody(),
        title: 'Outra ideia',
        submitterUserId: users.other.id,
        departmentId: users.other.departmentId,
        status: IdeaLifecycleStatus.PUBLISHED,
      })
      .expect(400);
    expect(res.body.message).toBeDefined();
  });
});