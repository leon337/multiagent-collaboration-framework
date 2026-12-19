# MCF-MISSION-SHORTS-LAB-01 — Etapa 1: Loop Visual Fechado (First-to-Last Frame)

- **Missão / Issue:** `#639`
- **Data:** `2026-12-18`
- **Status Etapa 1:** `CHECK` (validado visualmente pelo operador humano)
- **Modelo / Custo:** `Gemini Omni 1.2 Flash` (`key_off`, `0 créditos`)
- **Formato alvo:** YouTube Shorts vertical `9:16`, `1080×1920`, `24 fps`

## 1. Resumo de Eficiência e Viradas de Chave

Em comparação à Fase 1, a execução autônoma desta etapa eliminou gargalos recorrentes de automação de navegador e falsos positivos por meio de três mudanças estruturais:

1. **Isolamento de janela (sem PWA concorrente):** operar o Google AI Studio em uma única janela principal do Chrome eliminou os timeouts de `55s` no conector de navegador (CDP) causados por disputa de foco com janela PWA.
2. **Drive Picker determinístico por URL + duplo clique:** colar a URL exata do arquivo na barra de busca do Drive Picker, pressionar `Enter` e aplicar duplo clique no card único filtrado inseriu cada âncora e fechou o modal em um único passo, sem depender de navegação visual na grade cross-origin.
3. **Gates objetivos de pré-voo e pós-condição:** cada etapa crítica exigiu prova verificável antes de avançar — contagem exata de tokens (`+259` por imagem), auditoria do payload no modal `Get code` (`'duration': '10s'`) e validação de streams/frames via `ffprobe`.

## 2. Descobertas Técnicas Promovidas

| Descoberta | Comportamento Verificado | Ação Determinística |
| --- | --- | --- |
| **Teto de interpolação (2 frames)** | `Gemini Omni 1.2 Flash` aceita até `15s` para texto-para-vídeo ou 1 frame âncora, mas impõe teto rígido de **`10s`** para *First-to-Last Frame* (2 frames). Pedir `15s` retorna `Interpolation duration 15 seconds exceeds maximum duration 10 seconds.` | Usar `10s` sempre que anexar 2 frames (`Início + Fim`). |
| **Herança de duração no `New chat`** | Abrir `New chat` herda a duração `15s` do chat anterior; digitar `10` no `spinbutton` sem limpar não comita o valor, e após enviar o turno o campo fica `disabled: true`. | Clicar em `Reset default settings` antes de escolher `Aspect ratio` e `Resolution`, e auditar `'duration': '10s'` em `Get code`. |
| **Gate anti-falso-positivo de anexo** | Cliques no iframe do Drive Picker podem falhar silenciosamente. | Exigir ambos os chips visíveis na caixa de prompt e salto exato de `+259 tokens` por imagem (`214` -> `473` -> `732 tokens`) antes de acionar `Run`. |
| **Desambiguação de download** | A tela de resultado exibe botões de download tanto nos frames de entrada quanto no vídeo gerado. | Selecionar explicitamente o controle `Download video` na árvore de acessibilidade. |
| **Corte de frames duplicados no loop** | Concatenar a Cena 2 crua duplica o frame de junção (meio) e o frame de retorno (loop), gerando micro-travamento de 2 frames. | Aplicar `trim=start_frame=1:end_frame=239` + `atrim` sincronizado (`0.041667s` a `9.958333s`) na Cena 2. |

## 3. Timeline Cronológica da Execução (18/12/2026 — BRT)

1. **Preparação das âncoras (antes das 13:40)**
   - Extraído o frame 0 da Cena 1 em PNG de arquivo (`943 KB`) e gerada versão compacta JPEG (`26 KB`, `360×640`) para o Drive Picker.
   - Padronizadas as duas âncoras em ordem cronológica (`01_INICIO_LastFrame_Cena1.jpg` e `02_FIM_FirstFrame_Cena1.jpg`) com upload binário `image/jpeg`.
2. **Falha #1 — Conflito PWA vs. Chrome principal**
   - **Sintoma:** Comandos no AI Studio estouravam timeout de `55s`.
   - **Causa raiz:** Disputa de foco/alvo CDP entre janela PWA do AI Studio e aba no Chrome principal.
   - **Correção:** Encerramento da janela PWA; resposta imediata na aba principal.
3. **Falha #2 — Primeiro teste de 2 frames em `15s`**
   - **Sintoma:** Após anexar ambos os frames (`732 tokens`), o modelo retornou `Interpolation duration 15 seconds exceeds maximum duration 10 seconds.`
   - **Causa raiz:** Limite rígido de `10s` para interpolação *First-to-Last Frame*.
   - **Correção:** Redefinição do alvo da Cena 2 v2 para `10s`.
4. **Falha #3 — Herança de duração no `New chat` (13:44)**
   - **Sintoma:** Novo turno disparado às `13:44` falhou após `12.4s` com o mesmo erro de `15 seconds`.
   - **Causa raiz:** `New chat` preservou `15s`, a digitação no `spinbutton` não comitou `10`, e o controle travou (`disabled: true`) após o envio.
   - **Correção:** Adoção do protocolo `New chat` -> `Reset default settings` -> seleção de `9:16` + `1080p` -> auditoria em `Get code`.
5. **Virada de chave — Pré-voo determinístico (13:48–13:50)**
   - Confirmado `'aspect_ratio': '9:16'` e `'duration': '10s'` diretamente no código exibido em `Get code`.
   - Anexados Frame 1 e Frame 2 via Drive URL + duplo clique; gate validado com 2 chips visíveis, `732 tokens` e `key_off`.
6. **Geração bem-sucedida em ~40s (13:50–13:51)**
   - Cena 2 v2 (apenas visual + SFX/foley, zero fala) concluída em ~40s (`2.4k IN | 86.9k OUT | 668 THINK`, `89.294 tokens` totais, `0 créditos`).
7. **Download cirúrgico e validação (`ffprobe`) (13:51)**
   - Vídeo baixado via `Download video` e validado: `h264 1080×1920 24fps`, `aac 48000 Hz stereo`, `10.03s`, `9.62 MB`.
8. **Montagem final sem travamento nas emendas (13:52)**
   - Montagem `Cena 1 (15.04s)` + `Cena 2 v2` com corte de `1 frame` no início e `1 frame` no fim (`libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart`, `aac 192k`).
   - Saída final validada via `ffprobe`: `24.96s` (`599 frames` exatos), `1080×1920`, `24 fps`, `aac 48 kHz stereo`, `26 MB`.
9. **Promoção de governança e validação humana (13:53–14:14)**
   - Procedimento validado promovido para a skill `ai-studio-4k-video-pipeline`.
   - Operador humano validou o loop visual (`CHECK`) e confirmou que a Cena 1 manteve narração nativa enquanto a Cena 2 v2 ficou sem fala conforme previsto.

## 4. Próxima Etapa do Roadmap

- **Etapa 2 — Camada de Narração Dedicada:** unificar 100% da voz do Short com vozes personalizadas no AI Studio (Master Clock *Audio-First*), removendo a narração nativa da Cena 1 para eliminar qualquer diferença de timbre e aplicar mixagem em 3 stems com ducking e alvo `-14 LUFS`.
