# AI Studio Fixed Runner (`tools/aistudio-fixed-runner`)

Runner local determinístico (Playwright over CDP na porta `19333`) + pipeline de pós-produção em GPU (**AMD RX 580 VA-API**) para produzir Shorts verticais `9:16` em menos de 4 minutos no Google AI Studio com custo zero (`key_off`).

## Arquivos

- `aistudio-browser`: inicia/verifica/para o Brave dedicado com 3 abas fixas (`Video`, `Audio/TTS`, `Music/Lyria 4`).
- `aistudio-run`: CLI principal (`start|status|stop|--health|--job <file.json> [--run]|--postprod <file.json>`).
- `aistudio_runner.py`: automação Playwright CDP com trava `key_off`, extração direta de `<video>` via `blob:`, recarga limpa de `New chat` e fallback de erro.
- `postprod_gpu.py`: concatenação em loop (`h264_vaapi`), mixagem 3 stems com `asplit=3` + sidechain ducking, alinhamento `faster-whisper`, geração de legendas `.ass` e queima final em hardware.
- `selectors.json`: URLs fixas, seletores e limites de recursos (`RAM >= 2.0 GB`, `Disco >= 1.2 GB`).
- `job.example.json`: modelo de manifesto para novos vídeos.

## Instalação local (sem `.venv` no Git)

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
chmod +x aistudio-browser aistudio-run aistudio_runner.py postprod_gpu.py
ln -sf "$(pwd)/aistudio-browser" ~/.local/bin/aistudio-browser
ln -sf "$(pwd)/aistudio-run" ~/.local/bin/aistudio-run
```

Consulte o runbook completo em `docs/operations/MCF-AISTUDIO-FIXED-RUNNER.md`.
