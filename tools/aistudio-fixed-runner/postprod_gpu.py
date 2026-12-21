#!/usr/bin/env python3
"""Pipeline unificado de pos-producao GPU (AMD RX 580 VA-API) para Shorts 9:16."""
import json
import os
import subprocess
import sys
from pathlib import Path

FFMPEG = "/home/leo/.local/bin/ffmpeg"
FFPROBE = "/home/leo/.local/bin/ffprobe"
DEFAULT_FONTS_DIR = "/home/leo/Vídeos/mcf-shorts-aviao/fonts"
DEFAULT_WHISPER_PY = "/home/leo/.local/opt/open-webui-venv/bin/python3"
DEFAULT_VAAPI = "/dev/dri/renderD128"

DANGLING = {
    "O", "A", "OS", "AS", "UM", "UMA", "DE", "DO", "DA", "EM", "NO", "NA",
    "NAS", "PARA", "POR", "COM", "QUE", "E", "MAS", "SE", "ATÉ", "MAIS",
    "SEU", "SEUS", "JÁ", "SÓ", "NEM", "SEM", "NUM", "NUMA"
}


def run(cmd, **kwargs):
    print("+", " ".join(str(c) for c in cmd[:8]), "..." if len(cmd) > 8 else "", flush=True)
    subprocess.run(cmd, check=True, **kwargs)


def probe_duration(path: Path) -> float:
    out = subprocess.check_output([
        FFPROBE, "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path),
    ], text=True).strip()
    return float(out)


def concat_loop_gpu(scene1: Path, scene2: Path, out_mp4: Path, vaapi_dev: str):
    s1_dur = probe_duration(scene1)
    s2_dur = probe_duration(scene2)
    s2_frames = int(round(s2_dur * 24))
    trim_end = max(10, s2_frames - 1)
    fc = (
        f"[0:v]setpts=PTS-STARTPTS[v0];"
        f"[0:a]atrim=0:{s1_dur:.3f},asetpts=PTS-STARTPTS[a0];"
        f"[1:v]trim=start_frame=1:end_frame={trim_end},setpts=PTS-STARTPTS[v1];"
        f"[1:a]atrim=start=0.041667:end={max(0.2, s2_dur - 0.041667):.3f},asetpts=PTS-STARTPTS[a1];"
        f"[v0][a0][v1][a1]concat=n=2:v=1:a=1[cv][outa];"
        f"[cv]format=nv12,hwupload[outv]"
    )
    run([
        FFMPEG, "-y", "-v", "warning", "-vaapi_device", vaapi_dev,
        "-i", str(scene1), "-i", str(scene2),
        "-filter_complex", fc,
        "-map", "[outv]", "-map", "[outa]",
        "-c:v", "h264_vaapi", "-qp", "20", "-r", "24",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", str(out_mp4),
    ])


def mix_3stems(loop_mp4: Path, voice_wav: Path, music_mp3: Path, out_mp4: Path, voice_trimmed_wav: Path):
    target_dur = probe_duration(loop_mp4)
    voice_nosil = voice_trimmed_wav.with_name("voice_nosil.wav")
    run([
        FFMPEG, "-y", "-v", "warning", "-i", str(voice_wav),
        "-af", "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB:detection=peak,areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB:detection=peak,areverse",
        str(voice_nosil),
    ])
    raw_voice_dur = probe_duration(voice_nosil)
    if raw_voice_dur < 1.0:
        voice_nosil = voice_wav
        raw_voice_dur = probe_duration(voice_wav)
    atempo = max(0.85, min(1.30, raw_voice_dur / max(1.0, target_dur - 0.05)))
    run([
        FFMPEG, "-y", "-v", "warning", "-i", str(voice_nosil),
        "-af", f"atempo={atempo:.4f},aresample=48000,apad=whole_dur={target_dur:.3f},atrim=0:{target_dur:.3f}",
        "-ac", "2", str(voice_trimmed_wav),
    ])
    fc = (
        f"[1:a]loudnorm=I=-14.0:TP=-1.5:LRA=9,asplit=3[vo_sc1][vo_sc2][vo_mix];"
        f"[0:a]atrim=0:{target_dur:.3f},asetpts=PTS-STARTPTS,loudnorm=I=-22:TP=-2:LRA=11[sfx_raw];"
        f"[sfx_raw][vo_sc1]sidechaincompress=threshold=0.03:ratio=2.0:attack=15:release=180[sfx_duck];"
        f"[2:a]atrim=0:{target_dur:.3f},asetpts=PTS-STARTPTS,loudnorm=I=-26:TP=-3:LRA=10[mus_raw];"
        f"[mus_raw][vo_sc2]sidechaincompress=threshold=0.02:ratio=3.5:attack=20:release=250[mus_duck];"
        f"[vo_mix][sfx_duck][mus_duck]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95[outa]"
    )
    run([
        FFMPEG, "-y", "-v", "warning",
        "-i", str(loop_mp4), "-i", str(voice_trimmed_wav), "-i", str(music_mp3),
        "-filter_complex", fc, "-map", "0:v", "-map", "[outa]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", str(out_mp4),
    ])
    return target_dur, atempo


def align_whisper(voice_trimmed_wav: Path, words_json: Path, whisper_py: str):
    code = f"""
import json, subprocess, numpy as np
from faster_whisper import WhisperModel
raw = subprocess.check_output(["{FFMPEG}", "-v", "error", "-i", "{voice_trimmed_wav}", "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "-"])
audio = np.frombuffer(raw, dtype=np.float32)
model = WhisperModel("base", device="cpu", compute_type="int8")
segs, info = model.transcribe(audio, language="pt", word_timestamps=True, condition_on_previous_text=False)
words = []
for s in segs:
    for w in (s.words or []):
        t = w.word.strip()
        if t:
            words.append({{"word": t, "start": round(float(w.start), 3), "end": round(float(w.end), 3)}})
with open("{words_json}", "w", encoding="utf-8") as f:
    json.dump({{"duration": round(float(info.duration), 3), "words": words}}, f, ensure_ascii=False, indent=2)
print(f"OK_WHISPER: {{len(words)}} words")
"""
    run([whisper_py, "-c", code])


def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - int(sec)) * 100))
    if cs == 100:
        s += 1
        cs = 0
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def build_ass_and_burn_gpu(title: str, words_json: Path, ass_out: Path, vid_in: Path, vid_out: Path, fonts_dir: str, vaapi_dev: str, dur: float):
    data = json.loads(words_json.read_text(encoding="utf-8"))
    raw_words = data["words"]
    clean_words = []
    for w in raw_words:
        txt = w["word"].upper()
        clean_words.append({
            "text": txt,
            "start": float(w["start"]),
            "end": max(float(w["end"]), float(w["start"]) + 0.08),
        })
    for i in range(len(clean_words) - 1):
        if clean_words[i]["end"] > clean_words[i + 1]["start"]:
            clean_words[i]["end"] = clean_words[i + 1]["start"]
    if clean_words:
        clean_words[-1]["end"] = min(dur - 0.02, max(clean_words[-1]["end"], clean_words[-1]["start"] + 0.25))

    chunks, cur = [], []
    for i, w in enumerate(clean_words):
        cur.append(w)
        cur_len = sum(len(x["text"]) for x in cur) + len(cur) - 1
        ends_sentence = any(w["text"].endswith(p) for p in ("?", "!", ".", ":", "..."))
        ends_comma = w["text"].endswith(",")
        next_is_end = (i + 1 < len(clean_words)) and any(
            clean_words[i + 1]["text"].endswith(p) for p in ("?", "!", ".", ":", "...")
        )
        if ends_sentence:
            chunks.append(cur); cur = []
        elif ends_comma and len(cur) >= 2:
            chunks.append(cur); cur = []
        elif (len(cur) >= 3 or cur_len >= 16) and (w["text"] not in DANGLING) and not next_is_end:
            chunks.append(cur); cur = []
        elif len(cur) >= 4:
            chunks.append(cur); cur = []
    if cur:
        chunks.append(cur)

    header = f"""[Script Info]
Title: {title}
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Viral,Montserrat ExtraBold,76,&H00FFFFFF,&H0000D7FF,&H00000000,&H85000000,-1,0,0,0,100,100,1,0,1,8,4,2,85,135,510,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    WHITE = r"{\c&H00FFFFFF&}"
    GOLD = r"{\c&H0000D7FF&}"
    events = []
    for ci, chunk in enumerate(chunks):
        c_start = chunk[0]["start"]
        next_start = chunks[ci + 1][0]["start"] if ci + 1 < len(chunks) else max(dur - 0.02, c_start + 0.35)
        c_end = min(max(chunk[-1]["end"], c_start + 0.35), next_start)
        for wi, active_w in enumerate(chunk):
            ev_s = active_w["start"] if wi > 0 else c_start
            ev_e = chunk[wi + 1]["start"] if wi + 1 < len(chunk) else c_end
            if ev_e <= ev_s:
                ev_e = ev_s + 0.06
            pop = r"{\fscx92\fscy92\t(0,75,\fscx106\fscy106)\t(75,150,\fscx100\fscy100)}" if wi == 0 else ""
            parts = [f"{GOLD}{w['text']}{WHITE}" if idx == wi else f"{WHITE}{w['text']}" for idx, w in enumerate(chunk)]
            events.append(f"Dialogue: 0,{fmt_ass_time(ev_s)},{fmt_ass_time(ev_e)},Viral,,0,0,0,,{pop}{' '.join(parts)}")
    ass_out.write_text(header + "\n".join(events) + "\n", encoding="utf-8")

    run([
        FFMPEG, "-y", "-v", "warning", "-vaapi_device", vaapi_dev,
        "-i", str(vid_in),
        "-vf", f"ass={ass_out}:fontsdir={fonts_dir},format=nv12,hwupload",
        "-c:v", "h264_vaapi", "-qp", "19",
        "-c:a", "copy", "-movflags", "+faststart", str(vid_out),
    ])


def main():
    if len(sys.argv) < 2:
        print("Uso: postprod_gpu.py <job.json>")
        sys.exit(2)
    job = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    out_dir = Path(job["output_dir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    pp = job.get("postprod", {})
    vaapi = pp.get("vaapi_device", DEFAULT_VAAPI)
    fonts_dir = pp.get("fonts_dir", DEFAULT_FONTS_DIR)
    whisper_py = pp.get("whisper_python", DEFAULT_WHISPER_PY)
    pid = job.get("project_id", "short")

    scene1 = out_dir / "cena1.mp4"
    scene2 = out_dir / "cena2_loop_10s.mp4"
    voice = out_dir / "narracao_riko_v1.wav"
    music = out_dir / "trilha_lyria4_v1.mp3"
    loop_mp4 = out_dir / "loop_25s.mp4"
    mix_mp4 = out_dir / "mix_3stems_v4.mp4"
    voice_trimmed = out_dir / "voice_trimmed.wav"
    words_json = out_dir / "riko_words_timestamps.json"
    ass_out = out_dir / "legendas_riko_v5.ass"
    final_mp4 = out_dir / f"{pid}_FINAL_Legendado.mp4"

    for p in (scene1, scene2, voice, music):
        if not p.exists():
            raise FileNotFoundError(f"Arquivo ausente: {p}")

    concat_loop_gpu(scene1, scene2, loop_mp4, vaapi)
    dur, atempo = mix_3stems(loop_mp4, voice, music, mix_mp4, voice_trimmed)
    align_whisper(voice_trimmed, words_json, whisper_py)
    build_ass_and_burn_gpu(job.get("title", pid), words_json, ass_out, mix_mp4, final_mp4, fonts_dir, vaapi, dur)
    size_mb = final_mp4.stat().st_size / (1024 * 1024)
    print(json.dumps({
        "status": "OK",
        "dur": round(dur, 3),
        "atempo": round(atempo, 4),
        "final_mp4": str(final_mp4),
        "size_mb": round(size_mb, 2),
        "ass": str(ass_out),
        "words_json": str(words_json),
    }, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
