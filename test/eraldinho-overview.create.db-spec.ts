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
  type TestUsers,
} from './support/db-harness';

describe('eraldinho-overview create (db)', () => {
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
    await purgeIdeasForUsers(prisma, [users.owner.id]);
    await closeTestApp();
  });

  it('creates_review', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/overview-reviews`)
      .set(CSRF_HEADER_NAME, csrf)
      .expect(201);

    expect(res.body.overallScore).toBeGreaterThan(0);
    expect(res.body.fields).toHaveLength(4);
    expect(res.body.ideaId).toBe(ideaId);
    expect(res.body.isStale).toBe(false);

    const count = await prisma.ideaOverviewReview.count({ where: { ideaId } });
    expect(count).toBe(1);
  });

  it('appends_history', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);

    const count = await prisma.ideaOverviewReview.count({ where: { ideaId } });
    expect(count).toBe(2);

    const latest = await ownerAgent
      .get(`/api/v1/ideas/${ideaId}/overview-reviews/latest`)
      .expect(200);
    expect(latest.body.review).toBeTruthy();
  });

  it('writes_audit', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    await approveOverviewForIdea(ownerAgent, ideaId, csrf);

    const audit = await prisma.ideaAuditEvent.findFirst({
      where: { ideaId, action: 'IDEA_OVERVIEW_REVIEWED' },
    });
    expect(audit).toBeTruthy();
  });
});