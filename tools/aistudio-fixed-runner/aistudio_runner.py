#!/usr/bin/env python3
"""Engine deterministica (Playwright over CDP) para Google AI Studio fixo (porta 19333)."""
import base64
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = Path("/home/leo/Projetos/aistudio-studio")
SELECTORS = json.loads((BASE / "selectors.json").read_text(encoding="utf-8"))
CDP_URL = SELECTORS["cdp_url"]
DOWNLOAD_DIR = Path(SELECTORS["download_dir"])
FFMPEG = "/home/leo/.local/bin/ffmpeg"
FFPROBE = "/home/leo/.local/bin/ffprobe"


def log(msg: str):
    ts = time.strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def check_resources():
    mem_avail_kb = 0
    for line in Path("/proc/meminfo").read_text().splitlines():
        if line.startswith("MemAvailable:"):
            mem_avail_kb = int(line.split()[1])
            break
    ram_gb = mem_avail_kb / (1024 * 1024)
    disk_gb = shutil.disk_usage("/").free / (1024 ** 3)
    min_ram = SELECTORS["resources"]["min_ram_gb"]
    min_disk = SELECTORS["resources"]["min_disk_gb"]
    return {
        "ram_avail_gb": round(ram_gb, 2),
        "disk_free_gb": round(disk_gb, 2),
        "min_ram_gb": min_ram,
        "min_disk_gb": min_disk,
        "ok": (ram_gb >= min_ram) and (disk_gb >= min_disk),
    }


def enable_silent_downloads(ctx, page, target_dir: Path):
    target_dir.mkdir(parents=True, exist_ok=True)
    cdp = ctx.new_cdp_session(page)
    cdp.send("Browser.setDownloadBehavior", {
        "behavior": "allow",
        "downloadPath": str(target_dir),
        "eventsEnabled": True,
    })
    return cdp


def is_key_off(page) -> bool:
    try:
        txt = page.evaluate("() => document.body ? document.body.innerText : ''")
    except Exception:
        return False
    if any(bad in txt for bad in SELECTORS["key_on_danger_indicators"]):
        return False
    return any(ok in txt for ok in SELECTORS["key_off_indicators"])


def assert_key_off(page, role: str):
    if not is_key_off(page):
        raise RuntimeError(f"TRAVA KEY_OFF: aba '{role}' nao confirmou modo gratuito (No API key selected).")


def map_pages(ctx):
    found = {}
    for role, cfg in SELECTORS["tabs"].items():
        for pg in ctx.pages:
            u = pg.url or ""
            if "accounts.google.com" in u or "prompt-access-restricted" in u:
                continue
            if any(m in u for m in cfg["url_match"]):
                if pg not in found.values():
                    found[role] = pg
                    break
    return found


def select_mat_option(page, aria_label: str, option_text: str):
    sel = page.locator(f'mat-select[aria-label="{aria_label}"]').first
    if sel.count() == 0:
        log(f"WARN: mat-select '{aria_label}' nao encontrado")
        return False
    current = (sel.inner_text() or "").strip()
    if option_text.lower() in current.lower():
        log(f"  {aria_label}: ja esta em '{current}'")
        return True
    sel.click()
    time.sleep(0.5)
    opt = page.locator("mat-option", has_text=option_text).first
    if opt.count() > 0:
        opt.click()
        time.sleep(0.4)
        log(f"  {aria_label}: alterado para '{option_text}'")
        return True
    page.keyboard.press("Escape")
    log(f"WARN: opcao '{option_text}' nao encontrada em '{aria_label}'")
    return False


def set_video_duration(page, seconds: int):
    inp = page.locator('input[type="text"][aria-label="Video duration in seconds"]').first
    if inp.count() == 0:
        log("WARN: input de duracao de video nao encontrado")
        return False
    inp.click()
    inp.fill(str(seconds))
    inp.press("Enter")
    time.sleep(0.3)
    log(f"  duracao: {seconds}s")
    return True


def click_download_and_wait(page, out_dir: Path, dest_path: Path, btn_selectors: list, exts: tuple, timeout_s: int = 240):
    before = set(out_dir.glob("*"))
    before_dl = set(DOWNLOAD_DIR.glob("*")) if DOWNLOAD_DIR.exists() else set()
    deadline = time.time() + timeout_s
    clicked = False
    while time.time() < deadline:
        # 1) Procurar botao de download novo/visivel
        if not clicked:
            for sel in btn_selectors:
                loc = page.locator(sel)
                if loc.count() > 0:
                    last_btn = loc.last
                    try:
                        if last_btn.is_visible() and not last_btn.is_disabled():
                            log(f"  clicando download via '{sel}'")
                            last_btn.click()
                            clicked = True
                            break
                    except Exception:
                        pass
        # 2) Checar arquivo novo em out_dir ou DOWNLOAD_DIR
        for folder, prev in ((out_dir, before), (DOWNLOAD_DIR, before_dl)):
            if not folder.exists():
                continue
            current = set(folder.glob("*"))
            new_files = [
                f for f in (current - prev)
                if f.is_file() and f.suffix.lower() in exts and not f.name.endswith(".crdownload")
            ]
            if new_files:
                candidate = max(new_files, key=lambda x: x.stat().st_mtime)
                s1 = candidate.stat().st_size
                time.sleep(1.2)
                if candidate.exists() and candidate.stat().st_size == s1 and s1 > 1000:
                    if candidate.resolve() != dest_path.resolve():
                        shutil.move(str(candidate), str(dest_path))
                    log(f"  arquivo salvo: {dest_path.name} ({s1 / 1024:.1f} KB)")
                    return dest_path
        time.sleep(2.0)
    raise TimeoutError(f"Timeout ({timeout_s}s) aguardando download de {dest_path.name}")


def generate_music(page, prompt: str, out_dir: Path, dest_path: Path):
    log("STEP MUSIC: iniciando Lyria 4...")
    page.bring_to_front()
    time.sleep(1.0)
    assert_key_off(page, "music")
    before_dl = page.locator("button[aria-label*='Download'], button:has-text('Download'), a[download]").count()
    before_audio = page.locator("audio").count()
    before_audio_srcs = page.evaluate("() => Array.from(document.querySelectorAll('audio')).map(a => a.src || a.currentSrc || '')")
    ta = page.locator("textarea").first
    ta.wait_for(state="visible", timeout=10000)
    ta.click()
    ta.fill(prompt)
    time.sleep(0.4)
    gen_btn = page.locator("button:has-text('Generate')").first
    if gen_btn.count() == 0:
        gen_btn = page.locator("button:has-text('Run')").first
    gen_btn.click()
    log("  Generate clicado no Lyria 4, aguardando audio...")
    deadline = time.time() + 180
    while time.time() < deadline:
        cur_dl = page.locator("button[aria-label*='Download'], button:has-text('Download'), a[download]").count()
        audio_cnt = page.locator("audio").count()
        cur_srcs = page.evaluate("() => Array.from(document.querySelectorAll('audio')).map(a => a.src || a.currentSrc || '')")
        src_changed = any(s and (s not in before_audio_srcs) for s in cur_srcs)
        if cur_dl > before_dl or audio_cnt > before_audio or src_changed:
            time.sleep(1.5)
            break
        time.sleep(2.5)
    return click_download_and_wait(
        page, out_dir, dest_path,
        ["button[aria-label*='Download']", "button:has-text('Download')", "a[download]"],
        (".mp3", ".wav", ".m4a", ".ogg", ".flac"),
        timeout_s=120,
    )


def generate_tts(page, script: str, voice: str, out_dir: Path, dest_path: Path):
    log("STEP AUDIO: iniciando Gemini 3.8 Flash TTS...")
    page.bring_to_front()
    time.sleep(1.0)
    assert_key_off(page, "audio")
    if page.locator("textarea").count() == 0:
        create_btn = page.get_by_text("Create new dialog").first
        if create_btn.count() > 0:
            create_btn.click()
            time.sleep(1.5)
    if voice:
        spk = page.locator("button:has-text('Speaker 1')").first
        if spk.count() > 0:
            cur_spk = (spk.inner_text() or "").strip()
            if voice.lower() in cur_spk.lower():
                log(f"  voz ja selecionada: {voice}")
            else:
                spk.click()
                time.sleep(0.6)
                opt = page.locator(".cdk-overlay-pane").get_by_text(voice, exact=False).first
                if opt.count() > 0:
                    opt.click()
                    time.sleep(0.4)
                    log(f"  voz selecionada: {voice}")
                else:
                    log(f"  WARN: voz '{voice}' nao encontrada, mantendo padrao")
                page.keyboard.press("Escape")
                time.sleep(0.4)
    before_dl = page.locator("button[aria-label*='Download'], button:has-text('Download'), a[download]").count()
    before_audio = page.locator("audio").count()
    before_audio_srcs = page.evaluate("() => Array.from(document.querySelectorAll('audio')).map(a => a.src || a.currentSrc || '')")
    ta = page.locator("textarea").first
    ta.wait_for(state="visible", timeout=10000)
    ta.click()
    ta.fill(script)
    time.sleep(0.4)
    page.locator("button:has-text('Run')").first.click()
    log("  Run clicado no TTS, aguardando audio...")
    deadline = time.time() + 180
    while time.time() < deadline:
        cur_dl = page.locator("button[aria-label*='Download'], button:has-text('Download'), a[download]").count()
        audio_cnt = page.locator("audio").count()
        cur_srcs = page.evaluate("() => Array.from(document.querySelectorAll('audio')).map(a => a.src || a.currentSrc || '')")
        src_changed = any(s and (s not in before_audio_srcs) for s in cur_srcs)
        if cur_dl > before_dl or audio_cnt > before_audio or src_changed:
            time.sleep(1.5)
            break
        time.sleep(2.5)
    return click_download_and_wait(
        page, out_dir, dest_path,
        ["button[aria-label*='Download']", "button:has-text('Download')", "a[download]"],
        (".wav", ".mp3", ".m4a", ".ogg"),
        timeout_s=120,
    )


def generate_video_scene(page, label: str, prompt: str, duration_s: int, out_dir: Path, dest_path: Path, anchor_files=None):
    log(f"STEP VIDEO ({label}): iniciando Gemini Omni 1.2 Flash ({duration_s}s)...")
    page.bring_to_front()
    time.sleep(0.8)
    # Sempre abrir um New chat limpo quando o chat atual ja foi usado (input disabled ou ja tem mensagens/erros)
    needs_fresh = ("new_chat" not in (page.url or ""))
    if not needs_fresh:
        try:
            inp_dur = page.locator('input[type="text"][aria-label="Video duration in seconds"]').first
            if inp_dur.count() == 0 or inp_dur.is_disabled():
                needs_fresh = True
        except Exception:
            needs_fresh = True
    if needs_fresh:
        log("  recarregando New chat limpo do Gemini Omni 1.2 Flash...")
        page.goto("about:blank")
        page.goto(SELECTORS["tabs"]["video"]["open_url"], wait_until="domcontentloaded", timeout=25000)
        page.locator("textarea").first.wait_for(state="visible", timeout=20000)
        time.sleep(1.5)
    assert_key_off(page, "video")
    select_mat_option(page, "Aspect ratio", "9:16")
    select_mat_option(page, "Video Resolution", "1080p")
    set_video_duration(page, duration_s)
    if anchor_files:
        fi = page.locator("input[type='file']").first
        fi.set_input_files([str(f) for f in anchor_files])
        log(f"  anchor frames enviados: {[Path(f).name for f in anchor_files]}")
        time.sleep(2.0)
    before_dl = page.locator("button[aria-label*='Download'], button:has-text('Download video'), a[download]").count()
    before_srcs = page.evaluate("() => Array.from(document.querySelectorAll('video')).map(v => v.src || v.currentSrc || '').filter(u => u.startsWith('blob:'))")
    ta = page.locator("textarea").first
    ta.wait_for(state="visible", timeout=10000)
    ta.click()
    ta.fill(prompt)
    time.sleep(0.5)
    page.locator("button:has-text('Run')").first.click()
    log(f"  Run clicado ({label}), aguardando render no AI Studio...")
    deadline = time.time() + 360
    while time.time() < deadline:
        info = page.evaluate("""(prevSrcs) => {
            const txt = (document.body && document.body.innerText) ? document.body.innerText : '';
            const lines = txt.split(String.fromCharCode(10));
            const errLine = lines.find(l => /Failed to create interaction stream|Permiss[aã]o negada|Permission denied|Something went wrong|An internal error/i.test(l));
            const vids = Array.from(document.querySelectorAll('video')).filter(v => {
                const u = v.src || v.currentSrc || '';
                return u.startsWith('blob:') && !prevSrcs.includes(u);
            });
            if (vids.length > 0) {
                const v = vids[vids.length - 1];
                const u = v.src || v.currentSrc || '';
                return {ok: (v.readyState >= 1), url: u, w: v.videoWidth, h: v.videoHeight, dur: v.duration};
            }
            if (errLine) {
                return {ok: false, error: errLine};
            }
            return {ok: false};
        }""", before_srcs)
        if info.get("error"):
            raise RuntimeError(f"AI_STUDIO_ERROR ({label}): {info['error']}")
        if info.get("ok"):
            log(f"  video pronto ({info.get('w')}x{info.get('h')}, {info.get('dur', 0):.2f}s), extraindo blob...")
            b64 = page.evaluate("""async () => {
                const v = Array.from(document.querySelectorAll('video')).pop();
                const resp = await fetch(v.src || v.currentSrc);
                const buf = await resp.arrayBuffer();
                const bytes = new Uint8Array(buf);
                let bin = '';
                const chunk = 0x8000;
                for (let i = 0; i < bytes.length; i += chunk) {
                    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
                }
                return btoa(bin);
            }""")
            data = base64.b64decode(b64)
            dest_path.write_bytes(data)
            log(f"  arquivo salvo via blob: {dest_path.name} ({len(data) / 1024 / 1024:.2f} MB)")
            return dest_path
        time.sleep(3.0)
    raise TimeoutError(f"Timeout aguardando render de {dest_path.name}")


def extract_anchor_frames(scene1: Path, out_dir: Path):
    dur = float(subprocess.check_output([
        FFPROBE, "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(scene1),
    ], text=True).strip())
    start_jpg = out_dir / "anchor_01_start.jpg"
    end_jpg = out_dir / "anchor_02_end.jpg"
    subprocess.run([FFMPEG, "-y", "-v", "error", "-ss", f"{max(0.0, dur - 0.1):.3f}", "-i", str(scene1), "-frames:v", "1", "-q:v", "2", str(start_jpg)], check=True)
    subprocess.run([FFMPEG, "-y", "-v", "error", "-ss", "0.0", "-i", str(scene1), "-frames:v", "1", "-q:v", "2", str(end_jpg)], check=True)
    log(f"  anchor frames extraidos ({dur:.2f}s -> start/end)")
    return start_jpg, end_jpg


def health():
    res = check_resources()
    browser_info = {"cdp_up": False, "silent_download": False, "roles": {}}
    try:
        with sync_playwright() as p:
            b = p.chromium.connect_over_cdp(CDP_URL)
            ctx = b.contexts[0]
            enable_silent_downloads(ctx, ctx.pages[0], DOWNLOAD_DIR)
            browser_info["cdp_up"] = True
            browser_info["silent_download"] = True
            browser_info["tab_count"] = len(ctx.pages)
            roles = map_pages(ctx)
            for role, pg in roles.items():
                browser_info["roles"][role] = {
                    "url": pg.url,
                    "key_off": is_key_off(pg),
                    "run_btns": pg.locator("button:has-text('Run'), button:has-text('Generate')").count(),
                    "textareas": pg.locator("textarea").count(),
                    "file_inputs": pg.locator("input[type='file']").count(),
                }
            browser_info["missing_roles"] = [r for r in SELECTORS["tabs"] if r not in roles]
    except Exception as e:
        browser_info["error"] = str(e)

    report = {
        "resources": res,
        "browser": browser_info,
        "gpu_vaapi_device": os.path.exists("/dev/dri/renderD128"),
        "ffmpeg_wrapper": os.path.exists("/home/leo/.local/bin/ffmpeg.real"),
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    all_key_off = all(v.get("key_off") for v in browser_info.get("roles", {}).values()) if browser_info.get("roles") else False
    return 0 if (res["ok"] and browser_info["cdp_up"] and all_key_off) else 1


def run_job(job_path: Path, execute: bool):
    if not job_path.exists():
        log(f"ERRO: job nao encontrado: {job_path}")
        return 2
    res = check_resources()
    if not res["ok"]:
        log(f"ABORTADO: recursos insuficientes -> {res}")
        return 3
    job = json.loads(job_path.read_text(encoding="utf-8"))
    out_dir = Path(job["output_dir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    fmt = job.get("format", {})
    s1_dur = int(fmt.get("scene1_duration_s", 15))
    s2_dur = int(fmt.get("scene2_duration_s", 10))

    with sync_playwright() as p:
        b = p.chromium.connect_over_cdp(CDP_URL)
        ctx = b.contexts[0]
        enable_silent_downloads(ctx, ctx.pages[0], out_dir)
        roles = map_pages(ctx)
        missing = [r for r in ("video", "audio", "music") if r not in roles]
        if missing:
            log(f"ERRO: roles ausentes: {missing}")
            return 4
        for role, pg in roles.items():
            assert_key_off(pg, role)
        if not execute:
            print(json.dumps({
                "status": "PREFLIGHT_OK",
                "output_dir": str(out_dir),
                "roles_ready": list(roles.keys()),
                "silent_download_dir": str(out_dir),
            }, ensure_ascii=False, indent=2))
            return 0

        # Ordem: 1) Music (rapido) -> 2) TTS (rapido) -> 3) Scene 1 -> 4) Anchor -> 5) Scene 2
        music_path = out_dir / "trilha_lyria4_v1.mp3"
        voice_path = out_dir / "narracao_riko_v1.wav"
        scene1_path = out_dir / "cena1.mp4"
        scene2_path = out_dir / "cena2_loop_10s.mp4"

        if not music_path.exists():
            generate_music(roles["music"], job["music"]["prompt"], out_dir, music_path)
        else:
            log("STEP MUSIC: ja existe, pulando.")

        if not voice_path.exists():
            generate_tts(roles["audio"], job["narration"]["script"], job["narration"].get("voice", ""), out_dir, voice_path)
        else:
            log("STEP AUDIO: ja existe, pulando.")

        if not scene1_path.exists():
            generate_video_scene(roles["video"], "scene1", job["scene1"]["prompt"], s1_dur, out_dir, scene1_path)
        else:
            log("STEP VIDEO (scene1): ja existe, pulando.")

        a_start, a_end = extract_anchor_frames(scene1_path, out_dir)
        if not scene2_path.exists():
            try:
                generate_video_scene(roles["video"], "scene2_loop", job["scene2_loop"]["prompt"], s2_dur, out_dir, scene2_path, anchor_files=[a_start, a_end])
            except RuntimeError as e:
                if "permission denied" in str(e).lower() or "permissão negada" in str(e).lower():
                    log(f"  WARN: {e} -> retry automatico em New chat sem anchor_files (evitando bloqueio de frame com pessoas/permissao)...")
                    roles["video"].goto(SELECTORS["tabs"]["video"]["open_url"], wait_until="domcontentloaded", timeout=25000)
                    roles["video"].locator("textarea").first.wait_for(state="visible", timeout=20000)
                    time.sleep(1.2)
                    generate_video_scene(roles["video"], "scene2_loop_fallback", job["scene2_loop"]["prompt"], s2_dur, out_dir, scene2_path, anchor_files=None)
                else:
                    raise
        else:
            log("STEP VIDEO (scene2_loop): ja existe, pulando.")

    log("STEP POSTPROD: executando postprod_gpu.py...")
    subprocess.run([sys.executable, str(BASE / "postprod_gpu.py"), str(job_path)], check=True)
    log("JOB_DONE_OK")
    return 0


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "--health"
    if cmd in ("--health", "health"):
        sys.exit(health())
    if cmd in ("--job", "job"):
        if len(sys.argv) < 3:
            print("Uso: aistudio_runner.py --job <arquivo.json> [--run]")
            sys.exit(2)
        execute = ("--run" in sys.argv[3:])
        sys.exit(run_job(Path(sys.argv[2]), execute=execute))
    print("Uso: aistudio_runner.py [--health | --job <arquivo.json> [--run]]")
    sys.exit(2)


if __name__ == "__main__":
    main()
