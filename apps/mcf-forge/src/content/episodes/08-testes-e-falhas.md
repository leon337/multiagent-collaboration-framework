---
number: 8
title: "Quando os testes encontram falhas de segurança reais"
description: "Como revisão e testes revelaram vazamento em rawHeaders e aceitação indevida de Host loopback no gateway MCP."
durationTarget: "7–10 min"
learningObjectives:
  - "Entender por que testes independentes encontram classes diferentes de falha"
  - "Distinguir falha do produto de falha do próprio harness de teste"
chapters:
  - title: "O bearer escondido"
    summary: "Remover Authorization não bastava enquanto rawHeaders ainda carregava o segredo."
  - title: "Host permissivo demais"
    summary: "Loopback era aceito apesar do plano exigir host público estrito."
  - title: "Quando o teste também erra"
    summary: "Após o hardening, o harness ainda enviava Host loopback e precisava ser corrigido."
keyConcepts:
  - "TDD"
  - "rawHeaders"
  - "Host validation"
status: planned
explainerUrl: null
explainerEmbedUrl: null
localMediaPath: null
---

# Quando os testes encontram falhas de segurança reais

Como revisão e testes revelaram vazamento em rawHeaders e aceitação indevida de Host loopback no gateway MCP.
