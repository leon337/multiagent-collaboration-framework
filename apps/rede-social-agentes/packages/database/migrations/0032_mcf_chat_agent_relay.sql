-- Experimental delivery transport only. No canonical mission/phase completion or receipt is synthesized.
create table mcf_chat_relay_runs (
 id uuid primary key, mission_id text not null references mcf_missions(id) on delete cascade,
 control_state text not null default 'RUNNING' check(control_state in ('RUNNING','PAUSED','STOPPED')),
 config_digest text not null, created_at timestamptz not null default now()
);
create table mcf_chat_relay_tasks (
 id uuid primary key, run_id uuid not null references mcf_chat_relay_runs(id) on delete cascade,
 phase_id text not null, recipient text not null check(recipient in ('implementation','review','validation')),
 mission_version integer not null check(mission_version>0), version integer not null default 1 check(version>0),
 state text not null default 'READY' check(state in ('READY','LEASED','SUBMITTED','ACCEPTED','BLOCKED_EXPIRED','BLOCKED_STALE','BLOCKED_REPORTED','CANCELLED')),
 spec jsonb not null, spec_digest text not null, dependencies uuid[] not null default '{}',
 lease_hash text, lease_expires_at timestamptz, hard_deadline timestamptz,
 result jsonb, result_digest text, progress text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(run_id,phase_id)
);
create index mcf_chat_relay_delivery_idx on mcf_chat_relay_tasks(run_id,recipient,state,created_at);
create table mcf_chat_relay_audit (
 sequence bigint generated always as identity primary key,
 run_id uuid not null references mcf_chat_relay_runs(id) on delete cascade,
 task_id uuid references mcf_chat_relay_tasks(id) on delete cascade,
 actor text not null, operation text not null, metadata jsonb not null default '{}',
 occurred_at timestamptz not null default now()
);
