# MCF AI Studio Fixed Runner — Base de Conhecimento e Runbook Operacional

**Capability ID:** `mcf.aistudio.fixed_runner.local.v1`  
**Skill ID:** `MCF-AISTUDIO-FIXED-RUNNER`  
**Host validado:** `leo-N43SM` (Ubuntu/Linux Mint, AMD Radeon RX 580)  
**Código-fonte no MCF:** `tools/aistudio-fixed-runner/`

## 1. Problema resolvido e ganho real medido

Antes desta arquitetura, produzir um YouTube Short de 25s no Google AI Studio levava **~1h20–1h30+** devido a cliques manuais no navegador, upload de anchor frames via Google Drive, diálogos GTK bloqueantes, abas perdendo sessão e renderização em CPU (`libx264`) que saturava RAM (94%) e Swap (100%).

Com o **AI Studio Fixed Runner (`aistudio-studio`)**:
- **Tempo total ponta a ponta validado (`exp05-doomsday`):** **`3 min 53 s` (`233,16 s`)** com **zero intervenção humana**.
- **Pós-produção completa na GPU AMD RX 580 (`h264_vaapi`):** **`25–31 s`** (concatenação em loop + mixagem 3 stems com sidechain ducking + alinhamento `faster-whisper` + legendas `.ass` + queima final em hardware).
- **Custo de API:** **Zero créditos** (`key_off` obrigatório nas 3 abas).

## 2. Arquitetura determinística

1. **Brave dedicado (`aistudio-browser`):** sobe uma instância isolada em `/home/leo/.local/share/aistudio-fixed-profile` com CDP local exclusivo em `http://127.0.0.1:19333` e 3 abas fixas:
   - **Video (`Gemini Omni 1.2 Flash`):** `https://aistudio.google.com/prompts/new_chat?model=gemini-omni-1.2-flash`
   - **Audio (`Gemini 3.8 Flash TTS`):** `https://aistudio.google.com/generate-speech?pli=1`
   - **Music (`Lyria 4`):** `https://aistudio.google.com/new_music?model=lyria-4`
2. **Engine Playwright CDP (`aistudio_runner.py`):**
   - Valida recursos (`RAM >= 2.0 GB`, `Disco / >= 1.2 GB`), CDP ativo e `key_off: true` antes de clicar em qualquer botão.
   - Orquestra: **Lyria 4 (trilha)** → **Gemini 3.8 Flash TTS (voz `Riko`)** → **Cena 1 (`15s`, `9:16`, `1080p`)** → extração local dos **anchor frames** (`start`/`end`) → **Cena 2 (`10s`, loop fechado)** → **`postprod_gpu.py`**.
3. **Aceleração GPU permanente sem `sudo` (`/home/leo/.local/bin/ffmpeg`):**
   - `mesa-va-drivers` 25.2.8 exige `libva2 >= 2.22.0`, enquanto o sistema base tinha `2.20.0`.
   - Solução sem `sudo`: `libva2_2.22.0-3` e `libva-drm2_2.22.0-3` extraídos via `dpkg-deb -x` em `/home/leo/.local/lib/vaapi-compat/usr/lib/x86_64-linux-gnu/`.
   - O wrapper `/home/leo/.local/bin/ffmpeg` injeta `LD_LIBRARY_PATH` apenas no processo do `ffmpeg.real`, mantendo o resto do sistema limpo.

## 3. Lições aprendidas e correções críticas (obrigatório para todos os agentes)

| Falha observada em produção | Causa raiz | Correção definitiva aplicada |
| :--- | :--- | :--- |
| Botão `Download video` travava o runner | Brave abria diálogo GTK nativo *"quer salvar"* | Extração direta do `<video>` via `blob:` (`fetch(v.src)` → `arrayBuffer` → disco em ~3s). |
| Narração sumia do MP4 final (só música + SFX) | `asplit=2[vo_sc][vo_mix]` reutilizava `[vo_mix]` no `sidechaincompress` e no `amix` | Troca permanente para `asplit=3[vo_sc1][vo_sc2][vo_mix]` no `postprod_gpu.py`. |
| Timeout 30s no `textarea` do TTS | Modal de seleção de voz deixava `.cdk-overlay-backdrop` aberto | Verificar voz atual antes de abrir modal e sempre enviar `Escape` após selecionar. |
| Campo `Video duration` ficava `disabled` na Cena 2 | Chat do Gemini Omni trava duração após o 1º vídeo | Recarregar `about:blank` → `new_chat?model=gemini-omni-1.2-flash` antes de cada cena. |
| Detecção falsa de vídeo pronto | Cards da home continham `<video>` de preview (`vids.length > prevCount` falhava) | Rastrear apenas novas URLs `blob:` ausentes antes do clique em `Run`. |
| Reutilização da aba Lyria 4 baixava música antiga | Condição `audio_cnt > 0` disparava no `<audio>` da rodada anterior | Comparar sempre `audio_cnt > before_audio` e `cur_dl > before_dl`. |
| `Failed to create interaction stream: permission denied` | Anchor frames contendo rostos/pessoas ou sessão suja com `key_off` | Detecção imediata do banner de erro + fallback automático em `New chat` limpo sem anchor frames. Evitar rostos humanos reais nos prompts. |

## 4. Comandos padrão de operação

```bash
# 1. Subir ou verificar o Brave dedicado (porta 19333)
aistudio-browser start
aistudio-browser status

# 2. Auditoria completa (CDP, 3 abas, key_off, GPU RX 580, RAM e disco)
aistudio-run --health

# 3. Executar um job completo ponta a ponta e gravar log
aistudio-run --job /home/leo/Projetos/aistudio-studio/jobs/meu_short.json --run 2>&1 | tee /tmp/meu_short.log

# 4. Re-executar apenas a pós-produção GPU
aistudio-run --postprod /home/leo/Projetos/aistudio-studio/jobs/meu_short.json
```

## 5. Checklist de QA pós-execução

1. Confirmar `JOB_DONE_OK` no log.
2. Rodar `ffprobe` no `*_FINAL_Legendado.mp4`: `1080x1920`, `24 fps`, `h264`, `aac 48000 Hz stereo`, `~25.0s`.
3. Rodar `faster-whisper` nos primeiros 8–9s do MP4 final para provar objetivamente que a narração está audível na mixagem final.
4. Checar `df -h /` e limpar intermediários (`cena1.mp4`, `cena2_loop_10s.mp4`, `loop_25s.mp4`, `mix_3stems_v4.mp4`, `voice_trimmed.wav`) se `/` estiver acima de 95%.
