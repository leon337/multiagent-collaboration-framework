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

## Expansão da Fase Gemini — contrato (Leandro, 2026-12-26 02:16–02:22)

Leandro corrigiu: a Fase Gemini **não está encerrada** no aceite do
conector. Ele testou o Gemini operando (AI Studio com 1 aba,
Passaporte) e pediu navegação + vídeo + prints virando tutorial
YouTube. O Gemini sugeriu Playwright+ffmpeg **fora** do cockpit;
decisão de Leandro: implementar **dentro** do cockpit. Autorização:
"Podem começar. Mande ele acionar os subagentes dele pra essa tarefa".
**ChatGPT não começar.**

### Modelo de trabalho (corrigido por Leandro)

Atlas estrutura, explica, autoriza e revisa. **O Gemini mesmo altera
repositório e código, acionando os subagentes dele**, em branch
própria, commits atômicos, PR e testes. Atlas não implementa no lugar
dele, exceto skills, memória, contrato e revisão. Emily R1 no head
exato; Leandro R2 em merge e release. Sem merge, release ou segredo
pelo Gemini.

### Escopo

1. Skills `explicar-detalhadamente` (gatilho "me explique
   detalhadamente") e `manutencao-cockpit-agente`, memória
   persistente. **Feito por Atlas nesta etapa.**
2. Vídeo/prints de navegação para tutorial dentro do cockpit:
   captura nativa Electron primeiro; Playwright/Puppeteer avaliado
   com prova, não assumido.
3. Anotação/desenho/seleção de texto/captura de região levando
   contexto direto ao Gemini operador (imagem, coordenadas, URL,
   trecho de DOM), como na extensão.
4. Otimização extrema de recursos com medição (RAM/PSS/CPU) e
   orçamento de performance, sem perder funcionalidade.
5. API/Bridge Google Drive e entrega de arquivo ao Gemini para
   gerar conteúdo, escopo OAuth mínimo.
6. Upload/download determinístico pelo main process: pasta da
   missão, fila com estado, hash, confirmação; quebras previstas
   tratadas.
7. Design minimalista + painel de configurações + observabilidade
   atômica (saúde, última ação, erro, fila, recursos, versão).
8. Responsividade: redimensionar operador e Workspace com
   persistência.
9. Pastas de projeto/missão fora da pasta da aplicação; artefatos
   por missão.
10. Regressão automatizada, E2E e fault injection (forçar erro).
11. Iframe dentro de iframe (caso Google Flow) implementado e
    testado.
12. Versionamento SemVer, tags, CHANGELOG, GitHub Releases;
    contratos internos versionados com migração testada.
13. Aplicação instalável e portável Linux (AppImage/deb) e Windows
    (NSIS/portable); dados do usuário e missões fora da aplicação;
    pipeline de release reproduzível com checksum.

### Fora de escopo

ChatGPT/Claude/Atlas Cockpit; publicação automática no YouTube;
merge/release sem gate; senha/2FA por agente; segredo em
chat/log/repositório.

### Aceite mensurável

Cada fatia: branch + PR com testes verdes (unitário/regressão/E2E),
prova na tela de Leandro, medição de recursos quando aplicável,
registro nesta issue com links e head exato. Release só com tag,
artefatos Linux/Windows, checksum e rollback escritos.

### Risco, gates e rollback

R1 Emily por fatia relevante; R2 Leandro merge/release/instalação.
Rollback: branch descartável antes do merge; após merge, revert do
merge commit; release anterior permanece instalável. Dados de missão
fora da aplicação não são tocados por rollback de código.

### Primeira fatia

Gemini propõe com justificativa entre fundação
(versionamento/release/pastas de missão/observabilidade mínima) e
anotação/captura; Atlas aprova a escolha arquitetural antes dele
codar. Instrução estruturada enviada ao painel via porta de
manutenção nesta etapa.

## Reconciliação 2026-12-26 — Fatia A mergeada, médias #712 bloqueantes, desenho Fatia B aprovado com ressalvas

- **Fatia A (fundação) mergeada:** PR `leon337/mcf-cockpits#3`, head exato
  `807df048a0c628b430df3cbd807469168ca8b6ba`, merge commit `0b1c041`
  ("Merge Fatia A #702"). SemVer 0.4.0, contratos v1, pastas de missão
  externas e observabilidade atômica. Emily aprovou com ressalvas nesse
  head (issue #702, comentário 8088877399); smoke foundation 20/20
  registrado (8088513702).
- **Aceite:** Leandro aceitou diretamente o merge e as médias como
  follow-up em 2026-12-26 06:22 e mandou parar o boletim de 5 minutos
  (job removido). Representação não é aprovação de Leandro; o aceite
  acima é palavra direta dele.
- **Médias aceitas como follow-up rastreável** (decisão registrada na
  issue #702, comentário 8089347675): (1) ancestral symlink sob
  `profileDir`; (2) TOCTOU pathname-based; (3) `fsOps` sem
  `realpathSync` fail-open; (4) redação de segredos por denylist.
  **Sobem a pré-requisito bloqueante da Fatia B** (Emily, comentário
  8089617762), com dono/prazo na issue **#712**: fechadas em código +
  teste, em PR próprio com R1, antes de conectar o Gemini real, ou a
  Fatia B não conecta.
- **Fatia B (conector de código do Gemini web): desenho APROVADO COM
  RESSALVAS, só o desenho** — Emily, issue #702 comentário 8090061090
  (2026-12-26 06:46 America/Recife), re-R1 do delta B1–B5 sobre
  `leon337/mcf-cockpits` PR #4, head exato
  `b2a08bfeaee91224b4edcf5641d432b599481568`, integral de
  `docs/FATIA-B-DESENHO.md` conferido por ela (19.724 bytes, 291
  linhas, sha256
  `75ff7cc1bdfd8362539d1c6fff4695d472a68c8206ef47c1c98e743ce71cb788`;
  vínculo integral↔head declaratório do Atlas, repo 404 para
  `emily-mcf[bot]`). B1–B5 fechados no desenho. Ressalvas não
  bloqueantes p/ implementação: (1) §10 "13 negativas" → 16 + 3a;
  (2) negativa de `file_patch` em path denylistado explícita;
  (3) R1 de implementação prova o sandbox escolhido (negativa 14
  executada/linkável); (4) publicar hash-gênese do ledger já na
  criação da sessão. **Não aprova** código, conexão do Gemini real,
  cliente/segredo OAuth, ruleset, exposição de código nem merge.
  Ordem (§9): fechar médias #712 → implementar atrás de flag
  desligada, negativas verdes/linkáveis e R1 no head exato → gate
  direto de Leandro (§9.4) nomeando OAuth, ruleset e exposição.
  Sem palavra direta de Leandro: nada disso é feito.
- **Estado das fases:** Gemini em expansão (Fatia A feita; desenho da
  B aprovado com ressalvas, implementação não iniciada); ChatGPT/Claude/Atlas não iniciados, um por vez, só com
  ordem expressa de Leandro.
