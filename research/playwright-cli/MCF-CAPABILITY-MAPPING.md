# MCF x Playwright CLI — Mapeamento (2026-11-08)

Fonte: pacote oficial npm @playwright/cli@0.1.23; SKILL.md + 10 guias em references/.
Coleta complementar: 23 páginas de https://playwright.dev/agent-cli/.
O pacote foi preparado apenas no staging local, sem instalação nos agentes.

| Capacidade | Guia upstream | Bridge atual | Gate MCF |
|---|---|---|---|
| Snapshots e atributos | SKILL.md, element-attributes.md | bridge_snapshot e bridge_text somente leitura | Sessão identificada, receipt validado |
| Navegação, clique e preenchimento | SKILL.md | Sem ações de escrita | HUMAN_GATE vinculado a ação e destino |
| Sessões, abas e attach | session-management.md | Discovery por instância | Ownership e isolamento |
| Cookies e autenticação | storage-state.md | Segredos não expostos | Vault, consentimento e não registrar segredos |
| Testes e geração | playwright-tests.md, test-generation.md | Indisponível | Ambiente de teste isolado |
| Mock de rede | request-mocking.md | Indisponível | Proibir alterações em sessão real |
| Código arbitrário | running-code.md | Indisponível | Proibido por padrão |
| Tracing e vídeo | tracing.md, video-recording.md | Snapshot textual | Redação e retenção de evidências |
| Artefatos de PR | pr-attachments.md | Indisponível | Ledger e trilha auditável |

Implementado: bridge_capabilities detecta skill oficial em staging sem executá-la.
A skill upstream e referências foram copiadas para upstream-skill/ com SHA-256.
A inspeção de manifesto Playwright MCP passa por AdapterRegistry, PermissionEngine,
ExternalActionDispatcher e EvidenceValidator; navegação governada NÃO está ativada.

Para navegação futura: identidade e propriedade de sessão, HUMAN_GATE verificável,
autorização exata de provider/operação/recurso, reserva idempotente em ledger,
evidência pós-ação assinada, reconciliação de timeout e teste de isolamento.

Não houve reinício de serviço ou mudança de sessão do Cockpit.
