export type OpenSpecScenarioV1 = {
  id: string;
  given: string;
  when: string;
  then: string;
  and: string[];
};

export type OpenSpecRequirementItemV1 = {
  id: string;
  ordinal: number;
  title: string;
  description: string;
  scenarios: OpenSpecScenarioV1[];
};

export type OpenSpecV1 = {
  schemaVersion: 1;
  intention: string;
  scope: string;
  requirements: OpenSpecRequirementItemV1[];
};

export type OpenSpecCompleteness = {
  reqCount: number;
  completeReqs: number;
  percent: number;
  status: 'EMPTY' | 'DRAFT' | 'IN_PROGRESS' | 'READY';
};

export const OPEN_SPEC_MARKER = '@@OPEN_SPEC_V1@@';
export const OPEN_SPEC_COMPILED = '@@COMPILED@@';

export function anchorCodeForModule(moduleId: string): string {
  return `SPEC-${moduleId}`;
}

export function moduleIdFromAnchorCode(code: string): string | null {
  if (!code.startsWith('SPEC-')) return null;
  return code.slice('SPEC-'.length);
}