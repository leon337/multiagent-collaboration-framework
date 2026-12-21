---
name: mcf-aistudio-fixed-runner
description: Produz Shorts verticais 9:16 e vídeos multi-cena em menos de 4 minutos usando o runner determinístico local do Google AI Studio (aistudio-run) via Playwright CDP na porta 19333 com aceleração permanente de GPU AMD RX 580 VA-API e trava key_off (custo zero).
---

# MCF AI Studio Fixed Runner

Skill operacional para produzir vídeos verticais `9:16` em loop fechado (`25s`, `1080x1920`, `24fps`, 3 stems de áudio + legendas dinâmicas `.ass`) no host autorizado `leo-N43SM`, usando o perfil dedicado do Brave com 3 abas fixas (`http://127.0.0.1:19333`) e pós-produção permanente via **AMD RX 580 VA-API** (`/home/leo/.local/bin/ffmpeg`).

## Quando usar

- Produzir Shorts, Reels ou vídeos multi-cena no Google AI Studio com custo zero (`key_off`).
- Orquestrar Video (`Gemini Omni 1.2 Flash`), Narração (`Gemini 3.8 Flash TTS`, voz `Riko`) e Música (`Lyria 4`) sem depender de Google Drive nem cliques manuais.
- Validar saúde do ambiente (`aistudio-run --health`), auditar logs e entregar MP4 final verificado por `ffprobe` e `faster-whisper`.

## Pré-condições e Governança

- Autoridade humana final: `LEANDRO` (publicação externa no YouTube exige `HUMAN_GATE`).
- Trava obrigatória `key_off` (`No API key selected`) nas 3 abas antes de qualquer clique em `Run` ou `Generate`.
- Nunca subir `.venv`, cookies, perfis do Brave (`/home/leo/.local/share/aistudio-fixed-profile`) ou credenciais no Git.

## Fluxo determinístico

1. Validar saúde: `aistudio-run --health` (confirmar `cdp_up: true`, `missing_roles: []`, `key_off: true` nas 3 roles, `gpu_vaapi_device: true`, `ffmpeg_wrapper: true` e `resources.ok: true`). Se CDP estiver offline, rodar `aistudio-browser start`.
2. Criar o manifesto JSON em `/home/leo/Projetos/aistudio-studio/jobs/<project_id>.json` baseado em `tools/aistudio-fixed-runner/job.example.json`.
3. Disparar e acompanhar logs até `JOB_DONE_OK`: `aistudio-run --job /home/leo/Projetos/aistudio-studio/jobs/<project_id>.json --run 2>&1 | tee /tmp/<project_id>.log`.
4. Auditar o MP4 final (`<output_dir>/<project_id>_FINAL_Legendado.mp4`) com `ffprobe` (`1080x1920`, `24fps`, `h264`, `aac 48kHz stereo`) e transcrição dos primeiros 8-9s via `faster-whisper` direto no MP4 final para provar que a narração está audível.
5. Checar disco livre (`df -h /`) e propor limpeza de intermediários se `/` ficar abaixo de 4 GB livres.

## Referências

- Código-fonte: `tools/aistudio-fixed-runner/`
- Capability: `context/capabilities/aistudio-fixed-runner-local.yaml`
- Runbook completo e lições aprendidas: `docs/operations/MCF-AISTUDIO-FIXED-RUNNER.md`
