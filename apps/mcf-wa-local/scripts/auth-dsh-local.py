#!/usr/bin/env python3
"""Open the currently authorized DSH Web login link in its dedicated local browser.
Never prints, stores, or passes the process token as a command-line argument.
"""
import asyncio
import json
import re
import subprocess
import urllib.error
import urllib.parse
import urllib.request

import websockets

DEBUG = "http://127.0.0.1:9228/json/list"
BASE = "http://127.0.0.1:3080/"

def run(args):
    r = subprocess.run(args, capture_output=True, text=True, timeout=4)
    return r.stdout

def current_pid():
    v=run(["systemctl","--user","show","mcf-dsh-runtime.service","-p","MainPID","--value"]).strip()
    return v if v.isdigit() and int(v)>0 else None

def auth_link():
    pid = current_pid()
    if not pid:
        return None
    log=run(["journalctl","--user","-u","mcf-dsh-runtime.service","-n","900","-o","json","--no-pager"])
    urls=[]
    for line in log.splitlines():
        try: row=json.loads(line)
        except ValueError: continue
        if row.get("_PID") != pid: continue
        m = re.search(r"http://127\.0\.0\.1:3080/\?token=[^\s\x1b\"'<>]+", row.get("MESSAGE",""))
        if m:
            u = m.group(0).rstrip(".,)")
            parts=urllib.parse.urlsplit(u)
            if parts.hostname=="127.0.0.1" and parts.port==3080 and len(urllib.parse.parse_qs(parts.query).get("token",[]))==1:
                urls.append(u)
    return urls[-1] if urls else None

async def dsh():
    targets=json.load(urllib.request.urlopen(DEBUG,timeout=3))
    pages=[x for x in targets if x.get("type")=="page" and x.get("url","").startswith(BASE)]
    if len(pages)!=1:
        print("DSH_VIEW_UNAVAILABLE")
        return False
    async with websockets.connect(pages[0]["webSocketDebuggerUrl"],max_size=750000,open_timeout=3) as ws:
        idx=0
        async def call(method,params=None):
            nonlocal idx
            idx+=1;i=idx
            await ws.send(json.dumps({"id":i,"method":method,"params":params or {}}))
            while True:
                r=json.loads(await ws.recv())
                if r.get("id")==i:
                    if r.get("error") or r.get("result",{}).get("exceptionDetails"):
                        raise RuntimeError("DSH_BROWSER_ACTION_FAILED")
                    return r.get("result",{})
        async def evaluate(expr):
            return (await call("Runtime.evaluate",{"expression":expr,"returnByValue":True})).get("result",{}).get("value",{})
        def is_ready(x):
            return x.get("title")=="DeepSeek Harness" and x.get("visible")
        js="""({title:document.title,visible:document.body?.innerText?.includes('New Session')||document.body?.innerText?.includes('Sessions')||document.body?.innerText?.includes('Into the Unknown'),clean:!new URL(location.href).searchParams.has('token')})"""
        first=await evaluate(js)
        if is_ready(first):
            print("DSH_WEB_ALREADY_AUTHENTICATED")
            return True
        link=auth_link()
        if not link:
            print("DSH_LAUNCH_TOKEN_UNAVAILABLE")
            return False
        await call("Page.navigate",{"url":link})
        for i in range(9):
            await asyncio.sleep(0.5)
            result=await evaluate(js)
            if is_ready(result) and result.get("clean"):
                print("DSH_WEB_AUTHENTICATED")
                return True
        print("DSH_WEB_NEEDS_AUTHENTICATION")
        return False

if __name__=="__main__":
    try: asyncio.run(dsh())
    except Exception: print("DSH_VIEW_AUTH_RECOVERY_FAILED")
