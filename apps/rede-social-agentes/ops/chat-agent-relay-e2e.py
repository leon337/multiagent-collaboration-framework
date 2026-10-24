#!/usr/bin/env python3
"""Synthetic consumers only: no CHAT/model execution is claimed."""
import argparse, hashlib, json, os, pathlib, subprocess, uuid
REPO=pathlib.Path(__file__).resolve().parents[3]
APP=REPO/"apps/rede-social-agentes"
ENV={k:v for k,v in os.environ.items() if k in ("PATH","LANG","LC_ALL","LC_CTYPE","TZ")}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument("--state",type=pathlib.Path,default=pathlib.Path.home()/".local/state/mcf-chat-agent-relay/current.json");p.add_argument("--output",type=pathlib.Path,required=True);args=p.parse_args()
 state=json.loads(args.state.read_text());session=pathlib.Path(state["root"])/"session";calls=[]
 def call(role,op,body=None):
  proc=subprocess.Popen([state["node"],str(APP/"ops/chat-agent-relay.mjs"),"--config",str(session/(role+".json")),op],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=ENV,text=True)
  out,err=proc.communicate(json.dumps(body or {}),timeout=12);calls.append({"role":role,"op":op,"exit":proc.returncode,"pid":proc.pid})
  if proc.returncode:raise RuntimeError("CLIENT_FAILED:"+op)
  return json.loads(out)
 before=call("coordinator","status");assert before["tasks"]==[],"FRESH_LAB_QUEUE_REQUIRED"
 tasks={r:str(uuid.uuid4()) for r in ("implementation","review","validation")};previous=[]
 for role,id in tasks.items():
  call("coordinator","enqueue",{"taskId":id,"phaseId":str(uuid.uuid4()),"recipient":role,"baseSha":state["sourceHead"],"objective":"READ ONLY SYNTHETIC CONSUMER: hash README.md, report role and worktree SHA. No model or external effect.","allowedPaths":["README.md"],"dependsOn":previous})
  previous=[id]
 assert call("review","claim")["task"] is None
 consumers=[]
 for role,id in tasks.items():
  task=call(role,"claim")["task"];assert task["id"]==id and task["recipient"]==role
  assert "leaseToken" not in json.dumps(task)
  workspace=pathlib.Path(task["workspaceRoot"]);head=subprocess.check_output(["git","rev-parse","HEAD"],cwd=workspace,text=True,env=ENV).strip();assert head==task["baseSha"]
  digest=hashlib.sha256((workspace/"README.md").read_bytes()).hexdigest()
  assert call(role,"claim")["task"] is None
  call(role,"heartbeat",{"taskId":id,"progress":"Synthetic consumer observed matching worktree SHA and hashed README.md."})
  result=call(role,"submit",{"taskId":id,"result":{"summary":json.dumps({"source":"SYNTHETIC_CONSUMER_NO_MODEL","role":role,"readmeSha256":digest,"baseSha":head}),"commitSha":head,"artifacts":[],"checks":[]}})
  if role!="validation":
   following="review" if role=="implementation" else "validation"
   assert call(following,"claim")["task"] is None
  call("coordinator","accept",{"taskId":id,"version":task["version"],"resultDigest":result["resultDigest"]})
  consumers.append({"role":role,"taskId":id,"head":head,"readmeSha256":digest,"state":"ACCEPTED"})
 status=call("coordinator","status");assert all(t["state"]=="ACCEPTED" for t in status["tasks"]);assert status["canonicalMission"]=={"state":"PLANNED","version":1}
 manager=APP/"ops/chat-agent-relay-lab.py"
 for op in ("stop","resume"):
  p=subprocess.run(["python3",str(manager),op,"--state",str(args.state)],capture_output=True,text=True,env=ENV,timeout=90);assert p.returncode==0,p.stdout
 after=call("coordinator","status");assert after==status,"DURABLE_RESTART_MISMATCH"
 evidence={"status":"PASS","sourceMode":"SYNTHETIC_CONSUMERS_NO_MODELS","realChatSessionsVerified":0,"canonicalMissionCompleted":False,"consumers":consumers,"serverAndPostgresCleanRestart":"PASS","sourceHead":state["sourceHead"],"runId":status["runId"],"missionId":status["missionId"],"operations":calls}
 args.output.write_text(json.dumps(evidence,indent=2)+"\n");print(json.dumps({k:v for k,v in evidence.items() if k!="operations"}))
if __name__=="__main__":main()
