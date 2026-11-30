export type OverviewSnapshot = {
  problem: string;
  impact: string;
  solution?: string | null;
  beneficiaries?: string | null;
};

export function fingerprintOverview(snapshot: OverviewSnapshot): string {
  const parts = [
    snapshot.problem.trim(),
    snapshot.impact.trim(),
    (snapshot.solution ?? '').trim(),
    (snapshot.beneficiaries ?? '').trim(),
  ];
  return parts.join('\x1e');
}

export function fingerprintFromIdea(idea: {
  problem: string;
  impact: string;
  solution: string | null;
  beneficiaries: string | null;
}): string {
  return fingerprintOverview({
    problem: idea.problem,
    impact: idea.impact,
    solution: idea.solution,
    beneficiaries: idea.beneficiaries,
  });
}