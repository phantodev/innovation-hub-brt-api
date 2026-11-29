import type { Idea, Department } from '@prisma/client';

export type IdeaWithDepartment = Idea & { department: Pick<Department, 'name'> };

export function mapIdeaToResponse(idea: IdeaWithDepartment) {
  return {
    id: idea.id,
    title: idea.title,
    problem: idea.problem,
    impact: idea.impact,
    solution: idea.solution,
    beneficiaries: idea.beneficiaries,
    status: idea.status,
    departmentId: idea.departmentId,
    departmentName: idea.department.name,
    submitterUserId: idea.submitterUserId,
    createdAt: idea.createdAt.toISOString(),
    updatedAt: idea.updatedAt.toISOString(),
  };
}