# Missão #661 — Corrigir camada clássica do Agente Dominante

- **Issue:** https://github.com/leon337/multiagent-collaboration-framework/issues/661
- **Bastão:** Leandro, 2026-12-19 23:31 -03 — "Corrige a camada clássica agora (recomendado)"
- **Estado:** EM EXECUÇÃO (onboarding concluído antes de codar)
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
- [ ] E2E real texto não-vazio
- [ ] Fallback provado (modelo morto na frente, em teste)
- [ ] Erro honesto provado
- [ ] Live saudável pós-restart
- [ ] Testes automáticos + regressão verdes
- [ ] Rollback documentado/testável

## Rollback
Backup datado pré-edição de `app.py`/settings; restaurar + `systemctl --user restart agente-dominante.service`. Pasta do agente versionada localmente se não for repo git; sem repo público sem gate.

## Registro de execução
- 2026-12-19 23:31: onboarding (issue #661 + este snapshot + CHANGELOG); oráculo Kaggle e probe de catálogo disparados em paralelo.
