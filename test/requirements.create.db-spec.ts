import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { IdeaLifecycleStatus, RequirementCategory, UserProfile } from '@prisma/client';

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
  seedRoleUser,
  seedUsers,
  validRequirementBody,
  type TestUsers,
} from './support/db-harness';

describe('requirements create (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let otherAgent: TestAgent;
  let architectAgent: TestAgent;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    otherAgent = agentFor(app);
    architectAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    await loginAgent(otherAgent, users.other.email, users.other.password);
    const architect = await seedRoleUser(
      prisma,
      UserProfile.ARCHITECT,
      users.owner.departmentId,
      'architect',
    );
    await loginAgent(architectAgent, architect.email, architect.password);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('business_creates_version_one', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
  const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validRequirementBody(moduleId))
      .expect(201);

    expect(res.body.code).toMatch(/^RF-\d{3}$/);
    expect(res.body.currentVersion?.version).toBe(1);
    expect(res.body.currentVersion?.content).toMatch(/^DESCRIÇÃO/);
  });

  it('rejects_technical_v1', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validRequirementBody(moduleId), layer: 'TECHNICAL' })
      .expect(403);
  });

  it('only_owner_creates', async () => {
    const csrfOwner = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrfOwner);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrfOwner);
    const csrfArchitect = await fetchCsrf(architectAgent);
    await architectAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrfArchitect)
      .send(validRequirementBody(moduleId))
      .expect(403);
    const csrfOther = await fetchCsrf(otherAgent);
    await otherAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrfOther)
      .send(validRequirementBody(moduleId))
      .expect(403);
  });

  it('rejects_duplicate_code', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf, { code: 'RF-099' });
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validRequirementBody(moduleId), code: 'RF-099' })
      .expect(409);
  });

  it('rejects_invalid_module', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const fakeModuleId = '00000000-0000-4000-8000-000000000099';
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validRequirementBody(fakeModuleId))
      .expect(404);
  });

  it('allows_post_when_idea_published', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    await prisma.idea.update({
      where: { id: ideaId },
      data: { status: IdeaLifecycleStatus.PUBLISHED },
    });
    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validRequirementBody(moduleId))
      .expect(201);
  });

  it('accepts_four_categories', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const cats = [
      RequirementCategory.FUNCTIONAL,
      RequirementCategory.NON_FUNCTIONAL,
      RequirementCategory.BUSINESS_RULE,
      RequirementCategory.INTEGRATION,
    ];
    for (const category of cats) {
      await ownerAgent
        .post(`/api/v1/ideas/${ideaId}/requirements`)
        .set(CSRF_HEADER_NAME, csrf)
        .send({ ...validRequirementBody(moduleId), category, title: `RF ${category}` })
        .expect(201);
    }
  });
});