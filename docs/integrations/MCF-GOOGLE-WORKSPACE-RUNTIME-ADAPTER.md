# MCF Google Workspace — Adapter governado do runtime (MVP)

Status: **IMPLEMENTED_IN_BRANCH / PILOT_DISABLED_BY_DEFAULT**. Missão `MCF-CAPABILITY-AUTONOMY-001`.

## Objetivo

Permitir que agentes autorizados do MCF consultem a Google Bridge pelo fluxo **canônico**:

```text
MissionRuntimeService
  -> SkillExecutor -> PermissionEngine
  -> ExternalActionDispatcher -> ExternalActionLedger (reserva / auditoria)
  -> GoogleWorkspaceReadAdapter -> localhost:8755 -> MCF Google Bridge
  -> receipt assinado -> EvidenceValidator -> ledger e fase
```

**Não equivale a capacidade de escrita, integração automática em produção pública, nem autonomia de login.**

## Capability contract

| Componente | Valor |
|---|---|
| Skill | `MCF-GOOGLE-WORKSPACE-READ` |
| Permission profile | `READ_ONLY` |
| Proprietários | `Mestre`, `Miriam` |
| Provider | `google-bridge` |
| Resource | `google-workspace` |
| Adapter | `google-workspace-read-v1` |
| Operações | `get-status`, `search-gmail`, `search-drive`, `list-calendar` |
| Transport | HTTP JSON local com Bearer; **não** MCP Streamable HTTP |
| Conta | Conta OAuth já consentida no serviço Google Bridge instalado |
| Desativação padrão | `MCF_GOOGLE_BRIDGE_ENABLED=false` |

O `SkillExecutor` registra o contrato acima, valida o agente, autoriza a operação, reserva execução no ledger e valida o receipt assinado antes de marcar sucesso. Falhas de rede, autorização ou resposta colocam a missão em recuperação conforme os contratos existentes do MCF.

### Mapeamento de operações

| Operação da missão | Operação Bridge | Inputs |
|---|---|---|
| `get-status` | `google.status` | nenhum |
| `search-gmail` | `google.gmail.search` | `query` obrigatória (até 200 caracteres), `limit` 1–25 |
| `search-drive` | `google.drive.search` | `query` obrigatória (sintaxe Google Drive), `limit` 1–25 |
| `list-calendar` | `google.calendar.events` | `limit` 1–25 |

`idempotency_key` opcional segue a política de reserva do ledger central. Campos extras, operações de escrita e mudança de resource são recusados antes do dispatcher. O adaptador também rejeita diretamente requisições fora de escopo.

## Privacidade e receipts

O JSON do Google é processado **apenas em memória** no adaptador. O receipt assinado persiste somente:
- identificação de skill, agente, missão, fase e versão esperada;
- ID do adaptador, operação Bridge e trace UUID;
- sinalizador `readOnly`, número de itens e readiness booleana em `get-status`;
- `requestBinding` HMAC-SHA256 calculado sobre operação, consulta e limite com a chave de recibos do runtime.

**Não persistir** texto de busca, ID de e-mail, thread ID, nome de arquivo, agenda, evento, conteúdo de mensagem, token ou detalhes pessoais do Google na trilha canônica. O HMAC impede verificações triviais de consultas a partir de dicionários públicos, mas é derivado do segredo de recibos: restringir acesso ao segredo e ao banco.

Trade-off do MVP: agentes recebem **contagens e resultados de status**, não as mensagens ou o conteúdo dos arquivos. Um canal de dados confidencial e efêmero, com políticas de retenção e autorização próprias, será necessário numa fase posterior para análises sem perder privacidade.

## Configuração — apenas piloto local

| Variável | Padrão | Política |
|---|---|---|
| `MCF_GOOGLE_BRIDGE_ENABLED` | `false` | fail-closed; não habilitar em produção neste MVP |
| `MCF_GOOGLE_BRIDGE_URL` | `http://127.0.0.1:8755` | somente origem HTTP exata em loopback, sem redirects |
| `MCF_GOOGLE_BRIDGE_TOKEN_FILE` | `~/.config/mcf-google-bridge/http-token` | arquivo local 0600, sem symlink |
| `MCF_GOOGLE_BRIDGE_TIMEOUT_MS` | `7500` | entre 500 e 15000 ms |

A habilitação não copia credenciais: o runtime lê apenas o Bearer local da Bridge. O serviço Google Bridge continua responsável pelo token OAuth. O Node runtime deve estar **no mesmo host** do servidor Google Bridge; uma API implantada remotamente não alcança 127.0.0.1 do computador do usuário.

A configuração rejeita ativação em `NODE_ENV=production` até decisão futura específica de segurança. Não abrir a porta na rede/Tailscale nem criar roteamento remoto implícito.

## Verificação

```bash
cd apps/rede-social-agentes
pnpm install --offline --frozen-lockfile
pnpm --filter @rsa/server typecheck
pnpm --filter @rsa/server exec vitest run src/mcf-runtime/google-workspace-read.e2e.test.ts src/mcf-runtime/google-workspace-read.boundary.test.ts
# Opcional, apenas no computador com Google Bridge já consentida:
MCF_GOOGLE_BRIDGE_LIVE_SMOKE=1 pnpm --filter @rsa/server exec vitest run src/mcf-runtime/google-workspace-read.live.test.ts
```

A suíte E2E usa HTTP mock e ledger em memória, validando autorização, despacho, recibo, recuperação e ausência de payload sensível. O smoke real usa o serviço local real, mas também o ledger em memória: **não é teste de persistência real PostgreSQL**. O banco do usuário e o serviço implantado não precisam ser alterados para estes testes.

## Limitações e próximas fases

1. Integrar canal efêmero para resultados confidenciais, com vínculo a identidade de conta/agent e retenção curta.
2. Executar E2E com banco isolado real, reconciliação de falhas e avaliação de custo.
3. Acrescentar operações reversíveis de escrita somente depois de novo consentimento OAuth, perfil SCOPED_WRITE, HDF, idempotência e HUMAN_GATE.
4. Revisar gateway de acesso entre runtimes remotos; localhost do notebook não pode ser usado diretamente por servidores na nuvem.
5. Validar conexão Gemini API e ADC separadamente; não atribuir modelos/quotas não comprovados.

Nenhum merge, deploy, ação externa de escrita ou alteração de IAM é autorizado por este documento.
