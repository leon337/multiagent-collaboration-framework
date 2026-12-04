# CHECKLIST-LIVE — MCF Live Browser Agent (2026-12-04)

- [x] **F0.1** Estação autônoma na VM OCI validada (`cloud-doctor.sh` 7/7 PASS, independente do PC)
- [x] **F0.2** Leitura e escrita seguras validadas em todos os serviços (OCI, GitHub, Vercel, Supabase, Neon, Render, Gemini)
- [x] **F1.1** Repositório privado `leon337/mcf-live-browser-agent` criado e versionado
- [x] **F1.2** Schema de memória persistente e fila (`agent_memories`, `browser_tasks`, `browser_steps`) ativo no Neon Postgres
- [x] **F1.3** Agente 2 (Playwright Docker) publicado no Render com healthcheck e captura real de screenshots
- [x] **F1.4** Agente 1 (Gemini 3.8 Live + tokens efêmeros + function calling) publicado na Vercel
- [x] **F2.1** Modo híbrido ativado (PC Local Turbo como primário + Render Cloud como fallback 24/7)
- [x] **F2.2** Push-to-Talk (`Espaço`), Noise Gate ajustável e VAD de baixa sensibilidade (`START_SENSITIVITY_LOW`) em produção
- [x] **F2.3** Padronização documental e abertura da missão oficial no repositório público do MCF (via PR governado)
- [ ] **F3.1** Configurar túnel HTTPS com URL fixa (Cloudflare Named Tunnel ou Tailscale Funnel) para o motor Turbo
- [ ] **F3.2** Executar auditoria cruzada GitHub + MCF via MCF Cloud Radar antes de qualquer limpeza de serviços antigos
- [ ] **F3.3** Integrar trilha de auditoria e gate explícito (HUMAN_GATE) para ações mutáveis do Agente Navegador
