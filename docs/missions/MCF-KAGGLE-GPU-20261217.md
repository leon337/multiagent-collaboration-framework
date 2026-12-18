# Kaggle como ambiente de GPU gratuito operável por agente — MCF-20261217-KAGGLE-GPU

Snapshot: 2026-12-17
Mission: #625
Operador: Atlas (`atlas-mcf[bot]`), por delegação de Leandro
Revisor independente: a designar (autor ≠ validador; aceite técnico já medido, decisão de uso é de Leandro)

## Objetivo

Qualificar o Kaggle como ambiente de GPU gratuito operável por agente, API-first via CLI oficial, para tarefas pesadas do MCF sem pesar no `leo-N43SM` (15 GB RAM, no limite): transcrição Whisper, embeddings/backfill do MESTRE e modelos abertos.

Origem: Short visto por Leandro em 2026-12-15 prometendo "300 GB de memória e sessões de 9h" — números da sessão TPU (host de 330 GB RAM, até 9h), não da sessão GPU. A sessão útil para modelos abertos é a GPU (CUDA); TPU exige JAX/TensorFlow/XLA e verificação de identidade, fora de escopo.

Registro cobrado por Leandro em 2026-12-17 21:29 -03 ("Você já registrou essa missão no MCF?") — até então o estado vivia só em conversa/memória local, contra a metodologia. Esta issue + snapshot corrigem isso retroativamente, com o histórico factual completo.

## Estado verificado (2026-12-17)

- Mapa da interface e desenho do agente operador em `workspace/kaggle-teste/AGENTE-KAGGLE.md` (fora do repo, 250 linhas): recomendação API-first (`kernels push/status/output` com `kernel-metadata.json` privado/GPU/internet), UI do Brave autenticado só para verificação/cota/inspeção, Playwright isolado descartado por não ter a sessão de Leandro.
- CLI oficial 2.2.5 no `leo-N43SM` (venv `~/.local/share/kaggle-cli-venv`, symlink `~/.local/bin/kaggle`; precisou do pacote `six`, dependência faltante), logada como `leon337` via OAuth reaproveitando a sessão já autenticada no Brave. Credencial em arquivo restrito (600), nunca em chat/log.
- Notebook privado `leon337/atlas-kaggle-teste`, pasta `~/Projetos/kaggle-teste/` no `leo-N43SM`.
- **v1 (2026-12-15): CPU-only, falhou na célula 1** (`nvidia-smi` ausente; 4 CPUs, 31,3 GB RAM). Causa: GPU + internet só liberam com celular verificado. Célula corrigida para degradar com diagnóstico.
- **Verificação de celular concluída em 2026-12-17 à noite pelo próprio Leandro** (número final 7405; Settings = Verified). Atlas tentou entrar o número via GUI/cliques sintéticos no Brave e errou no caminho; Leandro finalizou digitando. Correção dele registrada — autoria da etapa é dele.
- **v2/v3/v4 (2026-12-17 ~21:22–21:27): hardware provado** — 2× Tesla T4, 15.360 MiB VRAM cada, 31,3 GB RAM, 4 CPUs, disco salvo ~20,9 GB livres, driver 580.178.04, CUDA 13.0, PyTorch 2.11.0+cu130, benchmark ~23 TFLOPS fp16 (20× matmul 8192×8192 em ~0,93 s, 1 GPU), internet ok. Whisper quebrou em três incompatibilidades distintas de ambiente, nenhuma da conta:
  1. faster-whisper × PyAV novo: `open() got an unexpected keyword argument 'metadata_errors'`;
  2. pin `av==12.3.0`: sem wheel cp313, pip tentou compilar do fonte e quebrou;
  3. decodificação via soundfile+numpy ok, mas CTranslate2 exige `libcublas.so.12` contra o CUDA 13 do ambiente.
- **v5 COMPLETA (2026-12-17 ~21:29)**: openai-whisper sobre PyTorch cu130 (sem biblioteca nativa externa) transcreveu áudio de 11 s em 5,3 s; embeddings (all-MiniLM-L6-v2, 384-dim) a **1.722 textos/s** — os ~6.000 trechos do MESTRE em ~3 s.

## Aceite mensurável

- [x] Missão registrada: issue #625 + este snapshot em PR (branch própria, sem merge sem gate R2).
- [x] Hardware real medido dentro do kernel (não pelo Short): 2× T4 15 GB, 31,3 GB RAM, 4 CPUs, ~23 TFLOPS fp16.
- [x] Notebook completo verde: hardware + benchmark + Whisper (11 s em 5,3 s) + embeddings (1.722 textos/s), números neste snapshot.
- [ ] Decisão de uso no MCF registrada por Leandro: quais tarefas migram (candidatas: backfill de embeddings do MESTRE, transcrição em lote), rotina e orçamento de cota.
- [ ] Revisor independente confere as evidências (logs em `~/Projetos/kaggle-teste/saida*/` no `leo-N43SM`).
- [x] CHANGELOG atualizado neste PR. `REGISTRO.md` não se aplica: é inventário de identidades de agentes, e esta missão não cria identidade.

## Fora de escopo

- Verificação de identidade Persona e sessão TPU (330 GB/9h do Short).
- Competições, submissões, datasets/modelos públicos, qualquer publicação na conta.
- Worker permanente/server farming: notebook é sessão temporária (até 12h GPU, ~30 h/semana), não VM.

## Guardrails

- Nada público, submeter ou apagar na conta sem aprovação expressa de Leandro.
- Cota de GPU como recurso escasso: medir antes, rodar em lote, registrar consumo por missão.
- Segredos fora de chat, log e notebook; dados pessoais/MCF não sobem sem decisão de Leandro.
- Sessões autenticadas primeiro (regra de Leandro, 2026-12-15); verificação humana é sempre passo dele.
- Retry inteligente, nunca loop cego: cada reenvio v1→v5 veio de diagnóstico pelo log, com mudança de estratégia.
- Merge em `main` é R2 de Leandro (DEC-067).

## Estado por perna (2026-12-17)

| Perna | Estado | Evidência |
|---|---|---|
| Mapa/desenho do agente | concluído | `AGENTE-KAGGLE.md` (API-first, 5 playbooks, guardrails) |
| CLI + login | concluído | CLI 2.2.5, `leon337`, sessão do Brave reaproveitada |
| Verificação de celular | concluída por Leandro | Settings = Verified, final 7405 |
| Qualificação GPU | concluída | v5 COMPLETA: T4 x2, ~23 TFLOPS, Whisper 11 s→5,3 s, embeddings 1.722/s |
| Missão/snapshot/CHANGELOG | em PR | issue #625, branch `docs/missao-kaggle-gpu`, merge = gate R2 |
| Decisão de uso no MCF | pendente | decisão de Leandro |
| Identidade Persona/TPU | fora de escopo | não iniciado |

## Regra de atualização

Toda conclusão desta missão atualiza, no mesmo PR ou em PR imediato: este documento, `CHANGELOG.md` e a issue #625. Nada de estado só em conversa.
