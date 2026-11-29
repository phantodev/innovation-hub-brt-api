import { afterAll, beforeAll, describe, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import { UserProfile } from '@prisma/client';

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

describe('requirements acl (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let otherAgent: TestAgent;
  let architectAgent: TestAgent;
  let adminAgent: TestAgent;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    otherAgent = agentFor(app);
    architectAgent = agentFor(app);
    adminAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    await loginAgent(otherAgent, users.other.email, users.other.password);
    const architect = await seedRoleUser(
      prisma,
      UserProfile.ARCHITECT,
      users.other.departmentId,
      'architect',
    );
    const admin = await seedRoleUser(prisma, UserProfile.ADMIN, users.other.departmentId, 'admin');
    await loginAgent(architectAgent, architect.email, architect.password);
    await loginAgent(adminAgent, admin.email, admin.password);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('read_acl', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    await architectAgent.get(`/api/v1/ideas/${ideaId}/requirements`).expect(200);
    await otherAgent.get(`/api/v1/ideas/${ideaId}/requirements`).expect(403);
  });

  it('admin_read_only_mutations', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    const csrfAdmin = await fetchCsrf(adminAgent);
    await adminAgent.get(`/api/v1/ideas/${ideaId}/requirements`).expect(200);
    await adminAgent
      .post(`/api/v1/ideas/${ideaId}/requirements`)
      .set(CSRF_HEADER_NAME, csrfAdmin)
      .send(validRequirementBody(moduleId))
      .expect(403);
    await adminAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrfAdmin)
      .send({ title: 'X' })
      .expect(403);
    await adminAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}/content`)
      .set(CSRF_HEADER_NAME, csrfAdmin)
      .send({ content: 'DESCRIÇÃO\n\nx' })
      .expect(403);
    await adminAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}/observations`)
      .set(CSRF_HEADER_NAME, csrfAdmin)
      .send({ architectComplement: 'x' })
      .expect(403);
    await adminAgent
      .delete(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrfAdmin)
      .expect(403);
  });
});