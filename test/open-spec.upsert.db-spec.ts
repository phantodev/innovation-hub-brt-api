import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { TestAgent } from 'supertest';

import { PrismaService } from '../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../src/modules/auth/auth.constants';
import {
  agentFor,
  closeTestApp,
  createIdeaForOwner,
  createModuleForIdea,
  fetchCsrf,
  getTestApp,
  loginAgent,
  purgeIdeasForUsers,
  seedUsers,
  type TestUsers,
} from './support/db-harness';

const validBody = {
  schemaVersion: 1 as const,
  intention: 'Permitir ao financeiro ver contas a pagar.',
  scope: 'Inclui listagem e filtros. Não inclui pagamento no banco.',
  requirements: [
    {
      id: 'req-1',
      ordinal: 1,
      title: 'Listagem',
      description: 'Exibir contas em aberto.',
      scenarios: [
        {
          id: 'scn-1',
          given: 'que estou autenticado no financeiro',
          when: 'acesso a listagem',
          then: 'vejo as contas em aberto',
          and: [],
        },
      ],
    },
  ],
};

describe('open-spec upsert (db)', () => {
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

  it('creates_anchor', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);

    const res = await ownerAgent
      .put(`/api/v1/ideas/${ideaId}/modules/${moduleId}/open-spec`)
      .set(CSRF_HEADER_NAME, csrf)
      .send(validBody)
      .expect(200);

    expect(res.body.anchorRequirementId).toBeTruthy();
    expect(res.body.completeness.percent).toBe(100);
    expect(res.body.openSpec.intention).toBe(validBody.intention);
  });

  it('requires_header', async () => {
    const csrf = await fetchCsrf(ownerAgent);
    const ideaId = await createIdeaForOwner(ownerAgent, csrf);
    const moduleId = await createModuleForIdea(ownerAgent, ideaId, csrf);

    await ownerAgent
      .put(`/api/v1/ideas/${ideaId}/modules/${moduleId}/open-spec`)
      .set(CSRF_HEADER_NAME, csrf)
      .send({ ...validBody, intention: '', scope: '' })
      .expect(400);
  });
});