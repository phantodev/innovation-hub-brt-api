import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IdeaLifecycleStatus,
  RequirementCategory,
  RequirementLayer,
  RequirementStatus,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../auth/auth-user.types';
import { IdeasAuditService } from '../ideas/ideas-audit.service';
import {
  assertCanReadIdea,
  assertOwnerMutate,
  throwIfIdeaMissing,
} from '../requirements/requirements.access';
import { mapRequirementToResponse } from '../requirements/requirements.mapper';
import {
  computeCompleteness,
  parseOpenSpecContent,
  validateOpenSpecForSave,
  wrapOpenSpecContent,
} from './open-spec.compile';
import {
  anchorCodeForModule,
  moduleIdFromAnchorCode,
  type OpenSpecV1,
} from './open-spec.types';
import type {
  OpenSpecResponseDto,
  OpenSpecSummaryDto,
  OpenSpecV1Dto,
} from './open-spec.dto';

const IDEA_LOCKED: IdeaLifecycleStatus[] = [
  IdeaLifecycleStatus.PUBLISHED,
  IdeaLifecycleStatus.DELIVERED,
];

const EMPTY_SPEC: OpenSpecV1 = {
  schemaVersion: 1,
  intention: '',
  scope: '',
  requirements: [],
};

@Injectable()
export class OpenSpecService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: IdeasAuditService,
  ) {}

  async listSummaries(user: AuthUser, ideaId: string): Promise<OpenSpecSummaryDto[]> {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);

    const modules = await this.prisma.ideaModule.findMany({
      where: { ideaId, deletedAt: null },
      orderBy: { name: 'asc' },
    });

    const anchors = await this.prisma.requirement.findMany({
      where: { ideaId, deletedAt: null, code: { startsWith: 'SPEC-' } },
      include: { currentVersion: true },
    });

    const byModule = new Map<string, (typeof anchors)[0]>();
    for (const row of anchors) {
      const moduleId = moduleIdFromAnchorCode(row.code);
      if (moduleId) byModule.set(moduleId, row);
    }

    return modules.map((mod) => {
      const anchor = byModule.get(mod.id);
      if (!anchor?.currentVersion) {
        return {
          moduleId: mod.id,
          hasSpec: false,
          completeness: computeCompleteness(EMPTY_SPEC),
        };
      }
      const openSpec = parseOpenSpecContent(anchor.currentVersion.content) ?? EMPTY_SPEC;
      return {
        moduleId: mod.id,
        hasSpec: true,
        anchorRequirementId: anchor.id,
        completeness: computeCompleteness(openSpec),
      };
    });
  }

  async get(user: AuthUser, ideaId: string, moduleId: string): Promise<OpenSpecResponseDto> {
    const idea = await this.loadIdea(ideaId);
    assertCanReadIdea(user, idea);
    await this.assertModuleActive(ideaId, moduleId);

    const anchor = await this.findAnchor(ideaId, moduleId);
    if (!anchor?.currentVersion) {
      throw new NotFoundException('OPEN_SPEC_NOT_FOUND');
    }

    const openSpec = parseOpenSpecContent(anchor.currentVersion.content);
    if (!openSpec) {
      throw new NotFoundException('OPEN_SPEC_NOT_FOUND');
    }

    return {
      openSpec,
      completeness: computeCompleteness(openSpec),
      anchorRequirementId: anchor.id,
    };
  }

  async put(
    user: AuthUser,
    ideaId: string,
    moduleId: string,
    body: OpenSpecV1Dto,
  ): Promise<OpenSpecResponseDto> {
    const idea = await this.loadIdea(ideaId);
    assertOwnerMutate(user, idea);
    this.assertIdeaEditable(idea.status);

    const mod = await this.assertModuleActive(ideaId, moduleId);

    if (body.schemaVersion !== 1) {
      throw new BadRequestException('VALIDATION_ERROR');
    }

    const spec = this.normalizeBody(body);

    try {
      validateOpenSpecForSave(spec);
    } catch (e) {
      const code = e instanceof Error ? e.message : 'VALIDATION_ERROR';
      throw new BadRequestException(code);
    }

    const content = wrapOpenSpecContent(spec);
    const summary =
      spec.intention.trim().slice(0, 240) || `Especificação do módulo ${mod.name}`;
    const title = `Especificação — ${mod.name}`;
    const code = anchorCodeForModule(moduleId);

    const result = await this.prisma.$transaction(async (tx) => {
      let anchor = await tx.requirement.findFirst({
        where: { ideaId, code, deletedAt: null },
        include: { currentVersion: true },
      });

      if (!anchor) {
        anchor = await tx.requirement.create({
          data: {
            ideaId,
            ideaModuleId: moduleId,
            code,
            title,
            summary,
            category: RequirementCategory.FUNCTIONAL,
            layer: RequirementLayer.BUSINESS,
            status: RequirementStatus.IDENTIFIED,
          },
          include: { currentVersion: true },
        });

        const version = await tx.requirementVersion.create({
          data: {
            requirementId: anchor.id,
            version: 1,
            content,
            authorUserId: user.id,
          },
        });

        anchor = await tx.requirement.update({
          where: { id: anchor.id },
          data: {
            currentVersionId: version.id,
            title,
            summary,
          },
          include: { currentVersion: true },
        });

        await this.audit.append(
          ideaId,
          user.id,
          'REQUIREMENT_CREATED',
          { after: mapRequirementToResponse(anchor, version) },
          tx,
        );

        await this.audit.append(
          ideaId,
          user.id,
          'REQUIREMENT_CONTENT_VERSIONED',
          {
            requirementId: anchor.id,
            fromVersion: 0,
            toVersion: 1,
            contentPreview: content.slice(0, 200),
          },
          tx,
        );

        return { anchor, version };
      }

      const latest = await tx.requirementVersion.findFirst({
        where: { requirementId: anchor.id },
        orderBy: { version: 'desc' },
      });
      const nextVersion = (latest?.version ?? 0) + 1;
      const fromVersion = latest?.version ?? 0;

      const version = await tx.requirementVersion.create({
        data: {
          requirementId: anchor.id,
          version: nextVersion,
          content,
          authorUserId: user.id,
        },
      });

      anchor = await tx.requirement.update({
        where: { id: anchor.id },
        data: {
          currentVersionId: version.id,
          title,
          summary,
        },
        include: { currentVersion: true },
      });

      await this.audit.append(
        ideaId,
        user.id,
        'REQUIREMENT_CONTENT_VERSIONED',
        {
          requirementId: anchor.id,
          fromVersion,
          toVersion: nextVersion,
          contentPreview: content.slice(0, 200),
        },
        tx,
      );

      return { anchor, version };
    });

    const openSpec = parseOpenSpecContent(result.version.content) ?? spec;

    return {
      openSpec,
      completeness: computeCompleteness(openSpec),
      anchorRequirementId: result.anchor.id,
    };
  }

  private async findAnchor(ideaId: string, moduleId: string) {
    const code = anchorCodeForModule(moduleId);
    return this.prisma.requirement.findFirst({
      where: { ideaId, code, deletedAt: null },
      include: { currentVersion: true },
    });
  }

  private async loadIdea(ideaId: string) {
    const idea = await this.prisma.idea.findUnique({ where: { id: ideaId } });
    throwIfIdeaMissing(idea);
    return idea;
  }

  private async assertModuleActive(ideaId: string, moduleId: string) {
    const mod = await this.prisma.ideaModule.findFirst({
      where: { id: moduleId, ideaId, deletedAt: null },
    });
    if (!mod) throw new NotFoundException('IDEA_MODULE_NOT_FOUND');
    return mod;
  }

  private assertIdeaEditable(status: IdeaLifecycleStatus) {
    if (IDEA_LOCKED.includes(status)) {
      throw new ConflictException('IDEA_NOT_EDITABLE');
    }
  }

  private normalizeBody(body: OpenSpecV1Dto): OpenSpecV1 {
    return {
      schemaVersion: 1,
      intention: body.intention ?? '',
      scope: body.scope ?? '',
      requirements: (body.requirements ?? []).map((req, idx) => ({
        id: req.id,
        ordinal: idx + 1,
        title: req.title ?? '',
        description: req.description ?? '',
        scenarios: (req.scenarios ?? []).map((s) => ({
          id: s.id,
          given: s.given ?? '',
          when: s.when ?? '',
          then: s.then ?? '',
          and: Array.isArray(s.and) ? s.and : [],
        })),
      })),
    };
  }
}