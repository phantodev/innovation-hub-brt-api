import { describe, expect, it } from 'vitest';

import { parseModuleDiscoveryAiPayload } from './module-discovery-ai.parse';

const META = { promptVersion: 'module-discovery-v1', model: 'test-model' };

describe('parseModuleDiscoveryAiPayload', () => {
  it('parses fenced json modules', () => {
    const raw = `\`\`\`json
{
  "modules": [
    {
      "name": "Cadastro",
      "description": "Registra lançamentos financeiros com categorias e anexos obrigatórios."
    }
  ]
}
\`\`\``;
    const result = parseModuleDiscoveryAiPayload(raw, META);
    expect(result.modules).toHaveLength(1);
    expect(result.modules[0].name).toBe('Cadastro');
  });

  it('rejects empty modules', () => {
    expect(() =>
      parseModuleDiscoveryAiPayload('{"modules":[]}', META),
    ).toThrow('INVALID_AI_RESPONSE');
  });
});