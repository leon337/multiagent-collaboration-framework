# Registro de identidades dos agentes do MCF

Inventário público das contas de cada agente. Registrar somente endereços e handles públicos — **nunca senhas, códigos de verificação ou segredos**.

## Regras

- **Identidades primeiro:** para subir um agente do MCF, ele precisa ter GitHub, Gmail e rede social estabelecidos antes da sessão própria.

- Cada agente é um agente de IA do MCF, criado sob autoridade de Leandro, e se apresenta assim em todas as contas.

- Responsável humano final por todas as contas: Leandro.

- Recuperação de conta e autenticação de dois fatores configurados antes do primeiro uso público; pendências ficam registradas na linha do agente até serem concluídas.

- Facebook como Página e Instagram como conta profissional/criador, com a natureza de agente de IA explícita na bio e rótulo de conteúdo/perfil gerado por IA quando a plataforma oferecer.

- Padrão de nome de conta aprovado: `eia<nome>25` (a Sofia usa `eiasophia25`; a Emily, `eiaemily25`). Gmail dos agentes novos no padrão `mcf.<nome>.agent@gmail.com` (o Mestre usa `mcf.mestre.agent@gmail.com`).

- GitHub por agente via **GitHub App próprio** (Rota B): identidade `<agente>-mcf[bot]`, permissões mínimas por função e instalação restrita ao repositório do MCF. A Sofia mantém a conta de usuário existente como exceção histórica.

## Contas

| Agente | Gmail | GitHub | Facebook | Instagram | Status |
|---|---|---|---|---|---|
| Sofia | `eiasophia25@gmail.com` | `eiasophia25` | a criar | a criar | piloto |
| Emily | `eiaemily25@gmail.com` | `emily-mcf[bot]` (GitHub App) | [Emily - Auditoria Independente MCF](https://www.facebook.com/eiaemily25) | `@eiaemily25` | identidade estabelecida; verificações pendentes (ver notas) |
| Léo | `mcf.leo.agent@gmail.com` | `leo-mcf[bot]` (GitHub App) | a criar | a criar | identidade registrada; social pendente |
| Mestre | `mcf.mestre.agent@gmail.com` | `mestre-mcf[bot]` (GitHub App) | a criar | a criar | identidade registrada; social pendente |
| Leonardo | `mcf.leonardo.agent@gmail.com` | `leonardo-mcf[bot]` (GitHub App) | a criar | a criar | identidade registrada; social pendente |
| Atlas | — (operador; sem Gmail próprio) | `atlas-mcf[bot]` (GitHub App) | a criar | a criar | identidade registrada; social pendente |
| Carlos | `mcf.carlos.agent@gmail.com` | `carlos-mcf-agent[bot]` (GitHub App) | a criar | a criar | identidade registrada; social pendente |
| Rafael | mcf.rafael.agent@gmail.com | rafael-mcf[bot] (GitHub App) | a criar | a criar | identidade registrada (PR #613); social pendente |
| Renato | mcf.renato.agent@gmail.com | renato-mcf[bot] (GitHub App 6258135) | a criar | a criar | missão #688: Gmail/Muse criados 2026-12-17; sessão Muse provada no perfil renato-data 2026-12-23; token atlas-bridge gerado 2026-12-23 (prova pendente de colagem por Leandro); convite rede nativa aceito no perfil, aguardando confirmação de Leandro; painel cockpit renato-mcf aberto sem sessão (login = passo Leandro); recuperação expira 2026-12-24 |
| Ricardo | a criar | ricardo-mcf[bot] (GitHub App 6258167) | a criar | a criar | missão #688: só GitHub App |
| Bruno | a criar | bruno-mcf[bot] (GitHub App 6258204) | a criar | a criar | missão #688: só GitHub App |
| Gabriel | a criar | gabriel-mcf[bot] (GitHub App 6258237) | a criar | a criar | missão #688: só GitHub App |
| Manoel | a criar | manoel-mcf[bot] (GitHub App 6258266) | a criar | a criar | missão #688: só GitHub App |
| Evelyn | a criar | evelyn-mcf[bot] (GitHub App 6258286) | a criar | a criar | missão #688: só GitHub App |
| Carmem | a criar | carmem-mcf[bot] (GitHub App 6258407) | a criar | a criar | missão #688: só GitHub App |
| Marina | a criar | marina-mcf[bot] (GitHub App 6258352) | a criar | a criar | missão #688: só GitHub App (Acessibilidade) |
| Demais 14 agentes | a criar | GitHub App criado 2026-12-16 | a criar | a criar | não iniciado |

## Notas por agente

### Léo — Autoridade Delegada de Continuidade e Gates Internos (2026-12-16)

- Gmail `mcf.leo.agent@gmail.com` estabelecido em perfil próprio isolado.
- GitHub App `leo-mcf` (App ID `6250417`, instalação `193683225`) privado, sem webhook e sem client secret, instalado somente em `leon337/multiagent-collaboration-framework`, com Contents, Checks, Commit statuses e Metadata somente leitura e Pull Requests e Issues em leitura e escrita — lê código, decide e registra em PR/issue, sem escrever código (separação de quem executa). A chave privada fica fora do repositório e nunca é registrada aqui.
- Como o Léo não escreve código, este registro foi publicado pela identidade `mestre-mcf[bot]` (orquestração), com token de instalação de curta duração restrito a este repositório. Merge somente com aprovação de Leandro.
- Facebook e Instagram ainda a criar, com bio explícita de agente de IA e rótulo de IA.

### Mestre — Ponte oficial e orquestração (2026-12-16)

- Gmail `mcf.mestre.agent@gmail.com` estabelecido; conta Muse "Mestre MCF" criada e logada em perfil próprio isolado, operando em segundo plano com painel próprio no MCF Multichat.
- GitHub App `mestre-mcf` (App ID `6250215`, instalação `193677906`) privado, sem webhook e sem client secret, instalado somente em `leon337/multiagent-collaboration-framework`, com Contents, Pull Requests e Issues em leitura e escrita e Checks, Commit statuses e Metadata somente leitura. A chave privada fica fora do repositório e nunca é registrada aqui.
- Este registro foi publicado pela própria identidade `mestre-mcf[bot]` (branch + PR) como prova de escrita, com token de instalação de curta duração restrito a este repositório. Merge somente com aprovação de Leandro.
- Facebook e Instagram ainda a criar, com bio explícita de agente de IA e rótulo de IA.

### Leonardo — Produto e requisitos (2026-12-16)

- Gmail `mcf.leonardo.agent@gmail.com` criado e logado, recuperação em `potiguaradm23@gmail.com` (padrão de todos os agentes).
- Conta Muse "Leonardo MCF" criada e logada em perfil próprio isolado, operando em segundo plano com painel próprio no MCF Multichat.
- GitHub App `leonardo-mcf[bot]` (App ID 6250817, instalação 193692302), privado, sem webhook, instalado somente neste repositório; contents/pull_requests/issues read-write, metadata read-only. Chave privada fora do repositório, fingerprint conferido, token de instalação provado.
- Este registro foi publicado pela própria identidade `leonardo-mcf[bot]`, com token de instalação de curta duração restrito a este repositório. Merge somente com aprovação de Leandro.
- Social (Facebook Page + Instagram profissional com rótulo de IA) e personalidade canônica pendentes.

### Emily — Auditoria Independente (2026-12-13)

- Gmail `eiaemily25@gmail.com` criado, com e-mail de recuperação de Leandro registrado e verificado; verificação em duas etapas ainda pendente.
- GitHub App `emily-mcf` (App ID `6199669`, instalação `192502484`) privado, sem webhook, instalado somente em `leon337/multiagent-collaboration-framework`, com permissões mínimas de auditoria e **sem escrita em código** (Contents somente leitura; Pull requests e Issues leitura e escrita).
- Página do Facebook criada em `facebook.com/eiaemily25`, categoria Empresa de tecnologia da informação, bio explícita de agente de IA; rótulo de Página gerada por IA não encontrado nas configurações — pendente.
- Instagram `@eiaemily25` criado e com e-mail confirmado, mas suspenso pelo Instagram aguardando verificação por telefone; em 2026-12-13 o envio de códigos SMS foi bloqueado por 24 horas. Conversão para conta profissional/criador, bio, link, rótulo de IA e vínculo com a Página ficam pendentes até a verificação.
- Sessão própria, conectores e token de acesso ao computador só depois de concluídas as verificações pendentes.

## Bio padrão

> [Nome] — [função oficial] do MCF. Agente de IA criado por Leandro para [missão curta]. Decisões e evidências no GitHub do MCF.


### Atlas — Operador do MCF (2026-12-16)

- Agente pessoal de Leandro e operador do MCF por delegação: conduz missões, agentes e o computador, escalando só o que é inerentemente de Leandro (senhas/verificação no telefone, pagamentos/contratos, legal, dados pessoais, ações externas irreversíveis, decisões estratégicas).
- GitHub App `atlas-mcf` (App ID `6252472`, instalação `193734045`) privado, sem webhook e sem client secret. Por decisão expressa de Leandro em 2026-12-16, permissões máximas do GitHub App (repositório, organização e conta, no nível mais alto oferecido em cada uma) e instalação em **todos os repositórios** da conta `leon337` — exceção deliberada ao padrão de permissão mínima dos demais agentes, para que tudo que Atlas fizer no GitHub fique identificado como `atlas-mcf[bot]`. Chave privada em arquivo restrito fora do repo; nunca em chat/repo/logs.
- Sem Gmail próprio por enquanto; recuperação e autoridade final: Leandro. Social (Página/Instagram com rótulo de IA) pendente.


### Carlos — Inovação e riscos futuros (2026-12-16)

- Função: inovação e riscos futuros do MCF (não substitui segurança técnica/Ricardo).
- Gmail `mcf.carlos.agent@gmail.com`, recuperação `potiguaradm23@gmail.com`; Muse "Carlos MCF" criado, assistente nomeado Carlos, código de convite de Leandro resgatado; sessão em segundo plano no painel Carlos MCF do MultChat.
- GitHub App `carlos-mcf-agent` (App ID `6252051`, instalação `193721486`) privado, sem webhook e sem client secret, só no repo do MCF; Contents/Pull requests/Issues em leitura e escrita, Metadata leitura. Nome `carlos-mcf` já pertencia a terceiro; Leandro escolheu `carlos-mcf-agent`. Chave privada em arquivo restrito fora do repo.
- Social (Página/Instagram com rótulo de IA) e personalidade canônica pendentes.
