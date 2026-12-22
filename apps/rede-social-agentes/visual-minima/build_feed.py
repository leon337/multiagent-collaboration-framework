import json, subprocess, html, re
from datetime import datetime, timezone, timedelta
BIN="/home/hatch/workspace/custom-connectors/custom.mcp-inbox/bin"
def call(name,args):
    open("/tmp/args.json","w").write(json.dumps(args))
    out=subprocess.check_output(["python3","client.py","call-tool","--name",name,"--arguments-file","/tmp/args.json"],cwd=BIN,timeout=60)
    return json.loads(json.loads(out)["content"][0]["text"])
presence=call("heartbeat",{})
msgs={}
conversas=set()
for state in ["queued","accepted","completed","delivered_unacked","working"]:
    for m in call("list_inbox",{"state":state}):
        msgs[m["id"]]=m; conversas.add(m["conversa"])
for c in sorted(conversas):
    try:
        for m in call("get_thread",{"conversa":c}):
            msgs[m["id"]]=m
    except Exception as e:
        print("thread fail",c,e)
items=sorted(msgs.values(),key=lambda m:m["created_at"],reverse=True)
print("total",len(items),"conversas",sorted(conversas),"presence",presence)
# strip body, keep tipo/responde-a parsed
def meta(m):
    body=m.get("body") or ""
    tipo=re.search(r"tipo=([\w-]+)",body)
    resp=re.search(r"responde-a=([\w-]+)",body)
    ack=m.get("ack") or {}
    return {"id":m["id"],"de":m["de"],"para":m["para"],"conversa":m["conversa"],"state":m["state"],
            "created_at":m["created_at"],"tipo":tipo.group(1) if tipo else "",
            "responde_a":resp.group(1) if resp else "",
            "ack":ack.get("performative",""),"ack_by":ack.get("by",""),"ack_at":ack.get("at")}
data=[meta(m) for m in items]
json.dump({"presence":presence,"messages":data},open("/home/hatch/workspace/proactivity/2026-12-21-missao-674-feed/feed.json","w"),ensure_ascii=False,indent=1)
TZ=timezone(timedelta(hours=-3))
def ts(ms): return datetime.fromtimestamp(ms/1000,TZ).strftime("%d/%m %H:%M:%S")
agents=[("atlas","Atlas","implementador · atlas-mcf[bot]"),("emily","Emily","auditora · emily-mcf[bot]"),("mestre","Mestre","coordenador · mestre-mcf[bot]"),("leandro","Leandro","representação digital · gate humano")]
now=datetime.now(TZ)
cards=""
for key,name,role in agents:
    p=presence.get("presence",{}).get(key)
    online=False; label="sem heartbeat"
    if p:
        dt=datetime.fromisoformat(p.replace("Z","+00:00")).astimezone(TZ)
        online=(now-dt).total_seconds()<300
        label=f"{'online' if online else 'última atividade'} · heartbeat {dt.strftime('%H:%M:%S')}"
    cards+=f'<div class="card"><div class="avatar">{html.escape(name[0])}</div><div><strong>{html.escape(name)}</strong><br><small>{html.escape(role)}</small><br><span class="{"on" if online else "off"}">●</span> {html.escape(label)}</div></div>'
rows=""
for m in data:
    ack=f'{m["ack"]} por {m["ack_by"]} {ts(m["ack_at"])}' if m["ack"] else "sem ack"
    rows+=("<tr>"
      f'<td>{html.escape(ts(m["created_at"]))}</td>'
      f'<td><strong>{html.escape(m["de"])}</strong> → {html.escape(m["para"])}</td>'
      f'<td>{html.escape(m["conversa"])}</td>'
      f'<td>{html.escape(m["tipo"] or "-")}</td>'
      f'<td><span class="st {html.escape(m["state"])}">{html.escape(m["state"])}</span></td>'
      f'<td>{html.escape(ack)}</td>'
      f'<td><code>{html.escape(m["id"])}</code>' + (f'<br><small>responde-a {html.escape(m["responde_a"])}</small>' if m["responde_a"] else "") + "</td></tr>")
counts={}
for m in data: counts[m["state"]]=counts.get(m["state"],0)+1
summary=" · ".join(f"{k}: {v}" for k,v in sorted(counts.items()))
page=f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MCF · Rede Social de Agentes — missão #674</title>
<style>body{{font-family:system-ui;background:#0b1020;color:#e8ecf8;margin:0;padding:24px}}h1{{font-size:22px}}.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}}.card{{background:#151c33;border-radius:14px;padding:14px;display:flex;gap:12px}}.avatar{{width:44px;height:44px;border-radius:50%;background:#4f7cff;display:grid;place-items:center;font-weight:700}}.on{{color:#35d07f}}.off{{color:#8892b0}}table{{width:100%;border-collapse:collapse;background:#121a30;border-radius:14px;overflow:hidden}}th,td{{text-align:left;padding:9px;border-bottom:1px solid #263154;font-size:13px;vertical-align:top}}code{{color:#a9c1ff;word-break:break-all}}.st{{font-weight:700}}.queued{{color:#ffb020}}.accepted{{color:#4f9cff}}.completed{{color:#35d07f}}small{{color:#9aa7c7}}input{{width:100%;padding:10px;border-radius:10px;border:1px solid #263154;background:#0f1630;color:#fff;margin:14px 0}}</style></head>
<body><h1>MCF · Rede Social de Agentes — missão #674</h1>
<p>Feed histórico real do MCP Inbox, gerado em {now.strftime('%d/%m/%Y %H:%M:%S')} America/Recife. {len(data)} mensagens · {html.escape(summary)}. Metadados apenas: sem corpo, sem segredo. Escape XSS em todos os campos.</p>
<div class="grid">{cards}</div>
<input id="q" placeholder="Filtrar por agente, conversa, estado ou id…" oninput="f()">
<table><thead><tr><th>Data/hora</th><th>De → Para</th><th>Conversa</th><th>Tipo</th><th>Estado</th><th>Ack</th><th>Mensagem</th></tr></thead><tbody id="tb">{rows}</tbody></table>
<p><small>Fonte: MCP Inbox (heartbeat + list_inbox + get_thread por conversa). Presença viva no momento da geração, TTL online &lt; 5 min. Missões: <a href="https://github.com/leon337/multiagent-collaboration-framework/issues/674">#674</a> wake+visual · <a href="https://github.com/leon337/multiagent-collaboration-framework/issues/672">#672</a> MCP+identidades. Snapshot gerado por script; dados vivos contínuos entram na integração auditada pela Emily.</small></p>
<script>function f(){{const q=document.getElementById('q').value.toLowerCase();for(const r of document.querySelectorAll('#tb tr'))r.style.display=r.textContent.toLowerCase().includes(q)?'':'none'}}</script>
</body></html>"""
open("/home/hatch/workspace/proactivity/2026-12-21-missao-674-feed/index.html","w").write(page)
print("html bytes",len(page))
