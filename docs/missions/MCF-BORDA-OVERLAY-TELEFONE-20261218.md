# Borda visual do acesso remoto ao telefone — MCF-20261218-BORDA-OVERLAY-TELEFONE

Snapshot: 2026-12-18
Mission: #640
Operador: Atlas (`atlas-mcf[bot]`), por delegação de Leandro (pedido 2026-12-18 ~07:05–07:15 America/Recife; ele foi dormir e autorizou construir e deixar pronto, **sem instalar**)
Revisor independente: a designar via levantamento do MESTRE (autor ≠ validador em R1)
Estado: **artefato construído e pronto para instalar; nada instalado no telefone; integração na ponte preparada atrás de flag desligada; merge deste registro = gate R2 de Leandro**

## Objetivo

Leandro identificar, olhando a tela do próprio telefone (realme RMX3491), quando o Atlas está conectado e trabalhando nele remotamente — com rastro visual de onde tocou e para onde deslizou. Complementa o rastro já existente (`trace.jsonl`, notificação, banner Atlas Live, `pointer_location` temporário, kill switch `PAUSED`), sem substituí-lo. Acesso ao telefone só pela ponte rastreada `~/Aplicativos/atlas-phone-bridge/phone.sh`, nunca ADB direto (regra de Leandro, 2026-12-14).

## O que foi construído (2026-12-18, evidência medida)

Mini-app Android **"Borda do Atlas"**, package `br.mcf.atlas.overlay`, versionCode 1 / versionName 1.0, minSdk 26, targetSdk 34:

- Moldura fina pulsante em volta da tela + faixa superior tocável "Atlas trabalhando no seu telefone — toque para pausar" (duas janelas `TYPE_APPLICATION_OVERLAY`; desenho full-screen não-tocável).
- Círculo que expande e some (~600 ms) a cada toque; linha que desvanece (~900 ms) a cada deslize; coordenadas em pixels reais da tela.
- Controlado por broadcast da ponte: `br.mcf.atlas.overlay.ON|OFF|TAP(x,y)|SWIPE(x1,y1,x2,y2)|PING|STOP`. `ON/TAP/SWIPE` renovam o auto-desligar (3 min sem comando esconde a borda).
- Foreground service leve (tipo `specialUse`, notificação discreta) em prontidão após Leandro tocar "Ativar serviço" no app; pausa pela faixa esconde, loga `PAUSED_BY_USER` e trava religar por 60 s (salvo `force=true`) — kill switch continua sendo da ponte.
- Permissões: `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE(_SPECIAL_USE)`, `POST_NOTIFICATIONS`. **Sem INTERNET, sem coleta, sem leitura de tela** — o app só desenha.
- Build sem Gradle (aapt2 → javac → d8 → zipalign → apksigner), `build.sh` reproduzível; `apksigner verify` OK (v2/v3), `aapt2 dump badging` conferido, build rodado 2×.

### Artefato

- APK: `~/Aplicativos/atlas-phone-bridge/overlay/atlas-overlay.apk` no leo-N43SM (cópia no workspace do Atlas: `~/workspace/atlas-phone-overlay/atlas-overlay.apk`)
- Tamanho: 20.957 bytes · sha256 `5e57bb3d8cc02c892f497d4132d8bb657fefbf0a16a7d65a7d5e43e29b828262` (conferido no leo-N43SM após a cópia; hash muda a cada rebuild)
- Fonte + README + `build.sh` no mesmo diretório `overlay/` do leo-N43SM (a ponte não é repo git; disco do leo em 98%, 3,1 G livres — build feito na VM do Muse, copiado só o pacote de ~31 KB)
- Assinatura: debug key local (não é chave de produção)

## Integração com a ponte (preparada, NÃO ativada)

Patch pronto em `~/Aplicativos/atlas-phone-bridge/overlay/bridge/phone-sh-overlay.patch` (sintaxe validada com `bash -n`, **não aplicado** ao `phone.sh` em produção):

- `phone.sh overlay on|off|status` — `on` cria a flag `OVERLAY_ENABLED` e manda broadcast ON; `off` manda OFF e remove a flag; `on` é bloqueado com kill switch `PAUSED` ativo.
- `tap`/`swipe` enviam broadcast `TAP`/`SWIPE` com as coordenadas antes do input — **só se a flag existir**; sem flag, comportamento idêntico ao atual.
- `phone.sh pause` também manda broadcast OFF.

Roteiro completo em `overlay/bridge/INSTALAR-QUANDO-LEANDRO-ACORDAR.md` no leo-N43SM.

## Como instalar (1 comando, só após OK de Leandro)

```bash
~/Aplicativos/atlas-phone-bridge/phone.sh install ~/Aplicativos/atlas-phone-bridge/overlay/atlas-overlay.apk
```

Depois, na tela do telefone: abrir "Borda do Atlas" → conceder "sobrepor a outros apps" → tocar "Ativar serviço". Aí aplicar o patch na ponte (com backup), `phone.sh overlay on` e provar borda + círculo + linha + pausa + auto-desligar com evidência.

## Aceite

- [x] Issue #640 + este snapshot + CHANGELOG em PR aberto, sem merge.
- [x] APK compilado/assinado, `apksigner verify` OK, sha256 registrado e conferido no leo-N43SM.
- [x] Fonte versionada no pacote + `build.sh` reproduzível.
- [x] Comando de instalação único documentado; integração preparada atrás de flag desligada.
- [ ] **Gate de Leandro ao acordar:** OK para instalar + conceder sobreposição + ativar flag na ponte; prova visual no aparelho (comportamento no ColorOS do RMX3491 só se confirma no aparelho — não testado em device real por decisão dele).
- [ ] Merge deste PR (R2).

## Risco / gates (DEC-067)

- R0: construção local do app/APK e documentação — feito.
- R1: este PR (revisor independente via levantamento do MESTRE).
- R2 (Leandro): merge; instalar no telefone; conceder `SYSTEM_ALERT_WINDOW`; ativar integração na ponte em produção.

## Limitações honestas

Não testado em aparelho real (aguardando OK): visual, faixa sobre a status bar e gestão de bateria/permissão do ColorOS só se confirmam no RMX3491. Se o processo do app morrer ou o telefone reiniciar, religar é abrir o app e tocar "Ativar serviço" (sem `BOOT_COMPLETED`, de propósito). Receiver de broadcast exportado: qualquer app pode ligar/esconder a borda — efeito só visual, sem coleta nem rede.
