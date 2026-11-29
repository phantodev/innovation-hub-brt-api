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

describe('ideas delete (db)', () => {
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

  async function createIdea(title: string) {
    const csrf = await fetchCsrf(ownerAgent);
    const res = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validIdeaBody(), title })
      .expect(201);
    return res.body.id as string;
  }

  it('soft_deletes_row', async () => {
    const id = await createIdea('Soft delete alvo');
    const csrf = await fetchCsrf(ownerAgent);
    await ownerAgent.delete(`/api/v1/ideas/${id}`).set(CSRF_HEADER_NAME, csrf).expect(204);

    const row = await prisma.idea.findUnique({ where: { id } });
    expect(row).not.toBeNull();
    expect(row?.deletedAt).not.toBeNull();

    const list = await ownerAgent.get('/api/v1/ideas').expect(200);
    expect(list.body.some((r: { id: string }) => r.id === id)).toBe(false);
  });

  it('rejects_double_delete', async () => {
    const id = await createIdea('Double delete');
    let csrf = await fetchCsrf(ownerAgent);
    await ownerAgent.delete(`/api/v1/ideas/${id}`).set(CSRF_HEADER_NAME, csrf).expect(204);
    csrf = await fetchCsrf(ownerAgent);
    await ownerAgent.delete(`/api/v1/ideas/${id}`).set(CSRF_HEADER_NAME, csrf).expect(409);
  });

  it('rejects_published_and_delivered', async () => {
    for (const status of [IdeaLifecycleStatus.PUBLISHED, IdeaLifecycleStatus.DELIVERED]) {
      const id = await createIdea(`Bloqueada ${status}`);
      await prisma.idea.update({ where: { id }, data: { status } });
      const csrf = await fetchCsrf(ownerAgent);
      await ownerAgent
        .delete(`/api/v1/ideas/${id}`)
        .set(CSRF_HEADER_NAME, csrf)
        .expect(409);
    }
  });
});