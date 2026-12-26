# Arquivo de experimentos — MCF

Índice dos protótipos, testes e missões da fase de aprendizado arquivados na sanitização do MCF (issue #656, Onda 2, a partir de 2026-12-26).

**Critério (Leandro, 2026-12-26):** muita coisa foi teste/protótipo de aprendizado de IA e agentes e não precisa se perpetuar no código. Arquivar não é apagar evidência: cada item fechado preserva o rastro — o que foi, o que ensinou, o que foi reaproveitado e onde está a evidência (PR fechado + branch preservada até a Onda 3 decidir tags `archive/*`). É a intenção original do MCF funcionando: produzir dado/rastro para reconstruir contexto e trajetória, sem perpetuar o código do experimento.

**Não refináveis** (tese, não burocracia): autor ≠ validador; evidência antes de declarar pronto; trabalho visível; aprovar ≠ autorizar merge. Regra que nasceu de falha concreta e virou permanente sem revisão é o excesso a refinar: regra com dono, custo e revisão.

## Arquivados em 2026-12-26 (Onda 2)

| PR | O que foi | O que ensinou / reaproveitamento | Rastro |
|---|---|---|---|
| [#529](https://github.com/leon337/multiagent-collaboration-framework/pull/529) | Gemini Live F1 V1.1: AudioWorklet, VAD, playback, resiliência (missão #527) | Pipeline de áudio confiável (PCM16/24, backpressure, reconexão); conteúdo já está na `main` em `apps/gemini-live-studio/` (incl. `capture-worklet.js`) | PR fechado + branch `feat/gemini-live-audio-f1-20261116` |
| [#539](https://github.com/leon337/multiagent-collaboration-framework/pull/539) | Gemini Live F2.1: consentimento governado de câmera/tela | Consentimento por ativação, indicador de transmissão, cleanup de tracks; `media-policy.js`/`capability-router.cjs` já na `main` | PR fechado + branch `feat/gemini-live-f2-multimodal-consent-20261116` |
| [#463](https://github.com/leon337/multiagent-collaboration-framework/pull/463) | Remediação de audit crítico/alto de dependências (#427) | Versões-alvo (`@nestjs/platform-fastify` 11.2.4, `fastify` 5.12.2, MCP SDK 1.32.0) já estão na `main` — superseded cumprido | PR fechado + branch `fix/mcf-security-audit` |
| [#207](https://github.com/leon337/multiagent-collaboration-framework/pull/207) | Teste de atribuição de identidade MESTRE ↔ LÉO | Separação de credencial/atribuição por agente provada; base do modelo de identidades próprias | PR fechado + branch `test/mcf-agent-identity-attribution-001` |
| [#320](https://github.com/leon337/multiagent-collaboration-framework/pull/320) | Lab isolado Archipelago × OpenAI Conversations | Isolamento de laboratório (porta/dados/env próprios) sem tocar o principal; experimento de setembro superado pelo Multichat/cockpits | PR fechado + branch `lab/archipelago-conversations-isolated-20260922` |
| [#319](https://github.com/leon337/multiagent-collaboration-framework/pull/319) | Persistência de chats Archipelago com `conv_*` | Vínculo chat local ↔ conversa remota e lazy migration; conceito reaproveitado em registros de sessão posteriores | PR fechado + branch `feat/archipelago-openai-conversations-20260922` |
| [#344](https://github.com/leon337/multiagent-collaboration-framework/pull/344) | Publicação dos resultados Jev-500 + missão de delta 9-Jev | Jev-500: 500 casos, 89,58% de alinhamento, 0 false CONTINUE, 0 falhas críticas de segurança — avaliação advisory não concede autorização | PR fechado + branch `audit/jev9-unpromoted-delta-20260923` |
| [#321](https://github.com/leon337/multiagent-collaboration-framework/pull/321) | Jev Decision Lab no Vercel (experimental) | Laboratório isolado de avaliação de estado (`continue`/`HUMAN_GATE`/`retry`) sem tocar runtime de produção | PR fechado + branch `experimentos/jev-vercel-decision-lab-20260923` |
| [#499](https://github.com/leon337/multiagent-collaboration-framework/pull/499) | Adapter experimental Colab on-demand | Colab free não é worker autônomo (sem garantia de recurso); abordagem substituída pelo runner do #503 | PR fechado + branch `feat/colab-on-demand-experimental-20261104` |
| [#520](https://github.com/leon337/multiagent-collaboration-framework/pull/520) | Gateway MVP de sessões ChatGPT via Agent Bridge | Descoberta/handshake fail-closed e recibo com evidência; superado pelo Browser Connector/Computer Bridge de dezembro | PR fechado + branch `feat/chatgpt-session-gateway-mvp` |
| [#249](https://github.com/leon337/multiagent-collaboration-framework/pull/249) | STORYBOARD-CONSISTENCY-001: âncoras visuais canônicas + recibo V3 | Consistência visual de personagem/cena entre takes (âncoras travadas, áudio aprovado preservado) | PR fechado + branch `mission/storyboard-consistency-001` |
| [#247](https://github.com/leon337/multiagent-collaboration-framework/pull/247) | RENDER-MULTIVOICE-001: pipeline de render em nuvem | Render completo em GitHub Actions sem o notebook; grafo manifesto→áudio→visual→render→validação | PR fechado + branch `mission/render-multivoice-001` |
| [#156](https://github.com/leon337/multiagent-collaboration-framework/pull/156) | Relatório TEAM-01 de recuperação do ecossistema (ago/2026) | Auditoria de recuperação local+GitHub; material local-only identificado na época | PR fechado + branch `audit/team-01-ecosystem-recovery-20260823` |
| [#158](https://github.com/leon337/multiagent-collaboration-framework/pull/158) | Relatório TEAM-02 de recuperação do ecossistema (ago/2026) | Classificação de preservação (local-only/reconciliação/preservado) do ecossistema em agosto | PR fechado + branch `audit/team-02-ecosystem-recovery-20260823` |

## Ambíguos — aguardando julgamento de Leandro (não arquivados)

| PR | Por que é ambíguo |
|---|---|
| [#503](https://github.com/leon337/multiagent-collaboration-framework/pull/503) | Runner Colab CLI com governança, mas teste real não provado (gate OAuth dele); offload de compute continua útil |
| [#525](https://github.com/leon337/multiagent-collaboration-framework/pull/525) | Provider Ollama/Qwen local governado, testes reais verdes; inferência local pode servir à versão estável |
| [#212](https://github.com/leon337/multiagent-collaboration-framework/pull/212) | Interactive Book V3 aguardando validação humana desde setembro; pode ser projeto publicável, não só protótipo |
| [#142](https://github.com/leon337/multiagent-collaboration-framework/pull/142) | Redesign de governança pós-auditoria dupla (ago/2026); desenho fundacional, não experimento descartável |

## Como arquivar um item novo

1. Confirmar no diff/issue que é experimento cumprido ou superseded (evidência, não impressão).
2. Comentário-registro no PR/issue: o que foi, o que ensinou, o que foi reaproveitado, onde fica o rastro.
3. Fechar sem merge; branch preservada até a Onda 3 (tag `archive/*` opcional antes de apagar).
4. Entrada neste índice. Ambíguo não arquiva: lista para julgamento de Leandro.
