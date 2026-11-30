import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import type { TestAgent } from 'supertest';
import { RequirementCategory, UserProfile, UserStatus } from '@prisma/client';

import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CSRF_HEADER_NAME } from '../../src/modules/auth/auth.constants';

export type TestUsers = {
  owner: { id: string; email: string; password: string; departmentId: string };
  other: { id: string; email: string; password: string; departmentId: string };
};

export type TestRoleUser = {
  id: string;
  email: string;
  password: string;
  departmentId: string;
};

let sharedApp: INestApplication | null = null;

export async function getTestApp(): Promise<INestApplication> {
  if (sharedApp) return sharedApp;
  const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleFixture.createNestApplication();
  configureApp(app);
  await app.init();
  sharedApp = app;
  return app;
}

export async function closeTestApp(): Promise<void> {
  if (sharedApp) {
    await sharedApp.close();
    sharedApp = null;
  }
}

export function agentFor(app: INestApplication): TestAgent {
  return request.agent(app.getHttpServer());
}

export async function fetchCsrf(agent: TestAgent): Promise<string> {
  const res = await agent.get('/api/v1/auth/csrf').expect(200);
  return res.body.csrfToken as string;
}

export async function loginAgent(
  agent: TestAgent,
  email: string,
  password: string,
): Promise<void> {
  const csrf = await fetchCsrf(agent);
  await agent
    .post('/api/v1/auth/login')
    .set(CSRF_HEADER_NAME, csrf)
    .send({ email, password })
    .expect(200);
}

export async function seedUsers(prisma: PrismaService): Promise<TestUsers> {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const password = 'Test@Pass123';
  const passwordHash = await bcrypt.hash(password, 12);

  const deptA = await prisma.department.create({
    data: { name: `Dept A ${suffix}` },
  });
  const deptB = await prisma.department.create({
    data: { name: `Dept B ${suffix}` },
  });

  const owner = await prisma.user.create({
    data: {
      email: `owner-${suffix}@test.local`,
      name: 'Owner',
      passwordHash,
      profile: UserProfile.COLLABORATOR,
      status: UserStatus.ACTIVE,
      departmentId: deptA.id,
      activatedAt: new Date(),
    },
  });

  const other = await prisma.user.create({
    data: {
      email: `other-${suffix}@test.local`,
      name: 'Other',
      passwordHash,
      profile: UserProfile.COLLABORATOR,
      status: UserStatus.ACTIVE,
      departmentId: deptB.id,
      activatedAt: new Date(),
    },
  });

  return {
    owner: {
      id: owner.id,
      email: owner.email,
      password,
      departmentId: deptA.id,
    },
    other: {
      id: other.id,
      email: other.email,
      password,
      departmentId: deptB.id,
    },
  };
}

export async function purgeIdeasForUsers(
  prisma: PrismaService,
  userIds: string[],
): Promise<void> {
  const ideas = await prisma.idea.findMany({
    where: { submitterUserId: { in: userIds } },
    select: { id: true },
  });
  const ideaIds = ideas.map((i) => i.id);
  if (ideaIds.length === 0) return;
  await prisma.ideaAuditEvent.deleteMany({ where: { ideaId: { in: ideaIds } } });
  await prisma.businessRule.deleteMany({ where: { ideaId: { in: ideaIds } } });
  const requirementIds = (
    await prisma.requirement.findMany({
      where: { ideaId: { in: ideaIds } },
      select: { id: true },
    })
  ).map((r) => r.id);
  if (requirementIds.length > 0) {
    await prisma.requirementVersion.deleteMany({
      where: { requirementId: { in: requirementIds } },
    });
  }
  await prisma.requirement.deleteMany({ where: { ideaId: { in: ideaIds } } });
  await prisma.ideaModule.deleteMany({ where: { ideaId: { in: ideaIds } } });
  await prisma.ideaOverviewReview.deleteMany({ where: { ideaId: { in: ideaIds } } });
  await prisma.idea.deleteMany({ where: { id: { in: ideaIds } } });
}

export function validModuleBody() {
  return {
    name: 'Módulo importação',
    description: 'Descrição do módulo com texto válido.',
    status: 'IN_DISCOVERY' as const,
  };
}

export async function createIdeaForOwner(
  agent: TestAgent,
  csrf: string,
): Promise<string> {
  const res = await agent
    .post('/api/v1/ideas')
    .set(CSRF_HEADER_NAME, csrf)
    .send(validIdeaBody())
    .expect(201);
  return res.body.id as string;
}

export function validIdeaBody() {
  return {
    title: 'Ideia de teste',
    problem:
      'Problema com texto suficiente para validação e contexto operacional do financeiro.',
    impact:
      'Impacto alto no departamento financeiro com atrasos diários e retrabalho significativo.',
    solution:
      'Solução é um sistema para cadastro de contas a pagar e a receber com fluxos claros.',
    beneficiaries:
      'Funcionários do financeiro e gestão da BRT se beneficiam diretamente.',
  };
}

export async function approveOverviewForIdea(
  agent: TestAgent,
  ideaId: string,
  csrf: string,
): Promise<void> {
  await agent
    .post(`/api/v1/ideas/${ideaId}/overview-reviews`)
    .set(CSRF_HEADER_NAME, csrf)
    .expect(201);
}

export async function seedRoleUser(
  prisma: PrismaService,
  profile: UserProfile,
  departmentId: string,
  label: string,
): Promise<TestRoleUser> {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const password = 'Test@Pass123';
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      email: `${label}-${suffix}@test.local`,
      name: label,
      passwordHash,
      profile,
      status: UserStatus.ACTIVE,
      departmentId,
      activatedAt: new Date(),
    },
  });
  return { id: user.id, email: user.email, password, departmentId };
}

export async function createModuleForIdea(
  agent: TestAgent,
  ideaId: string,
  csrf: string,
): Promise<string> {
  await approveOverviewForIdea(agent, ideaId, csrf);
  const res = await agent
    .post(`/api/v1/ideas/${ideaId}/modules`)
    .set(CSRF_HEADER_NAME, csrf)
    .send(validModuleBody())
    .expect(201);
  return res.body.id as string;
}

export function validRequirementBody(ideaModuleId: string) {
  return {
    title: 'Importar planilha',
    summary: 'Resumo funcional válido para o requisito.',
    ideaModuleId,
    category: RequirementCategory.FUNCTIONAL,
  };
}

export async function createRequirementForIdea(
  agent: TestAgent,
  ideaId: string,
  ideaModuleId: string,
  csrf: string,
  patch?: Partial<ReturnType<typeof validRequirementBody>>,
): Promise<{ id: string; code: string }> {
  const res = await agent
    .post(`/api/v1/ideas/${ideaId}/requirements`)
    .set(CSRF_HEADER_NAME, csrf)
    .send({ ...validRequirementBody(ideaModuleId), ...patch })
    .expect(201);
  return { id: res.body.id as string, code: res.body.code as string };
}