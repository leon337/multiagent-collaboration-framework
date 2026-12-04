# MCF-MISSION — Live Browser Agent Multiagente (2026-12-04)

- **ID da Missão:** `MCF-MISSION-LIVE-BROWSER-AGENT-20261204`
- **Status:** `IN_PROGRESS` (F0–F2 concluídas e validadas; F3 planejada)
- **Autoridade Humana:** LEANDRO
- **Orquestração / Handoff:** MESTRE & agentes autorizados do MCF
- **Repositório privado do código:** `leon337/mcf-live-browser-agent`
- **Documento do projeto:** [docs/projects/mcf-live-browser-agent/README.md](../../projects/mcf-live-browser-agent/README.md)

## 1. Objetivo

Entregar, validar e evoluir de forma governada um sistema multiagente real integrado à stack em nuvem do ecossistema MCF (**OCI + GitHub + Neon + Render + Vercel + Supabase + Gemini 3.8 Live**), onde:
1. O **Agente 1 (Voz Live)** conversa em tempo real com LEANDRO e aciona ferramentas sem bloquear a conversa.
2. O **Agente 2 (Browser-Use)** opera um navegador próprio (Playwright), captura prints passo a passo e retorna resumos estruturados.
3. A **Memória Persistente** no Neon Postgres preserva fatos, preferências e histórico entre sessões.

## 2. Regras de governança (HUMAN_GATE)

- Nenhuma exclusão de serviços em produção (Render, Vercel, Supabase, Neon ou OCI) sem auditoria prévia cruzada com GitHub + MCF e confirmação explícita de LEANDRO.
- Nenhuma credencial, token ou segredo em repositórios públicos, logs ou prompts.
- Proteger a RAM da VM OCI `VM.Standard.E2.1.Micro` (~945 MB): não hospedar Chromium residente na VM de controle.

## 3. Evidências já verificadas (2026-12-03 a 2026-12-04)

- **F0 — Infraestrutura autônoma 24/7:** `cloud-doctor.sh` validado com **7/7 PASS** na VM OCI (OCI Instance Principal, GitHub, Vercel, Supabase, Neon, Render, Gemini CLI) + testes de leitura e escrita seguros em todos os provedores.
- **F1 — MVP Multiagente em produção:**
  - Backend Docker Playwright no Render online (`/health` `HTTP 200`, `neon-connected`).
  - Memória persistente gravada e recarregada automaticamente na sessão `gemini-3.8-live`.
  - Tarefas reais executadas com sucesso (captura de print JPEG + extração de conteúdo via visão/DOM).
- **F2 — Desempenho Híbrido & Controle de Áudio:**
  - Modo híbrido ativo (motor local Turbo com Chrome pré-aquecido + fallback automático 24/7 para o Render), reduzindo navegação no GitHub de `123s` (Render Free 0.1 vCPU) para `6,84s` (~18x mais rápido).
  - Controle de ruído ambiental implementado: **Push-to-Talk (tecla Espaço / botão)** como padrão, **Noise Gate** ajustável, `START_SENSITIVITY_LOW` e proteção contra interrupção por ruído (`NO_INTERRUPTION`).

## 4. Próximas etapas (F3 — Endurecimento e Integração MCF)

1. **Túnel HTTPS fixo para o modo Turbo:** migrar de URL temporária para Cloudflare Named Tunnel (domínio fixo) ou Tailscale Funnel autenticado.
2. **Auditoria controlada pré-limpeza:** usar o **MCF Cloud Radar** (`leon337/mcf-cloud-radar`) para cruzar GitHub ↔ Render ↔ Vercel ↔ Supabase antes de propor qualquer remoção de serviços obsoletos.
3. **Integração de governança:** expor logs de auditoria e trilha de aprovação HUMAN_GATE para ações autenticadas ou mutações externas.
