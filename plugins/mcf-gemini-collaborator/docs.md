# Design e estado do MCF Gemini Collaborator

## Arquitetura

`ChatGPT Desktop local → plugin MCF → MCP stdio → launcher validado → mcf-gemini-broker existente → MBC/Playwright Extension Bridge → conversa Gemini previamente autorizada`

O plugin é um adaptador de distribuição. O broker continua sendo dono da identidade da conversa, do lock, da deduplicação, do ledger de recibos e das verificações de pós-condição. O MissionRuntime é dono do estado da missão e do workflow MCF.

## Contrato MCP 0.1

| Tool | Efeito | Regra |
|---|---|---|
| `gemini_session_status` | leitura | verificar sessão e conversa vinculadas |
| `gemini_send_message` | escrita externa | ID novo, alvo fixo, mensagem técnica autorizada |
| `gemini_read_reply` | leitura | resposta do mesmo ID |
| `gemini_receipt` | leitura | recibo persistente do broker |

## Limite de integração

O PR MCF #566 permanece draft e fornece apenas adapter de leitura para o MissionRuntime; o envio ainda não está integrado ao dispatcher/ledger canônico com EvidenceValidator real. Esta versão não tenta contornar esse limite. A Skill exige que MESTRE use MissionRuntime para missão, leases, aprovações e handoffs. Enquanto essa integração não existir, o plugin não pode afirmar que os handoffs estão persistidos no MissionRuntime.

## Evidência de 28/11/2026

- O broker MCP local está instalado e o processo existe.
- A Bridge MBC reportou uma missão ativa, mas sua listagem atual não encontrou nenhuma aba `gemini.google.com`.
- A chamada de status do broker terminou em `TARGET_NOT_FOUND`.
- O recibo do teste anterior foi reconciliado como `RECONCILED_NOT_OBSERVED_IN_BOUND_THREAD`; ele não pode ser reutilizado.
- Não foi enviada nova mensagem nem alterada a sessão autenticada.
- Portanto, a conexão bidirecional real permanece BLOCKED e não deve ser marcada como E2E PASS.

## Próximas fases

1. Reconciliar a sessão Gemini vinculada sem troca automática de alvo.
2. Qualificar status + envio controlado com ID novo + resposta exata + receipt.
3. Qualificar o adapter de escrita no MissionRuntime com HDF, ExternalActionDispatcher, EvidenceValidator e ledger canônico.
4. Adicionar ferramentas UI específicas (snapshot, screenshot, controles semânticos e anexos) somente após boundary, contrato de identidade e pós-condições serem definidos e testados.
5. Habilitar comunicação remota somente após threat model próprio com identidade de workload e canal autenticado. Não expor o listener local atual.


## Instalação e smoke MCP — 2026-11-28

- Marketplace local `mcf-local` adicionada ao Codex.
- `mcf-gemini-collaborator@mcf-local` v0.1.0: `installed, enabled`.
- O caminho em cache foi testado: inicialização MCP e listagem das quatro ferramentas PASS; leitura do recibo anterior PASS.
- Testes do launcher: 5/5 PASS.
- Runbook canônico: `docs/operations/MCF-GEMINI-COLLABORATOR-PLUGIN.md`.
