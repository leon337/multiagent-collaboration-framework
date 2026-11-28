# MCF Gemini Collaborator — Runbook e evidências

**Data:** 2026-11-28
**Versão do pacote:** 0.1.0
**Branch:** feat/mcf-gemini-collaborator-plugin-20261128
**Autoridade humana:** LEANDRO · **Orquestração:** MESTRE
**Estado:** `INSTALLED_LOCAL / MCP_SMOKE_PASS / GEMINI_E2E_BLOCKED / MISSIONRUNTIME_WRITE_PENDING`

## Objetivo

Disponibilizar no Codex Desktop local uma superfície de colaboração com o Gemini Web, reutilizando o broker MCF e a Playwright Extension Bridge existentes. O plugin não cria outro navegador, perfil, broker, permission engine, MissionRuntime ou ledger.

## Arquitetura

`Codex local → MCF Gemini Collaborator → MCP stdio → launcher privado → mcf-gemini-broker → MBC/Playwright Extension Bridge → conversa Gemini vinculada`

O broker continua responsável por validar conta/conversa, reservar `messageId`, bloquear concorrência, enviar a mensagem, correlacionar a resposta e persistir o recibo. O MissionRuntime continua responsável por missão, fases, dependências, permissões, leases, aprovações, eventos e handoffs.

## Conteúdo do pacote

`plugins/mcf-gemini-collaborator/` contém:
- manifesto do plugin e metadados OpenAI/Codex;
- configuração MCP stdio para iniciar o broker existente;
- launcher que valida caminho, arquivo regular, proprietário, diretório privado e ausência de symlink;
- allowlist mínima de variáveis de ambiente;
- Skill `mcf-gemini-web-collaboration`;
- README e documentação técnica;
- testes automatizados do launcher.

A marketplace local está em `.agents/plugins/marketplace.json`. O catálogo de skills executáveis do MissionRuntime não foi alterado, porque este plugin local ainda não é um adapter executável do MissionRuntime.

## Instalação local confirmada

- Marketplace: `mcf-local`
- Plugin: `mcf-gemini-collaborator@mcf-local`
- Versão: `0.1.0`
- Estado em `codex plugin list`: `installed, enabled`
- Caminho instalado: `~/.codex/plugins/cache/mcf-local/mcf-gemini-collaborator/0.1.0`

A instalação local é para Codex Desktop/CLI no computador que tem o broker. Não é uma instalação disponível no ChatGPT Web/celular nem uma publicação remota do plugin. O MCP usa stdio local e não abre uma porta HTTP.

## Evidências de validação

1. **JSON/manifests:** 5 arquivos JSON parseados; contrato MCP limitado ao único servidor local `mcf-gemini-broker`.
2. **Testes unitários:** 5/5 PASS (`node --test scripts/launcher.test.cjs`).
3. **MCP no pacote instalado:** inicialização JSON-RPC PASS; `tools/list` PASS; ferramentas observadas: `gemini_session_status`, `gemini_send_message`, `gemini_read_reply`, `gemini_receipt`.
4. **Leitura de recibo:** MCP retornou o recibo histórico `MCF-GEMINI-WEB-CONNECTION-001-TEST-001` com estado `RECONCILED_NOT_OBSERVED_IN_BOUND_THREAD`. O recibo não foi reutilizado para envio.
5. **Instalação:** Codex CLI confirmou `installed, enabled`, versão `0.1.0`.

## Bloqueio E2E Gemini — 2026-11-28

A inspeção somente de leitura da Bridge MBC encontrou uma missão local ativa, porém nenhuma aba `gemini.google.com` na listagem de abas atualmente exposta. A chamada `gemini_session_status` do broker terminou com `TARGET_NOT_FOUND`.

Consequências:
- nenhuma mensagem nova foi enviada;
- nenhuma aba, conta ou conversa foi trocada automaticamente;
- o perfil autenticado e os cookies não foram alterados;
- a comunicação bidirecional real continua `BLOCKED`;
- não declarar `Gemini E2E PASS` até a conversa fixada reaparecer e o fluxo mensagem → resposta vinculada → recibo ser comprovado.

## Limites da versão 0.1.0

O plugin expõe somente o contrato atual do broker: estado da sessão, envio textual controlado, leitura de resposta vinculada e recibo. Não oferece controle genérico de menus/botões, navegação para outras conversas, anexos/upload ou avaliação arbitrária de JavaScript. Essas capacidades precisam de contratos semânticos, alvo único, pós-condições e testes próprios antes de serem adicionadas.

O PR MCF #566 permanece draft e adiciona apenas leitura ao MissionRuntime. Envio de escrita através de `ExternalActionDispatcher`, `EvidenceValidator` e `ExternalActionLedger` canônicos não está qualificado. Logo, esta instalação não deve afirmar que criou ou persistiu uma missão/handoff no runtime central. Não há merge, deploy ou listener público.

## Próximos gates

1. Reconciliar a conversa Gemini fixada e restabelecer a Bridge sem alterar perfil/sessão.
2. Executar teste controlado com ID novo, recibo, leitura da resposta e deduplicação.
3. Integrar escrita no MissionRuntime somente com HDF/PermissionEngine, ExternalActionDispatcher, EvidenceValidator, ledger canônico, revisão independente e gates MCF.
4. Acrescentar controles UI e anexos somente como capacidades separadas, limitadas e verificáveis.
5. Avaliar integração remota separadamente; não expor o broker local em rede pública.

## Rollback local

1. Desinstalar `mcf-gemini-collaborator@mcf-local` com `codex plugin remove`.
2. Remover a marketplace local `mcf-local` com `codex plugin marketplace remove mcf-local`.
3. Preservar o broker e o ledger originais: o plugin não deve apagá-los nem alterar seus serviços.
