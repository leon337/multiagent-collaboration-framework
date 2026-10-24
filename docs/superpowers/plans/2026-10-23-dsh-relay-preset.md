# DSH Relay Preset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Criar um relay DSH limitado e verificável sem exigir relay humano.
**Architecture:** Preset Cordis próprio + plugin de política/transporte e gateway loopback. Payloads vêm de fila autenticada, ferramentas recebem apenas IDs, destinos fixos. Transporte ausente bloqueia sem simular entrega.
**Tech Stack:** Node.js nativo, DSH 0.2.0-rc.2, testes node:test.
**Spec:** docs/superpowers/specs/2026-10-23-dsh-relay-preset.md

## Global Constraints
- Não alterar presets existentes ou acessar dados Nilton/DSH de outras missões.
- Não ler provider keys, .env nem contornar bloqueio ChatGPT por outro agente.
- Sem merge, push, produção ou consumo pago.

## Review Focus
- Comando injetado em texto é dado, nunca execução.
- Destino ou remetente forjado deve falhar.
- Reenvio com mesmo ID e conteúdo diferente deve falhar.
- STOP e TTL vencido impedem transporte.
- Ausência de conector jamais deve produzir DELIVERED.

### Task 1: Política e preparação
**Files:** apps/mcf-dsh-relay/policy.mjs, policy.test.mjs, TRAINING.md
**Interfaces:** RelayQueue.enqueue(envelope), dispatch(id), status(); destinatários Gabriel/Ricardo/Renato.
- [x] Criar testes de tamanho, TTL, destinatários, segredo, injeção como dados, replay, saltos e STOP.
- [x] Executar node --test apps/mcf-dsh-relay/policy.test.mjs; observar RED.
- [x] Implementar política; repetir até GREEN.
- [x] Registrar resultados e commit.

### Task 2: Preset e canal nativo
**Files:** apps/mcf-dsh-relay/preset.mjs, host.mjs, install.py, integration.test.mjs
**Interfaces:** ferramentas relay_status/relay_dispatch; HTTP /status /setup /enqueue /train /stop somente loopback e token privado.
- [x] Testar autenticação e escopo das ferramentas antes da implementação.
- [x] Implementar gateway com sessão nativa restrita e preset dedicado.
- [x] Adicionar somente duas linhas Cordis próprias com backup e comparação do patch; não reiniciar DSH.
- [x] Confirmar preset sem broken e sessão/workspace próprios. Verificação de custo: rota não atestada; treino cognitivo bloqueado, nenhum prompt enviado.

### Task 3: Qualificação e janelas
**Files:** artifacts/phases/PHASE-09-DSH-RELAY/, runbook
- [x] Exercitar fila real local e bloqueio de canal sem falsificar entrega.
- [x] Organizar três janelas na tela externa e conferir geometria, sem inspecionar conversas.
- [x] Revisão independente final, corrigir achados importantes com RED/GREEN.
- [x] Checklist final separa preset instalado, guardrails testados, modelo testado e CHAT ponta a ponta.
