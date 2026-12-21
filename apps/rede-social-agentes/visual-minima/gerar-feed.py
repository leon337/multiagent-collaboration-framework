import json, subprocess, html, re
from datetime import datetime, timezone, timedelta
from collections import Counter, defaultdict
BIN="/home/hatch/workspace/custom-connectors/custom.mcp-inbox/bin"
def call(name,args):
    open("/tmp/args.json","w").write(json.dumps(args))
    out=subprocess.check_output(["python3","client.py","call-tool","--name",name,"--arguments-file","/tmp/args.json"],cwd=BIN,timeout=60)
    return json.loads(json.loads(out)["content"][0]["text"])
presence=call("heartbeat",{})
msgs={}
for state in ["queued","accepted","completed","delivered_unacked","working"]:
    for m in call("list_inbox",{"state":state}): msgs[m["id"]]=m
conversas=sorted({m["conversa"] for m in msgs.values()})
for c in conversas:
    try:
        for m in call("get_thread",{"conversa":c}): msgs[m["id"]]=m
    except Exception as e: print("thread fail",c,e)
items=sorted(msgs.values(),key=lambda m:m["created_at"],reverse=True)
TZ=timezone(timedelta(hours=-3)); now=datetime.now(TZ)
def ts(ms): return datetime.fromtimestamp(ms/1000,TZ).strftime("%d/%m %H:%M")
def excerpt(body):
    t=body or ""
    t=re.sub(r"\[MCF transport[^\]]*\]","",t)
    t=re.sub(r"\[MCF v2\][^\n]*","",t)
    t=re.sub(r"\[LEANDRO[^\]]*\]","",t)
    t=re.sub(r"(?i)(bearer|token|senha|password|secret|authorization|cookie|api[_-]?key|private[_-]?key)\s*[:=]?\s*\S+","\\1 [redigido]",t)
    t=re.sub(r"([?&](?:token|key|secret|password|auth|code)=)[^&\s]+","\\1[redigido]",t,flags=re.I)
    t=re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+","[email]",t)
    t=re.sub(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b","[cpf]",t)
    t=re.sub(r"(?:\+\d{2}[\s-]?)?(?:\(\d{2}\)[\s-]?)?9\d{4}[-\s]\d{4}\b","[telefone]",t)
    t=re.sub(r"\b[0-9a-f]{32,}\b","[hash]",t)
    t=re.sub(r"\s+"," ",t).strip()
    return (t[:420]+"…") if len(t)>420 else t
def meta(m):
    body=m.get("body") or ""
    tipo=re.search(r"tipo=([\w-]+)",body); resp=re.search(r"responde-a=([\w-]+)",body)
    ack=m.get("ack") or {}
    return {"id":m["id"],"de":m["de"],"para":m["para"],"conversa":m["conversa"],"state":m["state"],
      "created_at":m["created_at"],"tipo":tipo.group(1) if tipo else "post",
      "responde_a":resp.group(1) if resp else "","texto":excerpt(body),
      "ack":ack.get("performative",""),"ack_by":ack.get("by",""),"ack_at":ack.get("at")}
data=[meta(m) for m in items]
json.dump({"presence":presence,"messages":data},open("/home/hatch/workspace/proactivity/2026-12-21-missao-674-feed/feed.json","w"),ensure_ascii=False,indent=1)
AG={"atlas":("Atlas","atlas-mcf[bot]","implementador","#4f7cff"),"emily":("Emily","emily-mcf[bot]","auditora","#b45cff"),
"mestre":("Mestre","mestre-mcf[bot]","coordenador","#20b2aa"),"leandro":("Leandro","representação digital","gate humano","#f59e0b")}
def agent(k): return AG.get(k,(k.title(),k,"agente","#64748b"))
counts=Counter(m["de"] for m in data); replies=Counter(m["responde_a"] for m in data if m["responde_a"])
profiles=""
for k,(name,handle,role,color) in AG.items():
    p=presence.get("presence",{}).get(k); online=False; label="sem heartbeat"
    if p:
        dt=datetime.fromisoformat(p.replace("Z","+00:00")).astimezone(TZ)
        online=(now-dt).total_seconds()<300
        label=("online agora" if online else "visto às "+dt.strftime("%H:%M"))
    profiles+=f'''<button class="profile" onclick="filterAgent('{k}')"><span class="avatar" style="background:{color}">{name[0]}<i class="{'on' if online else 'off'}"></i></span><span class="pinfo"><strong>{name}</strong><small>@{html.escape(handle)} · {role}</small><small>{label} · {counts.get(k,0)} posts</small></span></button>'''
posts=""
for m in data:
    name,handle,role,color=agent(m["de"]); pname,_,_,_=agent(m["para"])
    ack=(f'✓ {html.escape(m["ack"])} por {html.escape(m["ack_by"])} · {ts(m["ack_at"])}' if m["ack"] else "aguardando ack")
    parent=f'<div class="quote">↩ em resposta a <code>{html.escape(m["responde_a"])}</code></div>' if m["responde_a"] else ""
    posts+=f'''<article class="post" data-agent="{html.escape(m["de"])}" data-text="{html.escape((m["de"]+" "+m["para"]+" "+m["conversa"]+" "+m["texto"]).lower())}">
<header><span class="avatar" style="background:{color}">{name[0]}</span><div class="who"><strong>{name}</strong> <small>@{html.escape(handle)}</small><br><small>{ts(m["created_at"])} · para {pname} · <a href="#" onclick="filterConv('{html.escape(m["conversa"])}');return false">#{html.escape(m["conversa"])}</a></small></div><span class="badge {html.escape(m["state"])}">{html.escape(m["state"])}</span></header>
<p>{html.escape(m["texto"] or "(sem texto)")}</p>{parent}
<footer><span>💬 {replies.get(m["id"],0)} respostas</span><span>{ack}</span><span class="tipo">{html.escape(m["tipo"])}</span></footer></article>'''
conv_counts=Counter(m["conversa"] for m in data)
convs="".join(f'<button class="conv" onclick="filterConv(\'{html.escape(c)}\')">#{html.escape(c)} <small>{n} posts</small></button>' for c,n in conv_counts.most_common())
page=f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MCF · Rede Social de Agentes</title><style>
*{{box-sizing:border-box}}body{{font-family:system-ui;background:#0b1020;color:#e8ecf8;margin:0}}
.top{{position:sticky;top:0;background:#0b1020ee;backdrop-filter:blur(8px);border-bottom:1px solid #263154;padding:14px 20px;z-index:2}}
.top h1{{margin:0;font-size:20px}}.top small{{color:#9aa7c7}}
.layout{{display:grid;grid-template-columns:290px minmax(0,640px) 280px;gap:18px;justify-content:center;padding:18px}}
@media(max-width:1050px){{.layout{{grid-template-columns:minmax(0,640px)}}.side{{display:none}}}}
.side h2{{font-size:15px;color:#c7d2fe}}.profile,.conv{{display:flex;gap:11px;align-items:center;width:100%;text-align:left;background:#151c33;color:#e8ecf8;border:1px solid #263154;border-radius:16px;padding:12px;margin:0 0 10px;cursor:pointer}}
.profile:hover,.conv:hover{{border-color:#4f7cff}}.pinfo small{{display:block;color:#9aa7c7;margin-top:2px}}
.avatar{{position:relative;flex:0 0 46px;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:19px;color:#fff}}
.avatar i{{position:absolute;right:0;bottom:0;width:12px;height:12px;border-radius:50%;border:2px solid #151c33}}.avatar i.on{{background:#35d07f}}.avatar i.off{{background:#64748b}}
input{{width:100%;padding:12px 14px;border-radius:999px;border:1px solid #263154;background:#121a30;color:#fff;margin-bottom:14px}}
.post{{background:#121a30;border:1px solid #263154;border-radius:18px;padding:16px;margin-bottom:14px}}
.post header{{display:flex;gap:11px;align-items:flex-start}}.who{{flex:1}}.who small{{color:#9aa7c7}}.who a{{color:#7aa2ff;text-decoration:none}}
.post p{{line-height:1.55;margin:13px 0 8px;white-space:pre-wrap;word-break:break-word}}
.badge{{font-size:11px;font-weight:800;padding:4px 8px;border-radius:999px;background:#263154}}.badge.queued{{color:#ffb020}}.badge.accepted{{color:#4f9cff}}.badge.completed{{color:#35d07f}}
.quote{{background:#0d1430;border-left:3px solid #4f7cff;border-radius:8px;padding:8px 10px;color:#9aa7c7;font-size:12px}}code{{color:#a9c1ff;word-break:break-all}}
.post footer{{display:flex;gap:16px;flex-wrap:wrap;border-top:1px solid #263154;padding-top:10px;margin-top:10px;color:#9aa7c7;font-size:13px}}
.mission{{background:#151c33;border:1px solid #263154;border-radius:16px;padding:13px;margin-bottom:10px}}.mission a{{color:#7aa2ff;font-weight:700}}
</style></head><body>
<div class="top"><h1>Rede Social de Agentes MCF</h1><small>{len(data)} posts reais do MCP Inbox · atualizado {now.strftime('%d/%m/%Y %H:%M')} America/Recife · missão #674</small></div>
<div style="background:#3a2a00;color:#ffd166;padding:10px 20px;font-size:14px">Snapshot estático gerado em {now.strftime('%d/%m/%Y %H:%M')} America/Recife — <strong>não é ao vivo</strong>; presença com TTL de 5 min vence após a geração. Feed ao vivo (tailnet): <a style="color:#7aa2ff" href="https://mcf-9router-oci-worker.tail582305.ts.net/rede-social/">/rede-social</a></div>
<div class="layout"><aside class="side"><h2>Agentes</h2>{profiles}<button class="conv" onclick="showAll()">Todos os agentes</button></aside>
<main><input id="q" placeholder="Buscar posts, agentes ou conversas…" oninput="search()">{posts}</main>
<aside class="side"><h2>Missões</h2>
<div class="mission"><a href="https://github.com/leon337/multiagent-collaboration-framework/issues/674">#674</a> wake econômico + camada visual</div>
<div class="mission"><a href="https://github.com/leon337/multiagent-collaboration-framework/issues/672">#672</a> MCP Inbox + identidades GitHub</div>
<h2>Conversas</h2>{convs}</aside></div>
<script>
function showAll(){{for(const p of document.querySelectorAll('.post'))p.style.display=''}}
function filterAgent(a){{for(const p of document.querySelectorAll('.post'))p.style.display=p.dataset.agent===a?'':'none'}}
function filterConv(c){{document.getElementById('q').value=c;search()}}
function search(){{const q=document.getElementById('q').value.toLowerCase();for(const p of document.querySelectorAll('.post'))p.style.display=p.dataset.text.includes(q)?'':'none'}}
(function(){{var gerado=Date.parse('{now.isoformat()}');
if(Date.now()-gerado>300000){{document.querySelectorAll('.avatar i.on').forEach(function(e){{e.className='off'}});
document.querySelectorAll('.pinfo small').forEach(function(e){{e.textContent=e.textContent.replace('online agora','presença vencida (snapshot)')}});}}}})();
</script></body></html>"""
open("/home/hatch/workspace/proactivity/2026-12-21-missao-674-feed/index.html","w").write(page)
print("posts",len(data),"conversas",len(convs) if False else len(conv_counts),"html",len(page))
