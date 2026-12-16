# Identidades dos agentes MCF — Onda 1 — MCF-IDENTIDADES-ONDA1-20261216

Snapshot: 2026-12-16
Mission: #600
Operador: Atlas, por delegação de Leandro (objetivos de Leandro; execução e gates internos de Atlas; gates pessoais/irreversíveis de Leandro)

## Objetivo

Estabelecer as identidades dos agentes da onda 1 (Mestre, Léo, Leonardo, Carlos) — Gmail, conta Muse própria em perfil isolado, GitHub App próprio e registro no MCF — seguindo a metodologia do MCF, com este repositório como fonte de verdade. Qualquer agente que consultar o MCF encontra aqui o estado completo, sem depender de histórico de conversa.

## Padrões vigentes

- Gmail dos agentes novos: `mcf.<nome>.agent@gmail.com` (Sofia e Emily mantêm o padrão histórico `eia<nome>25@gmail.com`).
- **E-mail de recuperação de todos os agentes: `potiguaradm23@gmail.com`** (decisão de Leandro, 2026-12-16).
- GitHub por agente via GitHub App próprio (Rota B): identidade `<nome>-mcf[bot]`, privado, sem webhook, sem client secret, instalado somente neste repositório, permissões mínimas por função. Chave privada fora do repositório, arquivo restrito, nunca no chat nem em documento.
- Conta Muse própria por agente, em perfil isolado; trabalho via Playwright em segundo plano (sem janela), mostrado no MCF Multichat em painel com o nome do agente (ex.: "Mestre MCF"), tela ao vivo + registro do trabalho. Identidade do painel é pelo perfil/conta dentro dele, nunca só pelo rótulo.
- Data de nascimento convencional fixa e gênero "Prefiro não dizer" nas contas Google dos agentes (valor só em nota privada, não é biografia).
- Senhas, códigos de verificação e 2FA no telefone são etapa pessoal de Leandro; Atlas conduz todo o resto e para nessas etapas.
- Classes de risco R0/R1/R2 (DEC-067): R0 reversível sem gate humano; R1 escrita escopada em branch/PR com revisão; R2 produção/irreversível/externo/custo/segredo/jurídico e merge na main com Leandro.

## Estado por agente (2026-12-16)

| Agente | Gmail | Muse | GitHub App | Registro |
|---|---|---|---|---|
| Sofia | `eiasophia25@gmail.com` | sessão própria (perfil isolado) | `sofia-mcf[bot]` (App ID 6201089) | canonizada PR #592; registro do app PR #595 aguardando merge |
| Emily | `eiaemily25@gmail.com` | sessão própria (perfil isolado) | `emily-mcf[bot]` (App ID 6199669, sem escrita em código) | identidade estabelecida; verificações sociais pendentes |
| Mestre | `mcf.mestre.agent@gmail.com` | "Mestre MCF" logado, segundo plano, painel Mestre MCF | `mestre-mcf[bot]` (App ID 6250215, instalação 193677906; contents/PR/issues escrita, checks/status/metadata leitura) | PR #598 mergeado (`66ddc9e`) |
| Léo | `mcf.leo.agent@gmail.com` | "Leo MCF" logado, segundo plano, painel Leo MCF | `leo-mcf[bot]` (App ID 6250417, instalação 193683225; contents leitura, PR/issues escrita) | PR #599 mergeado (`13c752a`) |
| Leonardo | `mcf.leonardo.agent@gmail.com` criado e logado (recuperação `potiguaradm23@gmail.com`) | "Leonardo MCF" criada e logada, segundo plano no painel Leonardo MCF | `leonardo-mcf[bot]` (App ID 6250817, instalação 193692302; contents/PR/issues escrita) | a registrar via PR após o Gmail |
| Carlos | a criar | a criar | pendente: slug `carlos-mcf` pertence a terceiro | aguarda Leandro escolher nome alternativo |

Inventário completo: 29 agentes nomeados; Sofia e Emily com identidade anterior; onda 1 = Mestre, Léo, Leonardo, Carlos; demais 21 agentes nas ondas seguintes, não iniciados. Kits e manifestos de preparação ficam fora do repositório até o registro de cada agente; o registro público vigente é `docs/agentes/identidades/REGISTRO.md`.

## Evidências e lições

- Token de instalação de cada app gerado e conferido: acesso somente a este repositório, permissões conforme a função. Registro publicado pela própria identidade do bot quando ela escreve código (Mestre, PR #598); quando não escreve (Léo), publicado pela orquestração (`mestre-mcf[bot]`, PR #599).
- Criação de GitHub App pede "Confirm access" do dono da conta (etapa de Leandro); depois disso Atlas conduz formulário, chave e instalação.
- Conflito de navegador registrado: durante a criação do `leo-mcf`, a aba de trabalho foi adotada pelo grupo de abas do Gemini e o grupo do Atlas fechou; o formulário sobreviveu e só faltava uma permissão. Regra: conferir o estado exato antes de submeter, nunca submeter no escuro.
- Criação de conta Google em perfil novo dirigido por automação pode cair em tela de erro/verificação por QR no celular; a verificação é de Leandro e o fluxo retoma depois dela.
- Cópia de perfil do Chrome abre deslogada (o Chrome amarra o login ao perfil original): o dono loga uma vez na cópia e o segundo plano segue logado.

## Próximos passos

1. Leonardo: Gmail e Muse concluídos; registro publicado pela própria identidade no PR #602, merge com Leandro.
2. Carlos: Leandro escolhe o nome do app; depois Gmail, Muse e registro no mesmo padrão.
3. Personalidades propostas de Mestre/Léo/Leonardo/Carlos para aprovação de Leandro; canônica só com ele.
4. Redes sociais (Página + Instagram profissional com rótulo de IA) por agente, após identidades.
5. Ondas seguintes dos demais agentes, um a um, atualizando este snapshot e o REGISTRO.md a cada conclusão.

## Regra de atualização

Toda conclusão desta missão atualiza, no mesmo PR ou em PR imediato: este documento, `docs/agentes/identidades/REGISTRO.md`, `CHANGELOG.md` e a issue #600. Nada de estado só em conversa.
