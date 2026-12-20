# Missão #661 — Corrigir camada clássica do Agente Dominante

- **Issue:** https://github.com/leon337/multiagent-collaboration-framework/issues/661
- **Bastão:** Leandro, 2026-12-19 23:31 -03 — "Corrige a camada clássica agora (recomendado)"
- **Estado:** IMPLEMENTADO E PROVADO (aguardando revisão R1 independente; merge = gate R2)
- **Risco:** R1 (branch/PR + revisão independente); restart local do `agente-dominante.service`

## Objetivo
Camada clássica (`~/Aplicativos/Agente-Dominante/app.py`, `/api/chat`, NVIDIA `integrate.api.nvidia.com`) respondendo texto não-vazio em E2E real, fallback em cadeia provado, erro honesto provado, Live (Gemini 3.8 Live, `live_bridge.py`) intocada e saudável, rollback documentado/testável.

## Evidência prévia (auditoria somente leitura 2026-12-19)
| Modelo | Resultado |
|---|---|
| openai/gpt-oss-20b | 410 Gone |
| meta/muse-glimmer-30b | 410 Gone |
| google/gemma-4-31b-it | 410 Gone |
| deepseek-ai/deepseek-v4.1-flash | 410 Gone |
| nvidia/nemotron-3.5-bolt-e4b | timeout >22s |
| nvidia/nemotron-3.5-lightning-30b-a3b | 200 vazio (finish=length; reasoning consome max_tokens=950) |

Fallback par fixo `app.py:272-275`; timeout httpx 22s `app.py:286`; erro só `last_error` `app.py:331`. Chave NVIDIA válida.

## Escopo P0
1. Revalidar catálogo NVIDIA ao vivo; padrão rápido com texto não-vazio
2. Remover/substituir os 4 modelos 410
3. Fallback em cadeia (lista inteira), timeout curto/tentativa, circuit breaker p/ 410
4. Erro honesto: tentativas com modelo/status/tempo
5. Orçamento de raciocínio sem resposta vazia

P1 se couber sem risco: log estruturado por requisição.

## Fora de escopo
DSH/9router, redesenho UI, persona/memórias, camada Live.

## Aceite
- [x] E2E real texto não-vazio
- [x] Fallback provado (modelo morto na frente, em teste)
- [x] Erro honesto provado
- [x] Live saudável pós-restart
- [x] Testes automáticos + regressão verdes
- [x] Rollback documentado/testável

## Rollback
Backup datado pré-edição de `app.py`/settings; restaurar + `systemctl --user restart agente-dominante.service`. Pasta do agente versionada localmente se não for repo git; sem repo público sem gate.

## Registro de execução
- 2026-12-19 23:31: onboarding (issue #661 + este snapshot + CHANGELOG); oráculo Kaggle e probe de catálogo disparados em paralelo.

## Resultado (2026-12-19 noite)
- **Oráculo Kaggle:** GPT 6.3 Astra (`gpt-6.3-astra`), task `agente-dominante-nvidia-fallback-oraculo-20261219` v1, custo total US$0,48 (execução US$0,44 + validação US$0,04). Desenho adotado com correções da revisão crítica (404/400 de modelo = próximo da cadeia, não fatal; sucesso nunca descartado por deadline; read timeout não estrangula geração em streaming).
- **Catálogo revalidado ao vivo:** 33 modelos; padrão novo `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` + `enable_thinking=false` (0,70–0,99s, TTFT 0,60s). Cadeia: nano-omni → lightning-30b-a3b → qwen4-35b-a3b → laguna-xs-2.1 → super-vl-120b-a12b → inkling-2-mini.
- **Código** (`~/Aplicativos/Agente-Dominante/app.py`, commit local `50e29fa`, pasta não era repo git — versionada localmente sem remote, `.gitignore` exclui segredos/DB/backups): MODELS nova, `NO_THINKING` em chat+diagnóstico, `model_chain()`, circuit breaker 410=24h/404=1h/429=60s, first-token 10s, max_tokens 1400, `attempts[]` em done/error, erro honesto com tentativas, log JSON por tentativa (P1 entregue). Settings `model` migrado de `openai/gpt-oss-20b` (morto) p/ nano-omni, com backup do DB.
- **Provas:** testes da cadeia 6/6 (`tools/test_classic_chain.py`); fallback forçado em teste: `gpt-oss-20b` 410 em 0,64s → nano-omni 200 em 0,74s, texto "Recife", `fallback=true`; erro honesto: 2×410 listados com tempos; **E2E real** pós-restart: resposta não-vazia em 2,17s pelo modelo padrão; regressão `test_reliability_suite` e `test_character_engine` verdes; `/health` ok; **Live intacta**: `/api/live/status` ready, gemini-3.8-live.
- **Rollback:** `cp app.py.bak-20261219-661 app.py` (+ `her.sqlite3.bak-20261219-661` se quiser o settings antigo) e `systemctl --user restart agente-dominante.service`.
- Nota: as provas via TestClient gravaram 2 mensagens de teste no histórico real (pergunta da capital + "oi" sem resposta).
- **Revisão R1 independente: APROVA com ressalvas não bloqueantes.** Follow-ups registrados: (a) sinalizar resposta parcial/truncada quando stream cai após tokens (pré-existente); (b) deadline global da cadeia + short-circuit 401/403; (c) testes de integração streaming parcial/timeout. Sem vazamento de segredo em log/erro; breaker em memória coerente com uvicorn 1 worker.
