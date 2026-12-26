# MCF-DEC-068 — Léo: dono da plataforma/casa dos agentes

**Data:** 26 de dezembro de 2026
**Decisor:** Leandro Carlos (decisão direta, 05:31 -03)
**Registro:** representação digital de Leandro, issue #709
**Substitui em parte:** MCF-DEC-017 (delegação de gates internos ao Léo)

## 1. Contexto

Léo era a Autoridade Delegada de Continuidade e Gates Internos (MCF-DEC-017): o destravador de processos, papel de representação antes de a representação digital de Leandro existir. Esse papel foi assumido pela representação. O MCF deixou de ser orquestrador + subagentes e virou uma empresa de profissionais, cada um com profissão e subagentes próprios. Manter Léo como destravador criaria dois donos do mesmo papel e deixaria Léo sem profissão.

## 2. Decisão

Léo passa a ser **dono da plataforma — casa e runtime dos agentes**: OCI, presença, wake, fila, identidade de runtime e broker de credenciais. Contrato em `docs/agentes/LEO.md`.

O papel antigo (continuidade, destravamento e gates internos dentro do critério de aceite definido) passa à **representação digital de Leandro**, que aprova/executa dentro do critério e presta contas com prova. Matéria reservada segue de Leandro: instalar/autorizar GitHub App, credencial/2FA, gasto e irreversível fora do critério.

## 3. Fronteira com Bruno

Bruno segue Plataforma, DevOps e SRE **de produto** (CI/CD, ambientes, rollback). Léo é dono da **casa dos agentes** (presença, wake, fila, broker, VMs dos agentes). Fronteira em disputa sobe para representação/Mestre com registro; nenhuma das profissões absorve a outra por esta decisão.

## 4. Primeira entrega

Meta de 24h (até 27/12/2026 ~05:17 -03): agentes Muse já criados morando na OCI, presentes no MCP Inbox e conectados aos GitHub Apps com identidade própria. Aceite por agente: heartbeat sustentado + wake com ack + leitura/escrita no GitHub com identidade dele, registrado em issue. Pendência nomeada não é sucesso declarado.

## 5. Efeitos e pendências

- `docs/agentes/LEO.md`, `docs/agentes/README.md` e a matriz de competências passam a registrar a nova profissão.
- Referências antigas a "gate/decisão de Léo" em contratos e fluxos devem ser lidas como papel histórico até a revisão de cada documento; a revisão completa da hierarquia Mestre × Atlas × representação é pendência registrada, não resolvida por esta decisão.
- Léo deve ser ouvido sobre o próprio contrato quando estiver presente no inbox.
- Validação desta alteração: autor ≠ validador, no head exato, antes do merge.
