# Missão MCF-CAPABILITY-AUTONOMY-001 — Plano técnico

**Autoridade humana:** LEANDRO. **Orquestração:** MESTRE. **Base:** `main@b88ccda900a477fd5490a8897bd663069354f6cd`. **Branch:** `mission/mcf-capability-autonomy-001`.

## Problema e escopo

A Google Bridge já oferece operações Workspace via MCP e HTTP local, mas o `McfRuntimeModule` não a registra, e nenhuma skill do runtime pode chamá-la pelo fluxo de permissão, dispatcher, ledger e validação de evidências.

**MVP:** integrar exclusivamente leituras controladas de Gmail, Drive e Calendar, além de status, preservando a Bridge local e seus segredos. Arquivos, mensagens e descrições de eventos nunca entram na evidência durável.

**Fora do escopo:** enviar e-mail, criar/editar/excluir arquivo ou evento, ativar APIs de cobrança, criar IAM, implementar canal público remoto, habilitar Gemini, registrar credenciais em Git, merge e deploy.

## Papéis necessários

- **MESTRE:** coordenação e orquestração técnica deste recorte.
- **Sofia (arquitetura), Rafael (engenharia), Renato (QA), Emily (auditoria):** funções necessárias na governança e revisão; **não alegar sessões desses agentes sem recibos de execução reais**.
- **LEANDRO:** decisão humana final e gates de produção.

## Requisitos e riscos

- Negar por padrão: flag desabilitada; proibir ativação em ambiente de produção neste MVP.
- Controle exato: skill, provider, resource, agente e operação permitida.
- Privacidade: nenhum conteúdo Google persistido no ledger; HMAC de consulta no recibo.
- Auditoria: receipt assinado vinculado a agente, missão, fase, versão e trace_id.
- Rede: HTTP loopback fixo, Bearer 0600, sem redirects, timeout e limite de resposta.
- Confiabilidade: sem retries cegos; falha segura e reconciliação conduzida pelo runtime.
- E2E: simulador com HTTP/ledger in-memory; smoke live opcional read-only.

## Critérios de aceite

1. Skill registrada e executável, adaptador inscrito no `AdapterRegistry`.
2. `PermissionEngine` bloqueia cross-skill, operações de escrita, agentes não proprietários e expansão de parâmetros.
3. `ExternalActionDispatcher` reserva, executa, persiste e valida evidência no fluxo governado.
4. Nenhuma string pessoal do Google em receipt ou logs do teste.
5. Falha de autorização/ponte/rede retorna estado RECOVERING sem receipt falso.
6. Build, typecheck, lint e testes de regressão relevantes passam.
7. Worktree e branch isoladas, sem merge nem deploy de produção.

## Gates

- **G0:** leitura de fontes do MCF e base GitHub verificadas.
- **G1:** implementação segura no branch isolado e testes locais.
- **G2:** revisão independente, CI e evidências na PR draft.
- **G3:** merge ou deploy somente mediante nova autorização explícita, não concedida nesta missão.
