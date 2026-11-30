import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type {
  OverviewAssistanceMode,
  OverviewReviewAiInput,
  OverviewReviewAiPort,
  OverviewReviewAiResult,
  OverviewReviewFieldKey,
  OverviewReviewFieldScore,
  SuggestedOverviewDraft,
} from './overview-review-ai.port';

import { OVERVIEW_REVIEW_PROMPT_VERSION } from './overview-review-prompt';

const MODEL_LABEL = 'mock-overview-review-v1';

const MIN_SUBSTANCE = 28;

function scoreField(text: string, minChars: number): number {
  const len = text.trim().length;
  if (len === 0) return 35;
  if (len < minChars) return 52;
  if (len < minChars * 2) return 72;
  if (len < minChars * 3) return 86;
  return 94;
}

function looksLikeImpact(text: string): boolean {
  return /\d+\s*(hora|h\/|dias|ocorr)/i.test(text) || /retrabalho|atraso|fechamento|diverg/i.test(text);
}

function looksLikeProblem(text: string): boolean {
  return /planilha|manual|e-mail|arquivo|processo|hoje|unidade|comprovante/i.test(text);
}

function looksLikeSolution(text: string): boolean {
  return /sistema|plataforma|permitir|registrar|alerta|relatório|consultar/i.test(text);
}

function isThin(input: OverviewReviewAiInput): boolean {
  const parts = [input.problem, input.impact, input.solution, input.beneficiaries];
  const short = parts.filter((t) => t.trim().length < MIN_SUBSTANCE).length;
  return short >= 2;
}

function detectSwap(input: OverviewReviewAiInput): boolean {
  return (
    (looksLikeImpact(input.problem) && looksLikeProblem(input.impact)) ||
    (looksLikeProblem(input.solution) && !looksLikeSolution(input.solution)) ||
    (looksLikeSolution(input.problem) && !looksLikeProblem(input.problem))
  );
}

function buildSuggested(input: OverviewReviewAiInput): SuggestedOverviewDraft {
  let problem = input.problem.trim();
  let impact = input.impact.trim();
  const solution = input.solution.trim();
  const beneficiaries = input.beneficiaries.trim();

  if (looksLikeImpact(problem) && looksLikeProblem(impact)) {
    [problem, impact] = [impact, problem];
  } else if (looksLikeImpact(impact) && looksLikeProblem(problem)) {
    // ok
  } else if (looksLikeImpact(problem) && !looksLikeImpact(impact)) {
    [problem, impact] = [impact, problem];
  }

  let solutionOut = solution;
  if (looksLikeProblem(solution) && !looksLikeSolution(solution)) {
    if (looksLikeSolution(problem) || looksLikeSolution(impact)) {
      solutionOut = problem.length > solution.length ? problem : solution;
    }
  }

  return {
    problem: problem || 'Descreva como o trabalho é feito hoje.',
    impact: impact || 'Informe consequências mensuráveis.',
    solution: solutionOut || 'Descreva o que o sistema fará.',
    beneficiaries: beneficiaries || 'Liste papéis e ganhos.',
  };
}

function buildFields(input: OverviewReviewAiInput): OverviewReviewFieldScore[] {
  const entries: { key: OverviewReviewFieldKey; text: string; min: number }[] = [
    { key: 'problem', text: input.problem, min: 40 },
    { key: 'impact', text: input.impact, min: 25 },
    { key: 'solution', text: input.solution, min: 30 },
    { key: 'beneficiaries', text: input.beneficiaries, min: 20 },
  ];
  const examples: Record<OverviewReviewFieldKey, string> = {
    problem: 'Ferramentas atuais, etapas manuais e quem executa cada parte.',
    impact: 'Métricas com unidade (horas/semana, ocorrências/mês) e efeito operacional.',
    solution: 'Dados do cadastro, regras de alerta e fluxo de conciliação.',
    beneficiaries: 'Ação de cada papel (registrar, aprovar, consultar).',
  };
  return entries.map(({ key, text, min }) => {
    const score = scoreField(text, min);
    return {
      key,
      score,
      feedback:
        score >= 85
          ? 'Campo claro o suficiente.'
          : 'Detalhe mais o contexto operacional neste campo.',
      example: examples[key],
    };
  });
}

function resolveAssistance(input: OverviewReviewAiInput): {
  mode: OverviewAssistanceMode;
  suggested: SuggestedOverviewDraft | null;
} {
  if (isThin(input)) {
    return { mode: 'NEEDS_MORE_DETAIL', suggested: null };
  }
  if (detectSwap(input)) {
    return { mode: 'REALIGN_SUGGESTED', suggested: buildSuggested(input) };
  }
  return { mode: 'EVALUATION_ONLY', suggested: null };
}

/** Simula resposta da IA; `overallScore` vem do “modelo”, não da média na API. */
@Injectable()
export class MockOverviewReviewAiAdapter implements OverviewReviewAiPort {
  constructor(private readonly config: ConfigService) {}

  async evaluate(input: OverviewReviewAiInput): Promise<OverviewReviewAiResult> {
    const fields = buildFields(input);
    const { mode, suggested } = resolveAssistance(input);
    const min = this.config.get<number>('ERALDINHO_OVERVIEW_MIN_SCORE') ?? 90;
    const strong = fields.every((f) => f.score >= 70);
    let overallScore = strong ? 92 : 74;
    if (mode === 'REALIGN_SUGGESTED') overallScore = Math.min(88, Math.max(overallScore, 80));
    if (mode === 'NEEDS_MORE_DETAIL') overallScore = Math.min(overallScore, 55);

    const verdict = overallScore >= min ? 'APPROVED' : 'REJECTED';
    const summary =
      mode === 'NEEDS_MORE_DETAIL'
        ? 'Os textos ainda estão curtos; expanda cada campo com exemplos concretos antes de montar módulos.'
        : mode === 'REALIGN_SUGGESTED'
          ? 'Há conteúdo útil, mas alguns trechos estão no campo errado. Aceite a reorganização sugerida e avalie de novo.'
          : verdict === 'APPROVED'
            ? `Nota ${overallScore}: visão geral aprovada para módulos.`
            : `Nota ${overallScore}: refine problema, impacto, solução e beneficiários.`;

    return {
      overallScore,
      verdict,
      fields,
      summary,
      assistanceMode: mode,
      suggestedOverview: suggested,
      promptVersion: OVERVIEW_REVIEW_PROMPT_VERSION,
      model: MODEL_LABEL,
    };
  }
}