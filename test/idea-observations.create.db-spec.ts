import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';
import {
  ObservationApprovalLevel,
  ObservationStatus,
  UserProfile,
} from '@prisma/client';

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

describe('idea observations (db)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let users: TestUsers;
  let ownerAgent: TestAgent;
  let ideaId: string;

  beforeAll(async () => {
    app = await getTestApp();
    prisma = app.get(PrismaService);
    users = await seedUsers(prisma);
    ownerAgent = agentFor(app);
    await loginAgent(ownerAgent, users.owner.email, users.owner.password);
    const csrf = await fetchCsrf(ownerAgent);
    ideaId = await createIdeaForOwner(ownerAgent, csrf);
  });

  afterAll(async () => {
    await purgeIdeasForUsers(prisma, [users.owner.id, users.other.id]);
    await closeTestApp();
  });

  it('none_effective_immediately', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/observations`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        title: 'Nota informativa',
        description: 'Apenas contexto para o time.',
        requiredProfiles: [],
      })
      .expect(201);

    expect(res.body.status).toBe(ObservationStatus.EFFECTIVE);
    expect(res.body.approvalSlots).toHaveLength(0);
  });

  it('o2_creates_slots', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const res = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/observations`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({
        title: 'Corte v1',
        description: 'Sem conciliação automática na primeira entrega.',
        requiredProfiles: ['COLLABORATOR', 'ARCHITECT'],
      })
      .expect(201);

    expect(res.body.status).toBe(ObservationStatus.PENDING_APPROVAL);
    expect(res.body.approvalSlots).toHaveLength(2);
  });

  it('o2_full_approved', async () => {
    const csrfOwner = await fetchCsrf(ownerAgent);
    const createRes = await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/observations`)
      .set(CSRF_HEADER_NAME, csrfOwner)
      .send({
        title: 'Alinhamento dono/arquiteto',
        description: 'Texto de teste.',
        requiredProfiles: ['COLLABORATOR', 'ARCHITECT'],
      })
      .expect(201);

    const obsId = createRes.body.id as string;

    await ownerAgent
      .post(`/api/v1/ideas/${ideaId}/observations/${obsId}/approve`)
      .set(CSRF_HEADER_NAME, csrfOwner)
      .expect(200);

    const architect = await seedRoleUser(
      prisma,
      UserProfile.ARCHITECT,
      users.owner.departmentId,
      'arch',
    );
    const archAgent = agentFor(app);
    await loginAgent(archAgent, architect.email, architect.password);
    const csrfArch = await fetchCsrf(archAgent);

    const finalRes = await archAgent
      .post(`/api/v1/ideas/${ideaId}/observations/${obsId}/approve`)
      .set(CSRF_HEADER_NAME, csrfArch)
      .expect(200);

    expect(finalRes.body.status).toBe(ObservationStatus.APPROVED);
  });
});