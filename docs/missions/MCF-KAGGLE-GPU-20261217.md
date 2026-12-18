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
| Identidade Persona | concluída por Leandro (2026-12-18) | Persona verified; TPU segue fora de escopo |
| Benchmarks/Tasks (cota AI) | provado (2026-12-18) | task mínima `atlas-minima-20261218`, ver seção abaixo |

## Regra de atualização

Toda conclusão desta missão atualiza, no mesmo PR ou em PR imediato: este documento, `CHANGELOG.md` e a issue #625. Nada de estado só em conversa.

## Prova vLLM + modelo de código 32B (2026-12-17 noite, aprovação Leandro 21:54, refino 21:55)

Objetivo real: modelo aberto avançado no Kaggle conectado ao DeepSeek Harness p/ revisão de código.

**Resultado: VIÁVEL, com ressalva de velocidade.**
- Notebook privado `leon337/atlas-kaggle-vllm`, 2× Tesla T4 (sm75), internet.
- Modelo: **Qwen2.5-Coder-32B-Instruct-AWQ**, vLLM 0.35.0, tensor-parallel 2, dtype float16, max_model_len 8192, enforce_eager.
- Instalação: 291s. **Armadilha:** `pip install vllm` sozinho mantém torch 2.11 do Kaggle e quebra no import (`_chunk_or_narrow_cat`); vLLM 0.35 pin `torch==2.14.0` — instalar os dois juntos resolve. `python -m venv` falha no Kaggle (ensurepip).
- Carga do modelo (download+load até endpoint pronto): **320s**. VRAM: **12.545 MiB em cada T4** (de 15.360).
- Endpoint OpenAI-compatível local provado: `POST /v1/chat/completions` 200; sem chave **401** (`--api-key` aleatória gerada na sessão, nunca logada).
- Revisão de código pt-BR correta (bug soma/subtração identificado). 136 tokens em 33,5s = **4,1 tok/s** (1ª requisição, enforce_eager, AWQ em Turing sem Marlin) — lento p/ interativo, utilizável p/ revisão em lote; otimizações a testar: sem enforce_eager (CUDA graphs), modelo 14B, requisições aquecidas.
- Túnel: cloudflared quick tunnel subiu (`TUNNEL_UP True`), mas DNS do `*.trycloudflare.com` não resolveu de dentro do Kaggle; teste externo não concluído. Arquitetura p/ Harness: notebook sobe vLLM com api-key + túnel autenticado, Harness aponta base_url do túnel; riscos: URL efêmera muda a cada sessão, sessão Kaggle morre por ociosidade/limite 12h, quick tunnel sem SLA, chave precisa trafegar p/ o Harness por canal seguro, nunca expor sem auth. Sessão encerrada ao fim da prova (kernel ERROR no passo do DNS, processo morto com a sessão).
- Cota GPU: 0,06h → **0,35h de 30h** (3 execuções, incl. 2 falhas de instalação diagnosticadas).

Teto: 32B AWQ é o maior prático nas 2×T4 (12,5/15,4 GiB por GPU com KV cache 8k). Acima disso, só com quantização mais agressiva ou contexto menor.

## Atualização 2026-12-18 — Benchmarks/Tasks, cota AI e verificações

- **Cota AI (Model Proxy)**: inferência de modelos no Kaggle Benchmarks/Tasks com tetos simultâneos **US$10/dia e US$100/mês** (não é saldo bancário nem API geral fora de Benchmarks; GPU segue cota separada em horas). Task = teste individual em Python; Benchmark = coleção de tasks com leaderboard.
- **Verificação de identidade (Persona) concluída pelo próprio Leandro** em 2026-12-18, após o push da task mínima ser recusado (contas criadas depois de 15/12/2025 exigem telefone + identidade). A seção de telefone apareceu como não verificada após a Persona; **Leandro reverificou o telefone ele mesmo** (verificar novamente, caixa de verificação humana, número, verificar) e confirmou tudo ok.
- **Chamada mínima provada**: task privada `atlas-minima-20261218` (2+2) executada 1× em `gemini-3.5-flash-lite`, status Completed, resposta literal **"4"**, aprovada. Cota antes/depois: Daily US$0,00/US$10, Monthly US$0,00/US$100 — custo exibido **US$0,00** (abaixo da precisão de centavos). Reposição exibida: diária 19/12/2026, mensal 17/01/2027. Transparência: a criação executou validação automática no modelo padrão, também US$0,00 exibido.
