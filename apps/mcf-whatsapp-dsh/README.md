# MCF WhatsApp ↔ DeepSeek Harness — MVP local

**Estado:** gateway isolado implementado, testes offline aprovados; conexão pública com Meta e teste real de conversa ainda dependem da configuração da conta. O DSH real inicializou, mas o modelo gratuito atualmente escolhido devolveu HTTP 429/QUOTA em 25/10/2026.

## Fluxo

WhatsApp Cloud API (webhook HTTPS) → verificação SHA-256 + allowlist → fila durável por ID → DeepSeek Harness `mcf-whatsapp-dsh` (modo headless, JSON) → sessão persistida → Graph API de envio.

Esta integração utiliza o DSH de verdade, **não** um cliente direto a outro provedor de IA. O provedor/modelo vêm do perfil DSH Web instalado no notebook (9Router) e são copiados localmente pelo instalador do perfil. Nenhum segredo é incluído no Git.

### Operação segura

- Escuta apenas em `127.0.0.1:38764`; não há túnel público automático.
- Antes de entrar na fila, o webhook deve passar HMAC `X-Hub-Signature-256`, confirmação `hub.verify_token` e lista de remetentes `WA_ALLOW_FROM`.
- O perfil DSH é separado de `web` e `nilton-lab`. Shell, filesystem, subagentes, web, jobs e outras ferramentas de execução estão desativados.
- O gateway não permite que mensagens recebidas acionem execução de comandos. Ele envia apenas respostas textuais.
- Uma conversa usa o mesmo ID de sessão do DSH para suas mensagens posteriores.
- IDs de mensagens recebidas são persistidos para evitar respostas repetidas. A fila usa serialização global; não há envios em massa.
- Resposta de modelo sem sucesso ou envio incerto é classificado como falha e **não** é reenviado automaticamente.
- O estado local pode conter números e IDs privados, armazenados fora do repositório com permissão 0600. Textos de entrada são retirados depois de processados.
- A primeira versão aceita apenas mensagens de texto. Não suporta áudios, mídias, grupos ou comandos de shell.

## Instalação no notebook

Execute no diretório `apps/mcf-whatsapp-dsh`:

```bash
node scripts/install-profile.mjs
node scripts/check-profile.mjs
npm test
```

O instalador lê apenas as seções de provedor/modelo da configuração DSH `web` existente e cria `~/.dsh/profiles/mcf-whatsapp-dsh`, sem editar o `web` nem o `nilton-lab`. O perfil privado tem permissão 0600.

### Meta — número de teste autorizado; aguardando credenciais da conta

Em 25/10/2026, LEANDRO autorizou exclusivamente o **número de teste fornecido pela Meta**, sem migrar seu número pessoal. É necessária uma conta Meta for Developers com caso de uso WhatsApp, número remetente de teste, token de acesso temporário, App Secret, Phone Number ID de teste e versão de Graph API suportada. O telefone pessoal é apenas destinatário autorizado de teste e precisa ser verificado no painel Meta (até cinco destinatários em modo teste).

O arquivo privado `~/.config/mcf-whatsapp-dsh/env` já foi criado no notebook, com `WA_META_TEST_MODE=1` e token aleatório de verificação; permanecem vazios apenas os campos que exigem o cadastro Meta. Execute `node scripts/prepare-meta-test.mjs` para revisar os nomes dos campos pendentes sem exibir segredos. **Não use um número real como remetente nesta fase.** `WA_ALLOW_FROM` deve conter **somente** o número autorizado em formato internacional, dígitos apenas (Brasil: 55 + DDD + número). Não envie esses segredos pelo chat nem faça commit.

Exemplo para iniciar manualmente com o arquivo privado:

```bash
cd /home/leo/Projetos/mcf-whatsapp-dsh-20261025/apps/mcf-whatsapp-dsh
node --env-file=/home/leo/.config/mcf-whatsapp-dsh/env src/main.mjs
```

Endpoint local `http://127.0.0.1:38764/webhook`. Para receber mensagens reais, configurar um **HTTPS público confiável** encaminhando apenas a rota `/webhook` ao serviço local, com a validação de assinatura habilitada. Não apontar o WhatsApp diretamente ao endereço Tailscale privado; a Meta precisa acessar a URL. Confirme handshake GET, webhook POST assinado e resposta de ida e volta antes de habilitar inicialização automática.

A resposta só é enviada para o número da mensagem recebida que tenha sido autorizado. A janela de atendimento de WhatsApp e as regras oficiais da Meta aplicam-se ao envio.

### Validação

```bash
npm test                     # testes locais com simulador do subprocesso DSH e da Cloud API
node scripts/check-profile.mjs   # valida restrições efetivas do perfil DSH instalado
curl -s http://127.0.0.1:38764/health  # depois que o serviço estiver iniciado
```

**Os testes offline não substituem** testes reais de inferência e entrega WhatsApp. **Atualização 25/10/2026:** uma chamada REAL do DSH via Step 5 Preview/9Router retornou `OK` com `turn_end:completed` e exit 0 em 78,72s. A entrega real no WhatsApp permanece NÃO TESTADA por falta de remetente aprovado. Os logs de sessão do DSH mostram erro de provedor `QUOTA / HTTP 429 / FreeUsageLimitError` para os modelos gratuitos `oc/` e `INVALID_REQUEST / HTTP 400 / Model is unavailable` para a alternativa `ocg/space-bunny-free`. A sessão e a requisição **foram criadas no DSH real**, mas **nenhum modelo retornou resposta**. O adaptador foi corrigido para ler `status.phase=turn_end` e `reason.error.code` e distinguir ​`dsh_quota_exhausted` de `dsh_model_unavailable`. Nenhuma rota paga foi selecionada para contornar a cota.

## Limites e rollback

Atualização 25/10/2026: os serviços `mcf-whatsapp-meta-test.service` e `mcf-whatsapp-meta-setup.service` estão habilitados no systemd --user, **apenas bootstrap do challenge e portal privado**, sem ativar chat. Para interromper sem afetar terceiros: `systemctl --user stop mcf-whatsapp-meta-test.service mcf-whatsapp-meta-setup.service`. Para rollback do perfil: pare a aplicação e remova apenas `~/.dsh/profiles/mcf-whatsapp-dsh` após verificar a propriedade. Não reinicie nem altere os serviços `mcf-dsh-runtime` ou `nilton-dsh-lab`.

Casos incompletos deliberadamente: resposta incerta depois de falha de transporte (exige reconciliação manual), retenção histórica definida por operação, autenticação e TLS do proxy público, credenciais Meta e setup da conta. Nenhum desses itens foi declarado aprovado.

## Continuidade Step 5 + Meta Funnel (25/10/2026)

Leia [META-TEST-STEP5-HANDOFF.md](META-TEST-STEP5-HANDOFF.md). O callback público HTTPS em `/webhook` passou no desafio de validação Meta; o portal de configuração no Tailscale Serve HTTPS :8498 tem autenticação local validada, mas alcance a partir do celular ainda depende de teste. O perfil DSH exclusivo seleciona Step 5 Preview via 9Router e as chamadas chegaram ao upstream NVIDIA; o modelo não respondeu nos limites de 60s e 130s. Enquanto isso, a recepção/resposta de WhatsApp permanece em modo bootstrap sem processamento. Testes locais: 15/15 aprovados. O PR continua em rascunho.

## Ciclo 5 — alternativas verificadas e inferência real (25/10/2026)

- **DSH com Step 5 via 9Router: PASS REAL.** Prompt `OK` recebeu `final: OK` em ~78s; histórico de 60s/130s de timeout permanece evidência de variabilidade. Modelo autorizado mantido e timeout do gateway ajustado para padrão de 240s, limitado a 120–300s por `MCF_DSH_TIMEOUT_MS`. A alteração só afetará o gateway quando o chat for explicitamente habilitado.
- **Meta WhatsApp Business Tools MCP oficial:** OAuth concluído em projeto isolado; `whatsapp_biz_businesses` encontrou `Cheap Delivery` e `whatsapp_biz_accounts` retornou **zero Messaging Accounts**; lista de números indisponível na sessão beta.
- **Meta teste:** a etapa de reivindicar número no app legado Caldinho da Lu retorna erro da Meta e nenhum Phone Number ID. O gateway Meta permanece fail-closed (`WA_ACTIVATE_CHAT=0`).
- **Alternativa externa preferida:** Vonage Messages API Sandbox 100 mensagens/mês sem WABA própria, exigindo cadastro e opt-in do telefone. **Fallback:** Twilio WhatsApp Sandbox (100 mensagens de trial e limite 30 dias). Nenhuma conta/sandbox vinculada ainda; não inferir funcionamento.
- Matriz completa: `artifacts/phases/PHASE-WHATSAPP-DSH-001/PHASE-WHATSAPP-DSH-001-ALTERNATIVAS-20261025.md`.


## Correção de stream DSH — recuperação 28/11/2026

Algumas execuções do DSH podem emitir eventos do tipo text com o conteúdo visível e, em seguida, um evento final com text vazio. O runner agora acumula os chunks text como fallback, mas sempre prefere final.text quando não vazio. Não repete automaticamente chamadas ou entregas incertas. Teste de regressão com stream final vazio incluído; suíte atual: 16/16 testes aprovados.
