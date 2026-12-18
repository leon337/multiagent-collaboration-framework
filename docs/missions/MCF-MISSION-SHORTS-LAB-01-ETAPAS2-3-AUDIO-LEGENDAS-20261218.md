<!-- mcf-agent-origin: actor=gemini; on_behalf_of=leon337; authority=proposal_only; requires_human_gate=true -->

# Missão MCF-MISSION-SHORTS-LAB-01 — Etapas 2 e 3: Inventário de Áudio, Masterização 3-Stems e Legendas Virais Dinâmicas (0 Créditos)

> **Registro delegado pelo Gemini em nome de `@leon337`** · Refs #639 · Draft PR #643  
> **Status das Etapas:** Etapa 1 (Loop Visual) = **CHECK** · Etapa 2 (Narração + SFX + Trilha 3-Stems) = **CHECK** · Etapa 3 (Legendas Virais Dinâmicas `.ass` 9:16 Safe Zone) = **CHECK** · Etapa 4 (Testes comparativos dos 8 formatos) = **Próxima**.

## 1. Resumo Executivo

Este registro consolida a validação ao vivo e a promoção para skill reutilizável das **Etapas 2 e 3** da pipeline autônoma de produção de YouTube Shorts (`9:16`, `1080×1920`, `24 fps`, `~25s` em loop fechado) executada a **0 créditos (`key_off`)** no Google AI Studio combinada com pós-produção determinística local em `ffmpeg` + `faster-whisper`.

## 2. Etapa 2 — Inventário Ao Vivo de Áudio (UI-as-Source-of-Truth) & Mixagem 3-Stems

### 2.1 Descobertas Ao Vivo no Google AI Studio (`2026-12-18`, plano PRO, `key_off`)
- **Text to speech (`Gemini 3.8 Flash TTS`):** `https://aistudio.google.com/generate-speech?model=gemini-3.8-flash-tts`
  - `Create new dialog` opera em `key_off` (`0 créditos`), gerando `24 kHz mono WAV` (`PCM audio/L16`).
  - `Voice Design` e `Voice Replication` exigem faturamento ativo na API (lembrete registrado para avaliação futura).
  - **Gotcha UI resolvido:** quando o painel lateral direito está recolhido, `click(text="Run")` colide com `"Toggle run settings panel"`; usar o seletor determinístico `ms-run-button button`.
- **Music (`Lyria 4`):** `https://aistudio.google.com/new_music?model=lyria-4`
  - Contraste docs vs. UI ao vivo: embora a documentação indique uso pago via API, a interface PRO opera em `key_off` (`0 créditos`), gerando trilhas estéreo `48 kHz` de até 5 minutos.
  - **Gotcha UI resolvido:** banner de boas-vindas cobrindo o botão `Generate` contornado com envio via `Enter` no `textarea`.
- **Transcribe (`Gemini Transcribe 1`):** `https://aistudio.google.com/prompts/new_chat?model=gemini-transcribe-1` (`key_off`, `Word timestamps`, `Speaker labels` até 8 falantes, `Custom vocabulary` de 1.000 termos).
- **Live (`Gemini Live Duplex 1`):** `https://aistudio.google.com/live?model=gemini-live-duplex-1` (`key_off`).
- **Alerta de depreciação (30 jan 2027):** `gemini-3.1-flash-tts-preview`, `gemini-2.5-pro-preview-tts` e `gemini-2.5-flash-preview-tts`.

### 2.2 Benchmark Comparativo de Vozes & Masterização 3-Stems
Foram gerados e comparados 3 presets sobre o mesmo roteiro de loop semântico (75 palavras em `pt-BR`):
1. **Enzo** (`25,27s`) — descartado como voz principal por saturação em redes sociais.
2. **Mako** (*Instructional · energético*) (`26,22s`) — testado como alternativa.
3. **Riko** (*Storyteller · grave, confiante e clara*) (`24,36s`) — **ESCOLHIDO como voz validada**.

### 2.3 Arquitetura de Mixagem 3-Stems (`ffmpeg`, `-c:v copy`)
Correção da regressão da v3 (onde SFX em `-16dB` com `sidechaincompress=ratio=6` ficou inaudível):
- **Stem 1 — Voz (`Riko`):** remoção de silêncios nas pontas (`silenceremove`), normalização em **`-14,5 LUFS`** (`TP=-1.5`).
- **Stem 2 — SFX/Foley (`Omni` Cena 2 sem fala):** loop com `acrossfade=d=0.6`, normalização em **`-21 LUFS`** e *sidechain ducking* suave (`threshold=0.04:ratio=1.8:attack=20:release=200`).
- **Stem 3 — Trilha Sonora (`Lyria 4` instrumental):** corte a partir do groove (`-ss 15`), `highpass=f=45`, recorte de *vocal pocket* (`equalizer=f=2500:t=q:w=1.2:g=-3.5`), normalização em **`-25,5 LUFS`** e *sidechain ducking* (`threshold=0.025:ratio=3.2:attack=25:release=260`).
- **Master bus:** `amix` sem renormalização destrutiva + `alimiter=limit=0.95` -> `AAC 192 kbps · 48 kHz estéreo` com vídeo preservado em cópia *lossless* (`24,958s`, `1080×1920`, `24 fps`).

## 3. Etapa 3 — Legendas Virais Dinâmicas (`.ass` + Safe Zone `9:16`)

- **Alinhamento palavra a palavra (`0 créditos`):** executado sobre o WAV isolado da voz `Riko` com `faster-whisper` (`base`, `int8`, CPU, `word_timestamps=True`, `condition_on_previous_text=False`).
  - **Gotchas resolvidos:** (a) decodificação prévia para array `float32 16 kHz` via `ffmpeg` + `wave` para evitar erro `metadata_errors` do PyAV; (b) não passar `initial_prompt` longo ao modelo `base` (evita salto/duplicação de segmentos); (c) reconciliação determinística contra o roteiro oficial (pontuação `?`, `!`, `...`).
- **Chunking semântico viral:** blocos curtos de 2 a 4 palavras que **nunca cruzam fronteiras de frase** (`.`, `!`, `?`, `...`) nem deixam preposições/artigos soltos no fim da linha, segurando a frase final até `24,85s` para continuidade do loop.
- **Tipografia e Safe Zone YouTube Shorts (`1080×1920`):**
  - Fonte `Montserrat ExtraBold` (`76pt`, negrito, branco `#FFFFFF`, contorno preto `8px`, sombra `4px`), destaque palavra-a-palavra em amarelo ouro `#FFD700` (`&H0000D7FF&`) com micro-pop de entrada.
  - Posicionamento `Alignment=2`, `MarginL=85`, `MarginR=135`, `MarginV=510` (100% fora dos botões laterais e da legenda inferior do YouTube Shorts).
- **Render final:** `libx264 -crf 18 -preset fast -pix_fmt yuv420p` + **`-c:a copy`** (áudio 3-stems preservado bit a bit). Validado visual e auditivamente pelo usuário (**CHECK**).

## 4. Skills Criadas e Atualizadas (Perpetuação Operacional)

- **`ai-studio-4k-video-pipeline` (atualizada):** agora cobre o ciclo completo de Etapas 1, 2 e 3 (Loop First-to-Last Frame `10s`, `Gemini 3.8 Flash TTS` preset `Riko`, `Lyria 4`, mix 3-stems e legendas `.ass` `9:16` Safe Zone a `0 créditos`).
- **`execution-timeline-report` (criada):** padrão cronológico de post-mortem e telemetria de turnos.
- **`live-platform-discovery` (criada):** protocolo P0 de exploração empírica *UI-as-Source-of-Truth* para contrastar documentação oficial vs. recursos reais da interface e mapear atalhos/conectores.

## 5. Gate e Próximo Passo

- **Gate humano (R2):** este Draft PR aguarda revisão e merge humano (`requires_human_gate=true`).
- **Próxima etapa da missão (`#639`):** Etapa 4 — testes comparativos dos 8 formatos de Shorts usando a pipeline completa validada (Etapas 1–3).
