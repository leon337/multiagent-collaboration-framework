# MCF Gemini Collaborator 0.1.0

Plugin local para colaboração MCF ↔ Gemini Web. Reutiliza o processo `conversation-broker-mcp.cjs` e o transporte MBC já instalados no computador. Não cria perfil, navegador, broker ou ledger paralelo.

## Capacidades da versão

- verificar a sessão/conversa alvo pelo broker;
- enviar texto técnico autorizado com `messageId` exclusivo;
- ler a resposta vinculada ao mesmo ID;
- consultar recibos persistentes do broker;
- orientar o handoff pelo protocolo MCF, mantendo o MissionRuntime como fonte de verdade.

Não há nesta versão controle genérico de menus, cliques, navegação, upload de arquivos ou JavaScript de página.

## Pré-requisitos locais

- ChatGPT Desktop/Codex em um computador que tenha a sessão local do Gemini e o broker MCF;
- Node.js compatível;
- broker existente em `~/.local/share/mcf-dsh-browser/conversation-broker-mcp.cjs`;
- MBC/Playwright Extension Bridge e sua sessão local disponíveis.

O launcher aceita `MCF_GEMINI_BROKER_ENTRY` somente como caminho absoluto para um arquivo com o nome exato `conversation-broker-mcp.cjs`. O arquivo e diretório pai precisam pertencer ao usuário e não podem permitir escrita por grupo/outros. O launcher transmite apenas um conjunto mínimo de variáveis de ambiente.

## Instalar no ChatGPT Desktop/Codex

Na raiz deste repositório:

```bash
codex plugin marketplace add .
codex plugin list
codex plugin add mcf-gemini-collaborator@mcf-local
codex plugin list
```

A marketplace local fica em `.agents/plugins/marketplace.json`. O plugin é desktop-only porque executa um servidor MCP stdio no computador. A instalação local não o torna disponível no ChatGPT Web ou celular.

Depois da instalação, atualize a lista de plugins no ChatGPT Desktop e abra uma conversa local nova. Não reinicie o navegador autenticado do Gemini.

## Testes

```bash
npm test
```

Os testes verificam o launcher, isolamento do processo e validação do caminho do broker. O teste MCP E2E de leitura de recibo e a qualificação de sessão devem ser realizados no computador com o broker instalado.

## Segurança e estado atual

- Não expõe serviços HTTP nem portas para LAN/Internet.
- Não lê nem exporta cookies, tokens ou credenciais.
- Não permite que o modelo escolha outra conta, conversa ou aba.
- Envios incertos nunca são repetidos automaticamente.
- O MissionRuntime continua como fonte de verdade do workflow; este plugin não declara integração de escrita canônica.

Se o broker não localizar a conversa fixada, a operação deve retornar erro e permanecer bloqueada. Não resolva mudando silenciosamente o alvo.
