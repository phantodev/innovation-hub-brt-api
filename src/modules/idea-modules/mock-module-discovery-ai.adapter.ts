import { Injectable } from '@nestjs/common';

import {
  MODULE_DISCOVERY_PROMPT_VERSION,
} from './module-discovery-prompt';
import type {
  ModuleDiscoveryAiInput,
  ModuleDiscoveryAiPort,
  ModuleDiscoveryAiResult,
} from './module-discovery-ai.port';

const MODEL_LABEL = 'mock-module-discovery-v1';

@Injectable()
export class MockModuleDiscoveryAiAdapter implements ModuleDiscoveryAiPort {
  async discover(_input: ModuleDiscoveryAiInput): Promise<ModuleDiscoveryAiResult> {
    return {
      modules: [
        {
          name: 'Cadastro de títulos',
          description:
            'Permite registrar contas a pagar e a receber com valor, vencimento, categoria, centro de custo e anexos. Suporta estados pendente, pago e recebido.',
        },
        {
          name: 'Consultas e filtros',
          description:
            'Lista lançamentos por período, unidade, situação e responsável, com visão consolidada do fluxo financeiro da ideia.',
        },
        {
          name: 'Alertas de vencimento',
          description:
            'Emite notificações configuráveis antes e após vencimentos, destacando compromissos críticos por área.',
        },
        {
          name: 'Conciliação e divergências',
          description:
            'Associa lançamentos a comprovantes, sinaliza inconsistências e registra pendências até resolução.',
        },
      ],
      promptVersion: MODULE_DISCOVERY_PROMPT_VERSION,
      model: MODEL_LABEL,
    };
  }
}