export type ModuleDiscoveryAiInput = {
  title: string;
  problem: string;
  impact: string;
  solution: string;
  beneficiaries: string;
};

export type SuggestedModuleDraft = {
  name: string;
  description: string;
};

export type ModuleDiscoveryAiResult = {
  modules: SuggestedModuleDraft[];
  promptVersion: string;
  model: string;
};

export const MODULE_DISCOVERY_AI_PORT = Symbol('MODULE_DISCOVERY_AI_PORT');

export interface ModuleDiscoveryAiPort {
  discover(input: ModuleDiscoveryAiInput): Promise<ModuleDiscoveryAiResult>;
}