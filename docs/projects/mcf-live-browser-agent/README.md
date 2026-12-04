# MCF Live Browser Agent

> Projeto padronizado sob governança do **MCF (Multiagent Collaboration Framework)**.
> Autoridade humana final: **LEANDRO**. Código-fonte mantido em repositório privado (`leon337/mcf-live-browser-agent`).

## Visão geral

Sistema multiagente full-stack que combina conversação por voz/texto em tempo real (**Agente 1 — Gemini 3.8 Live**), navegação web autônoma com navegador próprio (**Agente 2 — Playwright Browser-Use**) e **memória persistente** em banco relacional gerenciado (**Neon Postgres**), sem sobrecarregar a VM OCI de controle.

## Arquitetura canônica

| Camada | Papel | Plataforma |
| --- | --- | --- |
| **Frontend & Agente 1 (Voz Live)** | Sessão WebSocket `BidiGenerateContentConstrained` com tokens efêmeros (`v1beta/auth_tokens`), *function calling*, Push-to-Talk (`Espaço`), Noise Gate local e visor ao vivo dos prints | **Vercel** |
| **Agente 2 (Browser-Use) — Primário Turbo** | Playwright + Chrome local pré-aquecido em memória (execução rápida ~3–7s por tarefa) | **Workstation local (opcional, via túnel HTTPS)** |
| **Agente 2 (Browser-Use) — Fallback 24/7** | Container Docker Playwright (`mcr.microsoft.com/playwright:v1.52.0-noble`) para operação contínua independente do PC | **Render** |
| **Memória Persistente & Fila** | Tabelas `agent_memories`, `browser_tasks` e `browser_steps` (prints JPEG + raciocínio) | **Neon Postgres** |
| **Estação de Controle 24/7** | Watchdog de ferramentas, auditoria de nuvens e validação independente (`cloud-doctor.sh` 7/7 PASS) | **OCI Always Free** |

## Governança e segurança

- **Zero segredos no Git:** nenhuma chave de API, senha, string de conexão ou URL de túnel privado é versionada neste repositório público.
- **Autenticação segura no navegador:** a `GEMINI_API_KEY` permanece exclusivamente no backend; o frontend recebe apenas tokens efêmeros de uso único (`uses: 1`).
- **Controle humano:** botão **STOP Navegador** imediato no painel, modo **Push-to-Talk** ativo por padrão e proibição de ações destrutivas ou exclusão de recursos sem aprovação explícita de LEANDRO.
- **Política de modelos:** segue [docs/operations/MCF-GOOGLE-MODEL-ROUTING.md](../../operations/MCF-GOOGLE-MODEL-ROUTING.md) (`gemini-3.8-live` para voz em tempo real; família Flash para visão/DOM do Agente 2).
