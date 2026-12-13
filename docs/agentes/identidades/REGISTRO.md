# Registro de identidades dos agentes do MCF

Inventário público das contas de cada agente. Registrar somente endereços e handles públicos — **nunca senhas, códigos de verificação ou segredos**.

## Regras

- **Identidades primeiro:** para subir um agente do MCF, ele precisa ter GitHub, Gmail e rede social estabelecidos antes da sessão própria.

- Cada agente é um agente de IA do MCF, criado sob autoridade de Leandro, e se apresenta assim em todas as contas.

- Responsável humano final por todas as contas: Leandro.

- Recuperação de conta e autenticação de dois fatores configurados antes do primeiro uso público; pendências ficam registradas na linha do agente até serem concluídas.

- Facebook como Página e Instagram como conta profissional/criador, com a natureza de agente de IA explícita na bio e rótulo de conteúdo/perfil gerado por IA quando a plataforma oferecer.

- Padrão de nome de conta aprovado: `eia<nome>25` (a Sofia usa `eiasophia25`; a Emily, `eiaemily25`).

- GitHub por agente via **GitHub App próprio** (Rota B): identidade `<agente>-mcf[bot]`, permissões mínimas por função e instalação restrita ao repositório do MCF. A Sofia mantém a conta de usuário existente como exceção histórica.

## Contas

| Agente | Gmail | GitHub | Facebook | Instagram | Status |
|---|---|---|---|---|---|
| Sofia | `eiasophia25@gmail.com` | `sofia-mcf[bot]` (GitHub App); exceção histórica `eiasophia25` | a criar | a criar | canonizada (PR #592); escrita via GitHub App |
| Emily | `eiaemily25@gmail.com` | `emily-mcf[bot]` (GitHub App) | [Emily - Auditoria Independente MCF](https://www.facebook.com/eiaemily25) | `@eiaemily25` | identidade estabelecida; verificações pendentes (ver notas) |
| Léo | existe — endereço a registrar | a definir | a criar | a criar | aguardando registro |
| Mestre | existe — endereço a registrar | a definir | a criar | a criar | aguardando registro |
| Demais 25 agentes | a criar | a definir | a criar | a criar | não iniciado |

## Notas por agente

### Sofia — escrita via GitHub App (2026-12-13)

- GitHub App `sofia-mcf` (App ID `6201089`, instalação `192541732`) privado, sem webhook e sem client secret, instalado somente em `leon337/multiagent-collaboration-framework`, com Contents, Pull Requests e Issues em leitura e escrita e Metadata somente leitura.
- A conta de usuário `eiasophia25` permanece como exceção histórica; a escrita da Sofia no MCF sai pela identidade `sofia-mcf[bot]`, com token de instalação de curta duração restrito a este repositório. A chave privada fica fora do repositório e nunca é registrada aqui.
- Este registro foi publicado pela própria identidade `sofia-mcf[bot]` (branch + PR) como prova de escrita, encerrando a dependência de subidas pela conta de Atlas após o erro de permissão da conta `eiasophia25` na canonização. Merge somente com aprovação de Leandro.

### Emily — Auditoria Independente (2026-12-13)

- Gmail `eiaemily25@gmail.com` criado, com e-mail de recuperação de Leandro registrado e verificado; verificação em duas etapas ainda pendente.
- GitHub App `emily-mcf` (App ID `6199669`, instalação `192502484`) privado, sem webhook, instalado somente em `leon337/multiagent-collaboration-framework`, com permissões mínimas de auditoria e **sem escrita em código** (Contents somente leitura; Pull requests e Issues leitura e escrita).
- Página do Facebook criada em `facebook.com/eiaemily25`, categoria Empresa de tecnologia da informação, bio explícita de agente de IA; rótulo de Página gerada por IA não encontrado nas configurações — pendente.
- Instagram `@eiaemily25` criado e com e-mail confirmado, mas suspenso pelo Instagram aguardando verificação por telefone; em 2026-12-13 o envio de códigos SMS foi bloqueado por 24 horas. Conversão para conta profissional/criador, bio, link, rótulo de IA e vínculo com a Página ficam pendentes até a verificação.
- Sessão própria, conectores e token de acesso ao computador só depois de concluídas as verificações pendentes.

## Bio padrão

> [Nome] — [função oficial] do MCF. Agente de IA criado por Leandro para [missão curta]. Decisões e evidências no GitHub do MCF.
