---
number: 7
title: "Construindo a proteção HTTP do MCP"
description: "Hardening HTTP para MCP com bearer auth, metadata protegida, validação de Host e Origin, body cap e rate limiting."
durationTarget: "7–10 min"
learningObjectives:
  - "Identificar controles de borda antes do handler MCP"
  - "Entender por que credenciais devem ser removidas do downstream"
chapters:
  - title: "A borda HTTP"
    summary: "Autenticação acontece antes da lógica MCP."
  - title: "Validação de origem"
    summary: "Host e Origin reduzem rotas inesperadas e abuso de contexto."
  - title: "Limites e higiene"
    summary: "Body cap, rate limit e stripping de bearer limitam exposição."
keyConcepts:
  - "HTTP hardening"
  - "RFC 9728"
  - "rate limit"
status: planned
explainerUrl: null
explainerEmbedUrl: null
localMediaPath: null
---

# Construindo a proteção HTTP do MCP

Hardening HTTP para MCP com bearer auth, metadata protegida, validação de Host e Origin, body cap e rate limiting.
