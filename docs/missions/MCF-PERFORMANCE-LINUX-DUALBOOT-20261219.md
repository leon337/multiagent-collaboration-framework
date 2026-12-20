# Missão #659 — Performance do Linux no leo-N43SM + menu de escolha dual boot

**Estado:** ONBOARDING_REGISTRADO (2026-12-19). Somente registro; nenhuma mudança de performance, boot, BIOS ou GRUB executada; nada apagado.
**Issue (contrato completo):** https://github.com/leon337/multiagent-collaboration-framework/issues/659
**Origem:** Leandro, 2026-12-19 22:03 America/Sao_Paulo (voz) — Linux percebido muito mais lento que o Windows, suspeita de GPU não utilizada; dual boot entra direto no Windows sem menu de escolha. Aprovou o registro.
**Sessão responsável:** a registrar — uma sessão paralela dedicada por missão, sem misturar com a missão bridge #657.

## Mapa dual boot confirmado
**Mapa dual boot corrigido por Leandro (2026-12-19 22:05 -03, fala completada):** "Um SSD de 256 GB com Linux e o Windows e o que a gente estava usando no Leo 43 SN ele é no SSD do outro SSD da Samsung. E o 256 GB ele está particionado com dual boot." Mapa correto, substituindo o mapa anterior (que tratava o 256GB como só Windows e o Samsung como único Linux): **SSD SWR256G-201II (P4, 256GB) particionado em dual boot Linux + Windows**; **SSD Samsung MZ7TY128HDHP-000L1 (P1, 128GB) com o Linux principal que vinha sendo usado no leo-N43SM/MCF**. Ou seja, pode haver dois Linux instalados (um na partição do 256GB, outro no Samsung) — não assumir distro/estado do Linux do 256GB sem inventário. Na BIOS fotografada, Boot #1 é o Windows Boot Manager (P4) e as entradas Ubuntu visíveis são apenas do P1 Samsung, sem entrada Ubuntu/GRUB visível no P4; por isso entra direto no Windows, sem menu.

**Correção e lição:** o contrato foi fechado com mapa de discos incompleto a partir de frase cortada. Lição registrada: confirmar o mapa de discos/partições com o dono antes de fechar contrato que dependa dele; frase cortada é hipótese, não fato. Esta correção é somente documental — nenhuma mudança de boot/BIOS/GRUB/partição/performance foi executada.

**Decisão de Leandro (2026-12-19 22:06 -03): menu com as TRÊS opções** — (1) Linux do SSD Samsung P1 128GB (principal/MCF), (2) Linux da partição do SSD SWR256G P4 256GB, (3) Windows do SSD 256GB — para escolher qual sistema utilizar a cada boot. O padrão após timeout em reboot desacompanhado segue hipótese a validar com ele (recomendação: Windows, para as bridges voltarem sozinhas no logon), **não decidido**.

**Acesso hoje ao Linux do dual boot (pergunta de Leandro, caminho a validar):** pela BIOS atual não há entrada Ubuntu/GRUB no P4 — o Boot Override fotografado só mostra Ubuntu no Samsung P1 e Windows no P4. Portanto o acesso imediato ao Linux da partição do 256GB depende de o GRUB do Samsung listar esse outro Linux (os-prober) ou de inventário R0 somente leitura de partições/EFI para criar a entrada. Não prometer acesso antes desse inventário.

## Evidências de partida
- Auditoria GPU 2026-12-15 (somente leitura): Radeon RX 580 2048SP 8GB, Mesa 25.2.8 saudável; Electron/Braves com aceleração de hardware real, GPU ~1% (carga MCF é DOM/texto/screenshot/nuvem); video encode software, sem VAAPI decode exposto; Whisper CPU-only, A/B Vulkan isolado pendente. Nunca forçar Vulkan em navegador/cockpit; não reverter --disable-gpu do Chart Live (400–1500% CPU). RAM é o recurso apertado.
- Gargalos: 16GB RAM, swap cheio, disco Linux 99% / ~2,1GB livres (2026-12-18), muitos navegadores/painéis; #647 (teto RAM/PSS) referenciado, não duplicado. Sanitização #618 tem HUMAN_GATE: apenas referenciar, não executar/alterar.
- BIOS 2026-12-19 21:57 (fotos de Leandro; Aptio X99RS00B, 16384MB): #1 Windows Boot Manager (P4: SWR256G-201II), #2 UEFI Generic Flash Disk, #3 Windows Boot Manager, #4 Ubuntu (P1: SAMSUNG MZ7TY128HDHP-000L1); Restore AC Power Loss [Power Off]; Wake on LAN [Enabled]. Entradas Ubuntu visíveis apenas no P1 Samsung, nenhuma entrada Ubuntu/GRUB visível no P4; BIOS chama o Windows Boot Manager (P4) primeiro — por isso entra direto no Windows, sem menu.

## Contrato (resumo; íntegra na issue)
- **Objetivo:** baseline medido antes/depois e redução da lentidão pelo gargalo real; menu dual boot visível com as três opções decididas (Linux Samsung P1, Linux 256GB P4, Windows 256GB) sem quebrar retorno autônomo das bridges Windows; padrão após timeout a validar com Leandro (recomendação: Windows).
- **Hipótese dual boot condicionada ao inventário (não executar sem R2):** GRUB como Boot #1, timeout ~10s, padrão Windows (chainload) — só desenhar depois do inventário R0 somente leitura de partições e entradas EFI nos dois SSDs (lsblk/fdisk -l somente leitura, efibootmgr -v, conteúdo EFI) Requisito decidido: três opções no menu. Acesso hoje ao Linux do 256GB: sem entrada Ubuntu/GRUB no P4 na BIOS atual, depende do GRUB do Samsung (os-prober) listar o outro Linux ou de inventário R0 para criar a entrada. Alternativa segura: Windows #1 + menu de boot da BIOS sob demanda. Verificar os-prober, Fast Startup/hibernação, Secure Boot/CSM. Restore AC Power Loss [Power On] é decisão separada. Rollback: ordem BIOS fotografada.
- **Fora de escopo:** trocar hardware, forçar Vulkan, apagar sem confirmação item a item, mexer #618.
- **Gates:** R0 medições; R1 mudanças reversíveis com revisor independente; R2 Leandro para boot/BIOS/GRUB, exclusões, merge, Restore AC Power Loss.
- **Rollback:** mudanças isoladas/reversíveis com estado anterior registrado; dual boot restaura a ordem BIOS fotografada e backup de /etc/default/grub.
- **Aceite/E2E:** baseline com números; antes/depois por intervenção; menu com três opções e boot real nas três (Linux Samsung → cockpit/MESTRE; Linux 256GB → sistema sobe; Windows → bridges no logon), com foto/print do menu; reboot sem toque → padrão validado com Leandro; links entregues a Leandro a cada etapa.

## Checklist
- [x] Onboarding: issue + este snapshot + CHANGELOG em branch/PR rastreável.
- [ ] Sessão paralela dedicada registrada.
- [ ] Baseline R0 publicado aqui, incluindo inventário somente leitura de partições/entradas EFI dos dois SSDs e validação do caminho de acesso ao Linux do 256GB (os-prober no GRUB do Samsung ou criação de entrada); menu requisito: três opções.
- [ ] Plano priorizado apresentado a Leandro.
- [ ] Intervenções aprovadas, uma a uma, com antes/depois.
- [ ] Implantação do menu de três opções (gate R2) + E2E de boot real nas três opções com foto/print do menu.
- [ ] Fechamento com aceite de Leandro.

## Registro de etapas
- 2026-12-19: onboarding registrado por Atlas (atlas-mcf[bot]) a pedido de Leandro. Sem execução.
- 2026-12-19 22:05 -03: correção documental do mapa de discos com a fala completada de Leandro (256GB particionado dual boot Linux+Windows; Samsung 128GB = Linux principal do MCF; possíveis dois Linux, sem assumir estado do Linux do 256GB). Substitui o mapa anterior; hipótese de menu condicionada a inventário R0. Lição: confirmar mapa de discos com o dono antes de fechar contrato. Sem execução.
- 2026-12-19 22:06 -03: decisão de Leandro — menu de boot com as três opções (Linux Samsung P1 principal/MCF, Linux da partição do 256GB P4, Windows 256GB). Padrão após timeout não decidido (recomendação: Windows, pelas bridges). Acesso hoje ao Linux do 256GB registrado como caminho a validar (sem entrada P4 na BIOS; os-prober ou inventário R0). Somente documentação.

## Atualização 2026-12-19 22:08 -03 — direção final: um único Linux no SSD de 256GB, após backup no Google Drive

Falas de Leandro (voz, 22:08 -03): "esse de 256 eu quero formatar ele porque eu gostaria de deixar um único sistema Linux no de 256, mas como eu ainda tenho arquivos e projetos nele eu ainda não quero fazer isso" e "pegar tudo que é de arquivo e mandar para o Google Drive na conta leonpcsn@gmail.com, para que eu possa formatar ele. Fazer um backup, entendeu?"

### Estado final desejado
- SSD SWR256G-201II (P4, 256GB) **formatado, com um único sistema Linux** — sem dual boot nesse disco.
- Pré-condição inegociável dele: backup completo dos arquivos e projetos do 256GB no Google Drive **leonpcsn@gmail.com** antes de qualquer formatação. Sem backup verificado, não formata.

### O que muda e o que permanece
- **Muda:** o menu de três opções (decisão 22:06) passa a ser **estado intermediário**, válido só até o backup concluir e a formatação ser aprovada. Depois da formatação, não há mais Windows nem Linux antigo no 256GB para escolher; o desenho de menu/GRUB definitivo depende das respostas abaixo (destino do Samsung e do Windows).
- **Permanece:** frente de performance do Linux (baseline R0 somente leitura, gargalos RAM/swap/disco/VAAPI, antes/depois medido) e o inventário somente leitura de partições/EFI dos dois SSDs — agora ele também é a base do inventário de backup.
- **Não executado nesta etapa:** nenhum upload, nenhuma exclusão, nenhuma formatação, nenhuma alteração de boot/partições. Somente registro + verificação somente leitura do Drive.

### Perguntas abertas a Leandro (não assumir)
- (a) O backup cobre **só as partições do 256GB** (Windows + Linux) ou **também o Linux principal Samsung/MCF**, já que o sistema único final seria no 256GB?
- (b) A **migração do MCF/cockpit/bridges** do Samsung para o novo Linux do 256GB entra no escopo desta missão ou é missão separada?
- (c) O **Windows some de vez** ou fica em VM/outro disco? Impacto a mapear: Atlas Bridge Windows (#651), MCF Computer Bridge (#657, provada em Claude/ChatGPT/Gemini no Windows atual) e RDC dependem desse Windows; formatar o 256GB derruba essas pontes até existir substituto provado.

### Plano de backup seguro em fases, com gates
1. **Inventário somente leitura (R0)** das partições do 256GB (e do Samsung, se Leandro confirmar em (a)): tamanhos, pastas de usuário, projetos, documentos, mídia. Chaves/segredos tratados à parte — **nunca upload de segredo em claro sem decisão explícita dele** (cofre/criptografia ou exclusão do backup). Exclusões propostas (sistema, cache, `node_modules` e outros regeneráveis) listadas para aprovação dele, item a item.
2. **Verificação da conta Drive (R0, somente leitura):** confirmar conta conectada e quota antes de qualquer upload. Resultado em 2026-12-19 22:08 -03 abaixo — **blocker aberto**.
3. **Manifesto (R0/R1):** lista completa com tamanhos e hashes, estimativa total vs. quota da conta destino, estrutura de pastas no Drive com data (ex.: `backup-leo-N43SM-256GB-2026-12-19/`), apresentada a Leandro para aprovação do escopo.
4. **Upload em lotes com retomada (R1, após aprovação do manifesto):** lotes verificáveis, sem apagar nada na origem; verificação pós-upload por contagem/tamanho e hash (total onde viável, amostral no mínimo) e **teste de restauração de amostra** baixando de volta e conferindo hash.
5. **Relatório do que ficou de fora (R1):** tudo que não subiu (exclusões aprovadas, segredos, arquivos ilegíveis) listado explicitamente, para Leandro decidir antes da formatação.
6. **Formatação (R2 destrutivo):** só com **aprovação explícita de Leandro** depois de ver inventário + prova de backup verificado + lista do que será apagado. Após formatar, **rollback é impossível** — o backup verificado é o rollback. Instalação do Linux único e E2E (boot, rede, bridges/cockpit conforme resposta de (b)) registrados com evidência.

### Verificação somente leitura do Google Drive (2026-12-19 22:08 -03)
- Conector Google Drive: conectado, mas à conta **poti***23@gmail.com** — **não é leonpcsn@gmail.com**.
- Quota dessa conta conectada: limite 5.497.558.138.880 bytes (5 TiB), uso total 7.621.317.265 bytes (~7,1 GiB), uso no Drive 7.370.839.153 bytes, lixeira 0. Isso **não** prova a quota de leonpcsn@gmail.com.
- **Blocker:** o conector acessa uma única conta Google por vez. Passo de Leandro (não executado por Atlas): decidir entre (i) desconectar a conta atual e conectar leonpcsn@gmail.com pelo fluxo de conexão do conector, ciente de que isso muda a conta de todos os usos do Drive, ou (ii) autorizar o backup na conta já conectada. Sem essa decisão, nenhum upload.

### Aceite mensurável do backup
- Manifesto aprovado por Leandro cobre 100% dos itens do inventário marcados para backup; exclusões só as aprovadas por ele.
- Pós-upload: contagem de arquivos e soma de tamanhos no Drive conferem com o manifesto; hashes conferem (total ou amostra definida no manifesto, com critério registrado).
- Teste de restauração de amostra aprovado (download + hash idêntico).
- Zero segredo em claro no Drive; relatório do que ficou de fora entregue e reconhecido por Leandro.
- Formatação só após aceite acima + aprovação explícita R2 dele, com a lista do que será apagado na frente dele.

### Risco/gates
- R0: inventário, verificação de conta/quota, manifesto. R1: upload em lotes + verificação + restauração de amostra, com revisão registrada. R2 (Leandro): troca de conta do conector, qualquer exclusão na origem, formatação/instalação, destino do Windows/bridges.
- Risco principal: perda irreversível de arquivo/projeto não inventariado ou backup não restaurável — mitigado por manifesto com hash, verificação pós-upload, teste de restauração e relatório de exclusões antes do R2.

### Checklist adicional
- [x] Leandro responde (a) escopo Samsung, (b) migração MCF, (c) destino do Windows/bridges — sequência de quatro fases decidida em 2026-12-19 22:10 -03 (ver atualização das 22:10).
- [ ] Leandro decide a conta destino do backup (blocker do conector) e, se for trocar, faz a conexão de leonpcsn@gmail.com.
- [ ] Inventário R0 do 256GB (e Samsung, se confirmado) publicado no snapshot.
- [ ] Manifesto com tamanhos/hashes e estimativa vs. quota aprovado por Leandro.
- [ ] Upload em lotes + verificação pós-upload + teste de restauração de amostra.
- [ ] Relatório do que ficou de fora reconhecido por Leandro.
- [ ] Aprovação R2 explícita de formatação, com lista do que será apagado.
- [ ] Formatação + instalação do Linux único no 256GB + E2E, com evidência e links.

- 2026-12-19 22:08 -03: direção final registrada (único Linux no 256GB após backup no Drive leonpcsn@gmail.com); menu de três opções rebaixado a estado intermediário; plano de backup em fases com gates; verificação somente leitura do Drive encontrou conta conectada diferente da destino (blocker, decisão de Leandro). Sem upload, sem exclusão, sem formatação.

## Atualização 2026-12-19 22:10 -03 — sequência decidida: 256GB primeiro, migração do Samsung, Windows no Samsung

Decisão de Leandro (voz, 22:10 -03): "Primeiro o de 256 para depois migrar o Samsung, o que temos no Samsung, no de 256, porque aí depois a gente fica com esse Samsung, que ele é de 128 giga, para instalar um Windows, entendeu?" Somente registro nesta etapa: nenhum upload, formatação, migração ou mudança de boot executados. Esta decisão responde às perguntas abertas (a) escopo Samsung, (b) migração MCF e (c) destino do Windows/bridges da atualização das 22:08.

### Sequência em quatro fases

- **Fase 1 — Backup do 256GB.** Backup dos arquivos/projetos do SSD SWR256G 256GB (partições Linux + Windows) para o Google Drive, com inventário R0, manifesto com tamanhos/hashes, upload em lotes com retomada, verificação pós-upload (contagem/tamanho/hash) e teste de restauração de amostra. Conta destino ainda a decidir (pergunta restante abaixo): leonpcsn@gmail.com, pedida por Leandro, exigindo trocar a conexão do conector; ou potiguaradm23@gmail.com, já conectada com 5 TiB de quota (blocker registrado às 22:08). Segredos/chaves com tratamento próprio, nunca em claro sem decisão dele.
- **Fase 2 — Linux único no 256GB.** Formatar o 256GB e instalar um único Linux nele. Gate R2 destrutivo: aprovação explícita de Leandro somente após backup verificado + lista do que será apagado. Backup verificado é o rollback desta fase.
- **Fase 3 — Migração do Samsung para o 256GB.** Migrar o conteúdo do Samsung 128GB (Linux principal/MCF: cockpit, Vision Lab/MESTRE, bridges Linux, Atlas Live, projetos, configurações e segredos com tratamento próprio) para o Linux do 256GB, com inventário, manifesto/hashes e prova de funcionamento no destino **antes** de liberar o Samsung: cockpit sobe, agentes respondem, bridges Linux OK. Rollback = Samsung intacto até a prova passar; nada é apagado do Samsung nesta fase.
- **Fase 4 — Windows no Samsung 128GB.** Com o Samsung liberado, instalar Windows nele. Gate R2 com aprovação explícita; mídia/licença/ativação a verificar antes, drivers RX 580/X99, e reinstalação das bridges Windows (#651/#657) e do RDC se Leandro quiser, com prova de funcionamento (bridges sobem no logon, acesso remoto provado).

**Estado final:** Linux/MCF no SSD de 256GB, Windows no Samsung de 128GB, menu de boot com as duas opções. O menu de três opções é só estado intermediário até a Fase 2.

### Impactos, riscos e gates por fase

- Janela sem Windows entre as Fases 2 e 4: bridges Windows (#651/#657) e RDC fora do ar nesse intervalo; planejar a janela e avisar as missões dependentes antes da Fase 2.
- Janela sem MCF se a migração da Fase 3 falhar: mitigada pelo Samsung intacto como rollback até a prova no destino passar.
- Espaço do Windows em 128GB: dimensionar instalação + atualizações + ferramentas das bridges antes da Fase 4; sem folga, revisar o desenho com Leandro.
- Ordem de boot final e padrão após timeout (reboot desacompanhado) a decidir com Leandro antes do fechamento; hipótese registrada: padrão no sistema que hospeda as bridges críticas do momento.
- Gates: Fase 1 R0/R1 (inventário/leitura e upload aprovado por manifesto); Fases 2 e 4 R2 destrutivo/instalação com aprovação explícita; Fase 3 R1 com revisor independente na prova de migração. Nenhuma fase começa sem o aceite mensurável da anterior registrado.

### Aceite mensurável por fase

- [ ] Fase 1: manifesto aprovado, upload concluído, verificação contagem/tamanho/hash sem divergência, restauração de amostra provada, relatório do que ficou de fora reconhecido por Leandro.
- [ ] Fase 2: aprovação R2 registrada, Linux único instalado no 256GB, boot provado, evidência (foto/print/saídas) e links entregues.
- [ ] Fase 3: inventário e manifesto/hashes do Samsung, migração executada, cockpit/Vision Lab/bridges Linux/Atlas Live provados no 256GB com agentes respondendo, Samsung ainda intacto no momento da prova.
- [ ] Fase 4: mídia/licença verificadas, aprovação R2 registrada, Windows instalado no Samsung 128GB, drivers OK, bridges Windows/RDC reinstalados e provados se Leandro quiser, menu final de duas opções com E2E de boot real e foto/print.

### Pergunta restante

- Conta do Google Drive do backup da Fase 1: trocar a conexão para leonpcsn@gmail.com (muda a conta de todos os usos do Drive no conector) ou usar potiguaradm23@gmail.com, já conectada? Decisão de Leandro, pendente.

## Evidências 2026-12-19 22:11 -03 — inventário somente leitura + conector Drive leonpcsn

### Boot no SSD do MCF e inventário de discos (somente leitura)

Leandro reiniciou e está no SSD do MCF (Samsung, Linux principal). Acesso provado via atlas-bridge (`exec`, hostname `leo-N43SM`). Inventário somente leitura:

| Disco | Partição | Tamanho | Tipo/montagem |
|---|---|---|---|
| `sda` 119,2G (Samsung) | `sda1` | 1M | — |
| | `sda2` | 513M | vfat `/boot/efi` |
| | `sda3` | 118,7G | ext4 `/` — 106G usados, 4,7G livres, 96% |
| `sdb` 238,5G (256GB) | `sdb1` | 100M | vfat (EFI Windows) |
| | `sdb2` | 16M | MSR |
| | `sdb3` | 99,4G | NTFS (Windows) |
| | `sdb4` | 540M | NTFS (recovery) |
| | `sdb5` | 138,5G | ext4 (Linux dual boot) |

- RAM 15Gi, 8,2Gi usados, 7,3Gi disponíveis; swap 2,0Gi com 0 usado (boot fresco) — contraste com o swap cheio dos dias anteriores reforça a hipótese de pressão de memória acumulada, a medir no baseline.
- Sem `rclone` e sem `googleapiclient` instalados no leo-N43SM (relevante para a rota de backup abaixo).
- Leitura para o plano: o backup da Fase 1 cobre `sdb3` (Windows, 99,4G) e `sdb5` (Linux, 138,5G) — inventário de arquivos/projetos ainda pendente; tamanhos de partição não são tamanhos de backup.

### Conector personalizado Drive leonpcsn — tentativa recusada (evidência/lição)

Leandro propôs criar um conector personalizado para o Google Drive da conta leonpcsn@gmail.com, coexistindo com o conector oficial conectado a potiguaradm23@gmail.com. Atlas tentou `credentials.request_api_access` (provider `google-drive-leonpcsn`, OAuth2 authorization code, escopos `drive.file` + `drive.metadata.readonly`, host `www.googleapis.com`) e o Muse recusou:

> token_url is on a host outside issuer_domain. A provider whose OAuth endpoints span domains cannot be set up here

Causa: os endpoints oficiais do Google ficam em domínios diferentes — authorize em `accounts.google.com`, token em `oauth2.googleapis.com`. **Lição:** conector personalizado do Muse não serve para OAuth do Google; não repetir a tentativa por essa rota.

### Rota alternativa proposta (aguardando aprovação de Leandro — nada criado ainda)

Conector local no leo-N43SM, coexistindo com o oficial potiguaradm23:

- Helper próprio (stdlib, sem dependências) ou `rclone`, rodando no computador de Leandro.
- Cliente OAuth criado no Google Cloud (projeto existente `our-rock-308910` na conta leonpcsn, a confirmar), Drive API habilitada, consentimento de Leandro como leonpcsn.
- Token guardado localmente com permissão 600, fora de repositório e de chat; nunca em claro em documento.
- Escopos mínimos: `drive.file` + `drive.metadata.readonly`.
- Comandos: quota, listagem, upload resumível, verificação por hash (manifesto da Fase 1).
- Passo de Leandro: login/consentimento Google. Atlas conduz o restante no computador dele.
- Estado: **aguardando aprovação dele para iniciar o setup**; a pergunta da conta do backup passa a ser "conector local leonpcsn (esta rota) vs. conta potiguaradm23 já conectada".

## Etapa 1 do conector local Google Drive leonpcsn — executada e aprovada (2026-12-19 22:13 -03)

Leandro aprovou a rota do conector local proposta às 22:11 e a etapa 1 foi executada no leo-N43SM. Esta atualização é somente documental no MCF: nenhum upload real foi feito e nenhuma chamada à API do Google foi realizada nesta etapa.

### Helper construído

- Local: `/home/leo/Aplicativos/mcf-drive-leonpcsn/` no leo-N43SM.
- Arquivos: `drive_leonpcsn.py` (Python stdlib, sem dependências), `tests/test_drive_leonpcsn.py`, `README.md`, `CHANGELOG.md`, `.gitignore`.
- Comandos: `auth` (OAuth loopback `127.0.0.1` com PKCE S256, `access_type=offline`, `prompt=consent`; JSON de client_secret local configurável; token em `~/.config/mcf-drive-leonpcsn/token.json` com permissão 600, diretório 700), `quota` (`about.get` / `storageQuota`), `list` (metadados), `mkdir`, `upload` resumível em chunks de 8 MiB com retomada de sessão (estado 600), `verify` (`md5Checksum` vs. hash local) e `download` de arquivo criado pelo app.
- Escopos mínimos: `drive.file` + `drive.metadata.readonly`.

### Testes (evidência)

- 18 testes unitários sem rede e sem credencial: PKCE, callback/state, chunking, Range, redação de segredos, permissões 600/700, quota/list mockados, retry 503, upload resumível e retomada, verify match/mismatch, download com redirect sem Authorization e host inválido recusado, refresh de token.
- Resultado no leo-N43SM (Python 3.12.3): `Ran 18 tests ... OK`.
- Nenhum upload real, nenhuma chamada à API do Google.

### Busca de credencial OAuth prévia

- Busca por nome de arquivo nas raízes permitidas (`/home/leo/Aplicativos`, `/home/leo/Projetos`, maxdepth 6; padrões `client_secret*.json`, `*oauth*client*.json`, `credentials.json`, `google*credentials*.json`): nenhum client_secret/credentials OAuth prévio encontrado.

### Versionamento local e gate de repositório próprio

- `git init` + commit local `cbe708f` — `feat: conector local Google Drive leonpcsn (missao MCF #659, etapa 1)` — 5 arquivos, sem segredos (`.gitignore` cobre client_secret/token/upload-state).
- Pela regra de Leandro, projeto ganha repositório GitHub próprio; criar repo novo é gate dele. **Proposta registrada, não criada:** `leon337/mcf-drive-leonpcsn`, aguardando aprovação dele.

### Revisão de segurança do código

- Segredos nunca em chat/log/argumento/erro (redação testada); callback sem log de query; state anti-CSRF; hosts de API e de redirect validados (só Google); Authorization removido em redirect de download; token/estado 600 e diretório 700; escopo mínimo.
- Riscos residuais registrados: refresh token de longa duração guardado localmente (revogável); URI de sessão de upload é credencial temporária guardada com 600; md5 é integridade, não autenticidade; app OAuth não verificado pode mostrar aviso no consentimento.

### Próximo passo exato (dependente de Leandro)

1. No Google Cloud Console, conta leonpcsn, projeto `our-rock-308910` (confirmar), habilitar a Drive API.
2. Tela de consentimento com ele como usuário de teste e os escopos `drive.file` + `drive.metadata.readonly`.
3. Criar OAuth client do tipo Desktop app e baixar o JSON para `~/.config/mcf-drive-leonpcsn/client_secret.json` (600).
4. Rodar `python3 drive_leonpcsn.py auth` e consentir no navegador; depois o Atlas prova com `quota`.

Login/consentimento são de Leandro; o Atlas pode conduzir o restante no computador dele. Sem consentimento, sem prova de quota e sem upload da Fase 1. Merge do PR #660 segue gate R2.

## Atualização 2026-12-19 ~22:45 — conector Drive leonpcsn provado

- Conta/projeto confirmados no Brave do leo-N43SM: leonpcsn@gmail.com / our-rock-308910.
- Drive API habilitada. App OAuth existente "Teste", Testando/Externo, sem publicar/renomear.
- Bloqueio 403 access_denied diagnosticado: 0 usuários de teste; corrigido com leonpcsn@gmail.com como usuário de teste (persistência verificada).
- Escopos salvos: drive.file + drive.metadata.readonly (somente).
- Client Desktop `mcf-drive-leonpcsn` criado; JSON em ~/.config/mcf-drive-leonpcsn/client_secret.json (600/700), fora de chat/log/repo.
- Auth concluída (app em teste, consentimento 2 escopos), token 600, sem senha/2FA.
- Quota leonpcsn: limite 5 TiB, uso total 16.539.016.706 bytes, Drive 2.648.584.842, lixeira 0.
- Prova: pasta MCF-659-backup-256GB (1xPB7EFbuUQayViA-PVfo3AJlhYGEvfxB), upload mcf659-prova-drive-leonpcsn.txt (13W9Ny6jQLwfdRnxLci8OG238Rzb8cNmr), verify md5 match f235b8eb70fdc66fb691e3ddfcc51bce, download sha256 idêntico 1396b12116ca2025cad42fadd3e59768e599da63e2154a14c62ec4102b634060.
- Próximo: inventário 256GB + backup verificado. Formatação R2. Repo próprio do conector = gate Leandro.

## Inventário 256GB — PAUSADO por desconexão do SSD (2026-12-19 ~22:50 -03)

Leandro relatou que desmontou o SSD sem querer. Verificação somente leitura via atlas-bridge: `lsblk` mostra só `sda` (Samsung 119,2G) e `sdc` 20M — o `sdb` de 256GB sumiu do sistema (desconexão em nível de dispositivo, não só umount). Nenhuma montagem sdb ativa. Inventário pausado; nenhuma tentativa de montar ou rescan agressivo. Retomar só quando o SSD voltar (Leandro reconecta/reinicia conforme orientação).

### O que foi medido antes da desconexão (montagens somente leitura)

Montagens `ro` via udisksctl (NTFS via fuseblk ro, sem escrita de journal): sdb5 ext4, sdb3 NTFS, sdb1 vfat EFI, sdb4 NTFS recovery — todas desmontadas pela desconexão.

Uso por partição (`df`, antes da queda):

| Partição | Tamanho | Usado | Livre | Uso |
|---|---|---|---|---|
| sdb5 ext4 (Linux dual boot) | 136G | 124G | 4,7G | 97% |
| sdb3 NTFS (Windows) | 100G | 92G | 7,4G | 93% |
| sdb1 vfat (EFI) | 96M | 32M | 65M | 33% |
| sdb4 NTFS (recovery) | 540M | 452M | 89M | 84% |

Topo do ext4 (`du -x -d1`, concluído): total legível 104,8 GB — `home` 73,8 GB, `usr` 15,9 GB, `var` 7,2 GB, `opt` 3,4 GB, `boot` 0,12 GB, `etc` 0,03 GB; swapfiles 2× 2,1 GB na raiz. 185 diretórios sem permissão de leitura (ex.: `/root`, perfis em `/opt/sentinelx-cloud-core/.config`) — total real maior que o legível.

Parcial (medição interrompida pela desconexão, NÃO usar como manifesto): `home/leo` legível 57,4 GB com `.config` 13,6 GB, `.local` 7,7 GB, `.cache` 6,9 GB, `agent-sandbox` 3,8 GB, `Aplicativos` 3,4 GB, `.vscode` 2,5 GB, `mcf-workspaces` 2,1 GB, `.nvm` 2,0 GB, `.codex` 1,6 GB, `mcf-deploys` 1,2 GB, `Projetos` 1,1 GB, `Documentos` 0,84 GB, `Downloads` 0,50 GB. NTFS parcial: `Users` 20,5 GB, `Program Files` 9,6 GB, `Program Files (x86)` 2,4 GB, `ProgramData` 2,1 GB, `NVIDIA` 1,1 GB; raiz com `hiberfil.sys` 6,8 GB, `pagefile.sys` 3,1 GB, `swapfile.sys` 16 MB (regeneráveis). Erros de E/S durante os `du` de home/NTFS confirmam a queda no meio da medição — números parciais serão refeitos.

Saídas brutas preservadas no leo-N43SM em `/tmp/inv659/` (du-ext4, du-home, du-ntfs + logs de erro).

### Pendente ao SSD voltar

Refazer inventário completo somente leitura: uso por diretório, candidatos a backup vs. regenerável, manifesto com sha256, segredos separados só por caminho (sem ler conteúdo), estimativa vs. quota leonpcsn (5 TiB, ~16,5 GB usados), estratégia de empacotamento e lista para aprovação de Leandro antes de qualquer upload em massa. Sem upload, sem apagar, sem formatar nesta etapa.

## Atualização 2026-12-19 23:06 — inventário bloqueado por queda do SSD

Após o reboot, o `sdb` (238,5G) voltou e o inventário somente leitura foi retomado: partições desmontadas do automount do desktop e remontadas explicitamente `ro` (opções verificadas via `findmnt`: sdb5 ext4 ro, sdb3/sdb4 NTFS ro sem escrita de journal, sdb1 vfat ro). `df` medido: sdb5 132,8/145,2 GB (97%), sdb3 98,8/106,7 GB (93%), sdb1 33,0/100,7 MB (33%), sdb4 473,1/566,2 MB (84%).

**Durante a varredura o SSD desapareceu de novo do sistema** (`lsblk` sem sdb; unmount retornou "Error looking up object for device"). Kernel (`journalctl -k` 23:06:11): `ata5.00: failed command: READ MULTIPLE`, `status: { DRDY ERR }`, `error: { ABRT }`, `configured for PIO2`, repetido. Ou seja: não foi só o eject anterior — há erro ATA/dispositivo sob leitura (cabo SATA/energia, porta ou o próprio SSD são hipóteses a verificar fisicamente).

Consequência: os números parciais desta rodada (candidato 1,87 GB/40.311 arquivos, regenerável 3,32 GB, segredos 12,3 MB/1.155 itens só por caminho, 58.485 erros de leitura, manifesto sha256 parcial em `/tmp/inv659/` no leo) **não valem como inventário** e não sustentam aprovação de backup. Nenhum upload em massa, nada apagado, nada formatado.

Próximo passo (decisão/ação de Leandro): com o PC desligado, verificar/reencaixar cabo SATA de dados e energia do SSD 256 (trocar cabo/porta se possível); ao religar, Atlas confere presença estável + SMART somente leitura antes de refazer o inventário completo. Formatação segue R2, só após backup verificado — e backup só após o disco parar de cair.
