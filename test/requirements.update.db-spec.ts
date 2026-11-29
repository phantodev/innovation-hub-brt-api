import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  type TestUsers,
} from './support/db-harness';

describe('requirements update (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let architectAgent: TestAgent;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    architectAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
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

  it('owner_patches_metadata_only', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    const res = await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ title: 'Novo título', status: 'CONFIRMED' })
      .expect(200);
    expect(res.body.title).toBe('Novo título');
    expect(res.body.status).toBe('CONFIRMED');
  });

  it('architect_only_observations', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    const csrfArch = await fetchCsrf(architectAgent);
    const ok = await architectAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}/observations`)
      .set(CSRF_HEADER_NAME, csrfArch)
      .send({ architectComplement: 'Nota técnica' })
      .expect(200);
    expect(ok.body.architectComplement).toBe('Nota técnica');
    await architectAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}`)
      .set(CSRF_HEADER_NAME, csrfArch)
      .send({ title: 'Hack' })
      .expect(403);
  });

  it('owner_cannot_set_observations', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);
    const { id } = await createRequirementForIdea(ownerAgent, ideaId, moduleId, csrf);
    await ownerAgent
      .patch(`/api/v1/ideas/${ideaId}/requirements/${id}/observations`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ architectComplement: 'Não' })
      .expect(403);
  });
});