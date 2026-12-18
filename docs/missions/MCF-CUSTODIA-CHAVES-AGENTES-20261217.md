# Reconciliação e custódia das chaves dos agentes — MCF-20261217-CUSTODIA-CHAVES

Snapshot: 2026-12-17
Mission: #633
Operador: Atlas (`atlas-mcf[bot]`), por delegação de Leandro (pedido 2026-12-17 22:34 -03)
Revisor independente: a designar via levantamento do MESTRE (desenho + revisão de segurança; autor ≠ validador em R1)
Estado: **missão registrada, nenhum desenho aprovado, nenhuma chave movida/copiada/lida** (merge deste registro = gate R2 de Leandro)

## Por que o MCF existe — propósito que esta missão serve

Nas palavras de Leandro (2026-12-17): ele é o visionário/empreendedor, pensar e criar é com ele; o MCF foi criado para ser a **camada de força de trabalho e desenvolvimento** que tira os projetos da cabeça e do papel e os transforma em aplicações, aplicativos e serviços reais. O README deste repo define o MCF como framework de coordenação governada de agentes de IA, com papéis explícitos, seleção por competência, execução rastreável, handoffs, evidência verificável e gates de autoridade.

A custódia centralizada quebra esse propósito: agente sem a própria chave não é força de trabalho autônoma, é fachada operada pelo Atlas; e autoria no GitHub deixa de provar quem agiu, enfraquecendo rastreabilidade e gates.

## Objetivo

Desenhar e implementar um cofre de custódia no modelo corrigido por Leandro (2026-12-17 22:36): **Leandro dono** (ver, rotacionar, revogar) + **Atlas como representação virtual de Leandro dentro de todo o MCF**, com acesso de custódia/recuperação auditado — Leandro pode esquecer e sua capacidade de acompanhamento é menor; o Atlas guarda e lembra por ele — + **cada agente com acesso só à própria** chave/token, para publicar por si. O defeito a corrigir não é o Atlas guardar as chaves; é a falta de segregação de uso: agente publica como si, e Atlas só usa chave alheia como representação autorizada de Leandro, com registro — **sem impersonação silenciosa**.

## Contexto verificado (auditoria somente leitura, 2026-12-17)

- **30/30** GitHub Apps criados, instalados e com token de instalação provado ao vivo (29 agentes nomeados + Atlas).
- Atlas (`atlas-mcf`): instalado em todos os repos (134 acessíveis), permissões máximas, por decisão expressa de Leandro. Outros 29: só neste repo, permissão mínima por função (Contents write/read conforme papel).
- Chaves: 30 arquivos `.pem`, todos permissão **600**, fora de repo — mas **centralizadas no workspace do Atlas**. Nenhum valor foi lido/exposto na auditoria.
- Publicações reais como bot neste repo: Atlas 25, Mestre 5, Sofia 3, Leonardo 1, Carlos 1, Rafael 1. Emily, Léo, Renato e outros 22: **0** — 23 agentes sem publicação nenhuma.
- Helper `mcf-app-token` só conhece Sofia e Emily; caminho da chave da Emily quebrado no helper (chave em `.private/`, fora do caminho esperado; token dela funciona manualmente). Outros 28 agentes sem helper.
- Na prática, quem publica como bot hoje é o Atlas operando o token do agente; nenhum agente provou publicar sozinho com a própria chave.

## Alternativas a avaliar

Decisão final via levantamento do MESTRE (seleção de agentes para desenho e revisão de segurança), como nas missões #625/#627/#629. Recomendação inicial do Atlas, a validar: **alternativa 1 (token broker)**.

| # | Alternativa | Como funciona | Prós | Contras/riscos |
|---|---|---|---|---|
| 1 | **Token broker local** | Serviço no leo-N43SM guarda os `.pem`; agente se autentica (credencial própria por agente) e recebe token de instalação de curta duração (~1h), escopado ao repo/permissões do app. `.pem` nunca sai do cofre. | Agente nunca detém a chave longa; revogação imediata (desligar credencial do agente); auditoria natural por emissão; Leandro dono do serviço. | Serviço novo para operar/proteger; auth por agente precisa ser forte (credencial roubada = token); ponto único de falha local. |
| 2 | **Cofre local cifrado por agente** | Cada `.pem` cifrado com segredo do agente/perfil; Leandro guarda chave-mestra/recuperação. | Sem serviço; isolamento criptográfico; funciona offline. | Gestão de 30 segredos; recuperação complexa; agente com chave decifrada pode exfiltrar. |
| 3 | **Secret manager externo (Bitwarden ou equivalente)** | Coleções por agente; Leandro dono da organização; agente acessa só a própria coleção. | UI de dono pronta; auditoria e revogação maduras; recuperação assistida. | Dependência externa/custo; automação por painel Muse precisa de integração; segredo sai da máquina. |
| 4 | **Chave por perfil isolado** | `.pem` dentro do perfil isolado do agente no cockpit, permissão 600. | Simples; alinhado à identidade por perfil já vigente. | Isolamento só por permissão de arquivo no mesmo usuário do SO; sem auditoria; agentes sem painel ficam de fora. |

Critérios de decisão: isolamento real entre agentes; revogação imediata; auditoria de uso; recuperação por Leandro; custo operacional no leo-N43SM (RAM/disco no limite); compatibilidade com painéis Muse em perfil isolado e com agentes ainda sem painel.

## Escopo

- Desenho comparado das 4 alternativas + decisão registrada (ADR) nesta missão.
- Implementação do cofre/broker escolhido e helper único cobrindo os 30 agentes (inclui corrigir o caminho da Emily).
- Migração das 30 chaves, um agente por vez, piloto primeiro, com rollback definido.
- Prova de publicação autônoma por agente; segregação de uso com registro (Atlas mantém custódia/recuperação como representação de Leandro, sem impersonação silenciosa).
- Runbook para Leandro: listar, rotacionar, revogar, recuperar.

## Fora de escopo

- Criar identidade, conta ou painel de agente novo (onda 2 segue pausada aguardando validação de Leandro).
- Ampliar escopo de instalação dos apps para outros repos ou trocar permissões dos apps.
- Ler, mover ou copiar qualquer valor de chave antes do desenho aprovado e do gate R2 da migração.
- Chave em chat, log, repo ou notebook — nunca, em nenhuma fase.

## Aceite mensurável

- [x] Missão registrada: issue #633 + este snapshot em PR (branch própria, sem merge sem gate R2).
- [ ] Desenho comparado das 4 alternativas com recomendação, revisado por agente de segurança/revisão selecionado pelo MESTRE (autor ≠ validador).
- [ ] Agente piloto publica sozinho (PR/comentário como próprio bot) sem o Atlas operar a chave — evidência linkada nesta issue.
- [ ] Segregação de uso provada: agente publica como si com a própria chave; Atlas mantém acesso de custódia/recuperação como representação virtual de Leandro, e qualquer uso de chave alheia pelo Atlas é autorizado, registrado em log de auditoria e atribuído — impersonação silenciosa impossível/negada e registrada.
- [ ] Leandro com acesso de dono provado: listar, rotacionar e revogar uma chave de teste.
- [ ] Auditoria: log de cada emissão de token/uso de chave (quem, quando, escopo, em nome de quem e com que autorização), sem valor de segredo; uso pelo Atlas em representação de Leandro distinguível do uso pelo próprio agente.
- [ ] Helper cobre os 30 agentes; caminho da Emily corrigido; os 23 agentes sem publicação passam a ter caminho provado (publicação real conforme painel/onda de identidade).
- [ ] Runbook de rotação/revogação/recuperação publicado e testado com Leandro.
- [ ] CHANGELOG atualizado neste PR. `REGISTRO.md` não alterado neste registro: é inventário de identidades e nenhuma identidade muda aqui (mesmo critério dos PRs #626/#628/#630); se a migração mudar onde a chave vive, o registro operacional é atualizado na fase de migração, sem valores.

## Riscos e gates (DEC-067)

- Desenho e documentação: **R1** (revisor independente).
- Mover chaves, mudar custódia, rotacionar/revogar: **R2 de Leandro** (segredo/irreversível). Merge em `main`: R2.
- Risco principal: vazamento ou perda de chave na migração. Mitigação: piloto primeiro, um agente por vez, rollback definido antes de mover, verificação de token após cada passo, nenhuma chave em chat/log/repo.
- Risco de desenho: auth fraca por agente no broker transforma o cofre em porta única. Revisão de segurança independente é obrigatória antes de implementar.
- Seleção de agentes para desenho/revisão: levantamento do MESTRE; ninguém escalado por conta própria.

## Estado por perna (2026-12-17)

| Perna | Estado | Evidência |
|---|---|---|
| Auditoria de conexão GitHub dos agentes | concluída (somente leitura) | 30/30 apps instalados e token provado; publicações por agente contadas; helper só Sofia/Emily, caminho da Emily quebrado |
| Registro desta missão | em PR | issue #633, branch `docs/missao-custodia-chaves-agentes`, merge = gate R2 |
| Levantamento do MESTRE (desenho + revisão de segurança) | não iniciado | aguardando esta missão registrada |
| Desenho/decisão | não iniciado | alternativas na seção acima |
| Implementação/migração | não iniciada | depende de desenho aprovado + gate R2 |

## Regra de atualização

Toda conclusão atualiza este snapshot, o CHANGELOG e a issue #633. Nada de estado só em conversa.
