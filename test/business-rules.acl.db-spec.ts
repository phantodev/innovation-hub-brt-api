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
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedRoleUser,
  seedUsers,
  type TestUsers,
} from './support/db-harness';

describe('business-rules acl (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let architectAgent: TestAgent;
  let adminAgent: TestAgent;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    architectAgent = agentFor(app);
    adminAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    const architect = await seedRoleUser(
      prisma,
      UserProfile.ARCHITECT,
      users.owner.departmentId,
      'architect',
    );
    const admin = await seedRoleUser(prisma, UserProfile.ADMIN, users.owner.departmentId, 'admin');
    await loginAgent(architectAgent, architect.email, architect.password);
    await loginAgent(adminAgent, admin.email, admin.password);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('non_owner_read_only_rn', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const csrfArch = await fetchCsrf(architectAgent);
    const csrfAdmin = await fetchCsrf(adminAgent);
    await architectAgent.get(`/api/v1/ideas/${ideaId}/business-rules`).expect(200);
    await adminAgent.get(`/api/v1/ideas/${ideaId}/business-rules`).expect(200);
    await architectAgent
      .post(`/api/v1/ideas/${ideaId}/business-rules`)
      .set(CSRF_HEADER_NAME, csrfArch)
      .send({ description: 'RN' })
      .expect(403);
    await adminAgent
      .post(`/api/v1/ideas/${ideaId}/business-rules`)
      .set(CSRF_HEADER_NAME, csrfAdmin)
      .send({ description: 'RN' })
      .expect(403);
  });
});