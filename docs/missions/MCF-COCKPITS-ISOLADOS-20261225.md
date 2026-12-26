# Missão #702 — Cockpits isolados por IA

- **Issue:** https://github.com/leon337/multiagent-collaboration-framework/issues/702
- **Projeto:** https://github.com/leon337/mcf-cockpits (privado)
- **Decisão:** Leandro, 2026-12-25 23:21 — arquitetura confirmada; provar um
  por vez: **Gemini → ChatGPT → Claude → Atlas**; Atlas incluído na mesma
  tarefa, por último.
- **Estado:** Fase 0 + MVP Gemini concluídos em Xvfb; revisão R1 pendente;
  merge deste snapshot é gate R2.

## Objetivo

Nova aplicação em repositório próprio, reaproveitando padrões do Dual
Browser: um núcleo comum e instâncias isoladas Gemini/ChatGPT/Claude/Atlas
Cockpit. Cada instância com perfil/sessão/cookies, janela/abas, fila,
token/MCP e limites próprios; vários cockpits de trabalho dentro dela.
Funções da extensão do Muse como capacidade nativa; extensão Chrome/Brave
como ponte opcional posterior.

## Entregue nesta fase (só Gemini)

- Repo privado `leon337/mcf-cockpits`, commits como `atlas-mcf[bot]`:
  `612717c` contrato/arquitetura, `8fe219e` MVP, `8a3df97` evidência.
- MVP Electron: `userData`/partition próprios do Gemini, lock de instância
  única por operador, API/MCP somente `127.0.0.1` com token local fora do
  git, ACL por cockpit/aba, audit log sem segredos, pausa/kill switch,
  limites (8 abas, 4 cockpits, truncamentos, timeouts), restauração de abas.
- Ferramentas: status, list/open/close tabs, navigate, get_page_text,
  get_dom, click, type_text, scroll, screenshot, wait_for, pause, resume,
  kill_switch.
- ChatGPT/Claude/Atlas **não** implementados; o app recusa iniciá-los.

## Evidência

- Unitários: **10/10** (`npm test`).
- Smoke E2E Electron real em Xvfb: **18/18** — status/identidade, abrir e
  listar só as próprias abas, ACL entre cockpits, texto/DOM, digitar,
  clicar com reação da página, rolar, screenshot PNG, pausa bloqueando
  (423), retomada, abertura da aba do Gemini e restauração após
  fechar/reabrir. Artefatos: `docs/evidence/smoke-gemini.png` e
  `docs/evidence/smoke-gemini.json` no repo do projeto.
- Página do Gemini: aba abriu em `https://gemini.google.com/app` na VM sem
  sessão; conteúdo/login **não** provados — login é passo de Leandro.
- Falhas encontradas e corrigidas na prova: screenshot exige superfície
  visível (Xvfb com `showInactive`), digitação determinística sem depender
  de foco real, API só sobe após restaurar abas.

## Oráculo Kaggle

Não consultado: sem rota pronta nesta VM (CLI Kaggle ausente, verificado
com `which kaggle`). Não bloqueou o MVP; arquitetura seguiu padrões já
provados do Dual Browser e do MCF Browser Connector. Registrar modelo/custo
quando a rota existir, antes da prova simultânea dos quatro.

## Gates e próximos passos

1. **R1:** revisão independente deste snapshot e do MVP (head exato).
2. **R2 Leandro:** merge deste PR; login no Gemini; instalação controlada
   na máquina dele; qualquer exposição remota MCP.
3. Depois do aceite do Gemini: ChatGPT, depois Claude, depois Atlas —
   um por vez, cada um com prova própria.
4. Por último: prova simultânea dos quatro sem cross-talk, ponte opcional
   Chrome/Brave e limites duros de RAM/CPU por processo.

## Rollback

Parar o processo e remover somente o perfil da instância; arquivar o repo
novo se necessário. Nenhum perfil do Dual Browser atual foi tocado. Este
snapshot vive em branch/PR sem merge.

## Lições de 2026-12-26 — erros que não se repetem (ordem de Leandro 01:04)

Relacionadas: #693 (instalação do conector), #627 (browser connector).
Procedimento executável: skill `conectar-cockpit-agente-mcp`
(custom-skills do Atlas, `mestre_sync: true`); regra curta no
`AGENTS.md`; memória detalhada em `memory/topics/cockpit-agente-mcp.md`.

1. **Cockpit sem Workspace visível não é aceite.** MVP entregue só com
   o painel do Gemini; Leandro apontou que agente sem navegador
   próprio não opera nada. Correção: split painel protegido +
   Workspace provado na tela dele; ferramentas só no Workspace,
   painel 403.
2. **Estado de outro boot/conta é hipótese.** Diagnóstico assumiu
   extensão pareada de memória; ao vivo neste boot Mint o
   serviço/extensão nem existia (8845 fechada, Funnel sem config,
   ponte Vercel 502, cadastro apontando Windows desligado).
   Extensão/serviço/Funnel/conector são por boot e por conta:
   verificar ao vivo pasta, porta, serviço, funnel/serve, ponte,
   conta logada e URL cadastrada antes de afirmar causa.
3. **MCP só stdio/loopback não serve agente na nuvem.** Exige HTTP
   público autenticado: OAuth, cliente pré-registrado com ID +
   segredo sempre preenchidos, senha do dono só Leandro digita,
   ponte Vercel (Gemini recusa ts.net novo), Funnel só porta
   dedicada 10000 (nunca 443), well-known na raiz da ponte, sem
   token 401 provado de fora.
4. **Porta de manutenção Atlas-only é obrigatória.** Token separado,
   loopback/SSH, banner visível, auditoria, timeout 15 min, kill
   switch, campo de senha bloqueado, agente barrado dela (403) e
   manutenção barrada das ferramentas do operador. Sem ela Atlas
   não configura a sessão do agente.
5. **Cadastro em aba normal, nunca painel embutido; ferramentas
   todas em Permitir; prova final pelo próprio agente**
   (`list_tabs`/`open_tab` no Workspace com efeito medido).
   Provado 2026-12-26 01:03: Gemini listou as 4 abas reais do
   Workspace via conector "Mcf Cockpit Gemini Workspace".

Estado: Gemini conectado e provado em `list_tabs`; PRs
mcf-cockpits#1/#2 sem merge (gate R2 de Leandro), R1 do #2 pendente;
ChatGPT/Claude/Atlas só após aceite do Gemini, um por vez.
