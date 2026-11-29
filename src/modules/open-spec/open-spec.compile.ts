import type { OpenSpecRequirementItemV1, OpenSpecScenarioV1, OpenSpecV1 } from './open-spec.types';
import { OPEN_SPEC_COMPILED, OPEN_SPEC_MARKER } from './open-spec.types';

function scenarioToGherkin(scenario: OpenSpecScenarioV1, index: number): string {
  const lines = [
    `Cenário ${index + 1}`,
    `Dado ${scenario.given.trim()}`,
    `Quando ${scenario.when.trim()}`,
    `Então ${scenario.then.trim()}`,
  ];
  for (const clause of scenario.and) {
    const trimmed = clause.trim();
    if (trimmed) lines.push(`E ${trimmed}`);
  }
  return lines.join('\n');
}

export function compileOpenSpecLegacy(spec: OpenSpecV1): string {
  const parts: string[] = ['INTENÇÃO', '', spec.intention.trim()];
  if (spec.scope.trim()) {
    parts.push('', 'ESCOPO', '', spec.scope.trim());
  }

  spec.requirements
    .slice()
    .sort((a, b) => a.ordinal - b.ordinal)
    .forEach((req) => {
      parts.push('', `REQ-${req.ordinal}`, '', req.title.trim(), '', req.description.trim(), '', 'CRITÉRIOS', '');
      req.scenarios.forEach((scn, idx) => {
        parts.push(scenarioToGherkin(scn, idx), '');
      });
    });

  return parts.join('\n').trimEnd();
}

export function wrapOpenSpecContent(spec: OpenSpecV1): string {
  const json = JSON.stringify(spec);
  const compiled = compileOpenSpecLegacy(spec);
  return `${OPEN_SPEC_MARKER}\n${json}\n${OPEN_SPEC_COMPILED}\n${compiled}`;
}

export function parseOpenSpecContent(raw: string): OpenSpecV1 | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(OPEN_SPEC_MARKER)) {
    try {
      const parsed = JSON.parse(trimmed) as OpenSpecV1;
      if (parsed?.schemaVersion === 1) return parsed;
    } catch {
      return null;
    }
    return null;
  }
  const jsonStart = trimmed.indexOf('\n') + 1;
  const compiledIdx = trimmed.indexOf(`\n${OPEN_SPEC_COMPILED}\n`);
  if (jsonStart <= 0 || compiledIdx < 0) return null;
  const jsonSlice = trimmed.slice(jsonStart, compiledIdx);
  try {
    const parsed = JSON.parse(jsonSlice) as OpenSpecV1;
    if (parsed?.schemaVersion !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isRequirementItemComplete(req: OpenSpecRequirementItemV1): boolean {
  if (!req.title.trim() || !req.description.trim()) return false;
  return req.scenarios.some(
    (s) => s.given.trim() && s.when.trim() && s.then.trim(),
  );
}

export function computeCompleteness(spec: OpenSpecV1): import('./open-spec.types').OpenSpecCompleteness {
  const reqCount = spec.requirements.length;
  const completeReqs = spec.requirements.filter(isRequirementItemComplete).length;
  const percent = reqCount === 0 ? 0 : Math.round((completeReqs / reqCount) * 100);
  const headerOk = spec.intention.trim().length > 0;

  let status: import('./open-spec.types').OpenSpecCompleteness['status'] = 'EMPTY';
  if (reqCount === 0 && !headerOk) status = 'EMPTY';
  else if (!headerOk || reqCount === 0) status = 'DRAFT';
  else if (percent < 100) status = 'IN_PROGRESS';
  else status = 'READY';

  return { reqCount, completeReqs, percent, status };
}

export function validateOpenSpecForSave(spec: OpenSpecV1): void {
  if (!spec.intention.trim()) {
    throw new Error('OPEN_SPEC_INTENTION_REQUIRED');
  }
  if (spec.requirements.length === 0) {
    throw new Error('OPEN_SPEC_NO_REQUIREMENTS');
  }
  for (const req of spec.requirements) {
    const hasPartial =
      req.title.trim() || req.description.trim() || req.scenarios.length > 0;
    if (!hasPartial) continue;
    if (!isRequirementItemComplete(req)) {
      throw new Error('OPEN_SPEC_INCOMPLETE');
    }
  }
  if (!spec.requirements.some(isRequirementItemComplete)) {
    throw new Error('OPEN_SPEC_INCOMPLETE');
  }
}