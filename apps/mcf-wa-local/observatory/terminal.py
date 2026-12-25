#!/usr/bin/env python3
"""MCF live terminal — event metadata only, no chat content or credentials."""
import os
import shutil
import sys
import time
from datetime import datetime
from urllib.request import urlopen
import json

API = "http://127.0.0.1:38767/api/state"
C = {"good":"\033[92m", "bad":"\033[91m", "warn":"\033[93m",
     "info":"\033[96m", "dim":"\033[90m", "reset":"\033[0m"}
def fmt(text, kind="info"):
    return C.get(kind,"") + text + C["reset"]
def widthline(line):
    return line[:max(30,shutil.get_terminal_size((68,31)).columns-3)]
def show(s):
    w=s.get("whatsapp",{});model=s.get("model",{})
    events=s.get("events",[])
    proc=s.get("dsh_processes",[])
    units=s.get("services",{})
    r=s.get("router_activity",{})
    lines=[
        fmt("MCF ▸ EXECUÇÃO AO VIVO", "info"),
        fmt(datetime.now().strftime("%d/%m/%Y   %H:%M:%S"),"dim"),
        "─"*45,
        fmt("WHATSAPP     "+("CONECTADO" if w.get("connected") else "OFFLINE"),"good" if w.get("connected") else "bad"),
        "MESTRE       "+("PROCESSANDO" if w.get("processing") else "AGUARDANDO"),
        "CONCLUÍDAS    "+str(w.get("sent"))+"    FALHAS "+str(w.get("failed")),
        "MODO         "+("CONVERSA" if w.get("natural") else "COMANDOS")+" / "+("ATIVO" if w.get("armed") else "PAUSADO"),
        "─"*45,
        fmt("DEEPSEEK HARNESS + 9ROUTER","info"),
        "Modelo "+model.get("model","?"),
        "DSH headless: "+(str(len(proc))+" processo(s)" if proc else "sem execução agora"),
        "9Router DONE="+str(r.get("recent_done"))+" | TIMEOUT="+str(r.get("recent_timeout")),
        "─"*45,
        fmt("SERVIÇOS", "info")
    ]
    names=[("mcf-wa-local-link.service","Ponte WhatsApp"),
           ("mcf-wa-brave.service","Brave / Web"),
           ("mcf-dsh-runtime.service","DSH / UI"),
           ("mcf-9router.service","9Router")]
    for key,label in names:
        unit=units.get(key,{})
        val=("ONLINE" if unit.get("running") else "OFFLINE")
        lines.append((fmt("● ","good" if unit.get("running") else "bad"))+label+"  "+val)
    lines+=["─"*45, fmt("EVENTOS RECENTES · SEM CONTEÚDO", "info")]
    maxrows=max(6,min(9,shutil.get_terminal_size((68,31)).lines-23))
    for x in reversed(events[-maxrows:]):
        code=x.get("code","")
        if code.startswith("reply_failed"):
            code="FALHA: "+code.split(":",1)[-1]
        kind="bad" if x.get("level")=="danger" else "good" if x.get("level")=="good" else "warn" if x.get("level")=="warning" else "dim"
        lines.append(fmt(x.get("time","")+" "+widthline(code),kind))
    lines+=["─"*45,fmt("SOMENTE LEITURA    Ctrl+C fecha","dim")]
    sys.stdout.write("\033[2J\033[H"+"\n".join(widthline(x) for x in lines)+"\n")
    sys.stdout.flush()
try:
    while True:
        try:
            with urlopen(API,timeout=2.5) as r:status=json.load(r)
            show(status)
        except Exception:
            sys.stdout.write("\033[2J\033[H"+fmt("Painel local indisponível, tentando...","bad")+"\n")
            sys.stdout.flush()
        time.sleep(2.5)
except KeyboardInterrupt:
    print("\nMonitor encerrado. O serviço MCF continua ativo.")
