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

describe('ideas update (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let draftId: string;
  let lockedId: string;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);

    let csrf = await fetchCsrf(ownerAgent);
    const draft = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send(validIdeaBody())
      .expect(201);
    draftId = draft.body.id;

    csrf = await fetchCsrf(ownerAgent);
    const locked = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validIdeaBody(), title: 'Ideia bloqueada' })
      .expect(201);
    lockedId = locked.body.id;
    await prisma.idea.update({
      where: { id: lockedId },
      data: { status: IdeaLifecycleStatus.PUBLISHED },
    });
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('updates_draft_overview', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const res = await ownerAgent
      .patch(`/api/v1/ideas/${draftId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'Título atualizado da ideia' })
      .expect(200);
    expect(res.body.title).toBe('Título atualizado da ideia');
  });

  it('rejects_non_draft_patch', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    await ownerAgent
      .patch(`/api/v1/ideas/${lockedId}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'Não deve atualizar' })
      .expect(409);
  });
});