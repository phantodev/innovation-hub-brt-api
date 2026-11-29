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

describe('ideas list (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let otherAgent: TestAgent;
  let ownerDraftId: string;
  let ownerProtoId: string;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    otherAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    await loginAgent(otherAgent, users.other.email, users.other.password);

    let csrf = await fetchCsrf(ownerAgent);
    const draft = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send(validIdeaBody())
      .expect(201);
    ownerDraftId = draft.body.id;

    csrf = await fetchCsrf(ownerAgent);
    const proto = await ownerAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validIdeaBody(), title: 'Protótipo status' })
      .expect(201);
    ownerProtoId = proto.body.id;

    await prisma.idea.update({
      where: { id: ownerProtoId },
      data: { status: IdeaLifecycleStatus.PROTOTYPED },
    });

    csrf = await fetchCsrf(otherAgent);
    await otherAgent
      .post('/api/v1/ideas')
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validIdeaBody(), title: 'Ideia do outro usuário' })
      .expect(201);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('lists_only_mine_active', async () => {
    const res = await ownerAgent.get('/api/v1/ideas').expect(200);
    const ids = res.body.map((r: { id: string }) => r.id);
    expect(ids).toContain(ownerDraftId);
    expect(ids).toContain(ownerProtoId);
    expect(ids.every((id: string) => id === ownerDraftId || id === ownerProtoId)).toBe(true);
  });

  it('filters_status', async () => {
    const res = await ownerAgent
      .get('/api/v1/ideas')
      .query({ status: IdeaLifecycleStatus.DRAFT })
      .expect(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].id).toBe(ownerDraftId);
  });

  it('search_query', async () => {
    const res = await ownerAgent
      .get('/api/v1/ideas')
      .query({ q: 'protótipo' })
      .expect(200);
    expect(res.body.some((r: { id: string }) => r.id === ownerProtoId)).toBe(true);
  });
});