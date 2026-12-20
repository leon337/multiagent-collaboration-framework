# Missão #659 — Performance do Linux no leo-N43SM + menu de escolha dual boot

**Estado:** ONBOARDING_REGISTRADO (2026-12-19). Somente registro; nenhuma mudança de performance, boot, BIOS ou GRUB executada; nada apagado.
**Issue (contrato completo):** https://github.com/leon337/multiagent-collaboration-framework/issues/659
**Origem:** Leandro, 2026-12-19 22:03 America/Sao_Paulo (voz) — Linux percebido muito mais lento que o Windows, suspeita de GPU não utilizada; dual boot entra direto no Windows sem menu de escolha. Aprovou o registro.
**Sessão responsável:** a registrar — uma sessão paralela dedicada por missão, sem misturar com a missão bridge #657.

## Mapa dual boot confirmado
**Mapa dual boot confirmado por Leandro (2026-12-19 22:05 -03):** os dois SSDs estão instalados ao mesmo tempo — Linux/Ubuntu no Samsung MZ7TY128HDHP-000L1 (P1, 128GB) e Windows no SWR256G-201II (P4, 256GB). Isso corrige a interpretação anterior de troca física de SSD: não há troca; a BIOS apenas chama o Windows Boot Manager (P4) primeiro, por isso entra direto no Windows sem menu. A frase seguinte de Leandro foi cortada ("E esse aí no caso temos...") e não foi completada/inventada.

## Evidências de partida
- Auditoria GPU 2026-12-15 (somente leitura): Radeon RX 580 2048SP 8GB, Mesa 25.2.8 saudável; Electron/Braves com aceleração de hardware real, GPU ~1% (carga MCF é DOM/texto/screenshot/nuvem); video encode software, sem VAAPI decode exposto; Whisper CPU-only, A/B Vulkan isolado pendente. Nunca forçar Vulkan em navegador/cockpit; não reverter --disable-gpu do Chart Live (400–1500% CPU). RAM é o recurso apertado.
- Gargalos: 16GB RAM, swap cheio, disco Linux 99% / ~2,1GB livres (2026-12-18), muitos navegadores/painéis; #647 (teto RAM/PSS) referenciado, não duplicado. Sanitização #618 tem HUMAN_GATE: apenas referenciar, não executar/alterar.
- BIOS 2026-12-19 21:57 (fotos de Leandro; Aptio X99RS00B, 16384MB): #1 Windows Boot Manager (P4: SWR256G-201II), #2 UEFI Generic Flash Disk, #3 Windows Boot Manager, #4 Ubuntu (P1: SAMSUNG MZ7TY128HDHP-000L1); Restore AC Power Loss [Power Off]; Wake on LAN [Enabled]. Hipótese: BIOS chama o Windows Boot Manager primeiro e o GRUB nunca roda — por isso não há menu.

## Contrato (resumo; íntegra na issue)
- **Objetivo:** baseline medido antes/depois e redução da lentidão pelo gargalo real; menu dual boot visível sem quebrar retorno autônomo das bridges Windows.
- **Hipótese dual boot a validar (não executar sem R2):** GRUB como Boot #1, timeout ~10s, padrão Windows (chainload); alternativa segura: Windows #1 + menu de boot da BIOS sob demanda. Verificar os-prober, Fast Startup/hibernação, Secure Boot/CSM. Restore AC Power Loss [Power On] é decisão separada.
- **Fora de escopo:** trocar hardware, forçar Vulkan, apagar sem confirmação item a item, mexer #618.
- **Gates:** R0 medições; R1 mudanças reversíveis com revisor independente; R2 Leandro para boot/BIOS/GRUB, exclusões, merge, Restore AC Power Loss.
- **Rollback:** mudanças isoladas/reversíveis com estado anterior registrado; dual boot restaura a ordem BIOS fotografada e backup de /etc/default/grub.
- **Aceite/E2E:** baseline com números; antes/depois por intervenção; boot Windows → bridges no logon; boot Ubuntu → cockpit/MESTRE; reboot sem toque → padrão definido; links entregues a Leandro a cada etapa.

## Checklist
- [x] Onboarding: issue + este snapshot + CHANGELOG em branch/PR rastreável.
- [ ] Sessão paralela dedicada registrada.
- [ ] Baseline R0 publicado aqui.
- [ ] Plano priorizado apresentado a Leandro.
- [ ] Intervenções aprovadas, uma a uma, com antes/depois.
- [ ] Decisão dual boot (R2) e, se aprovada, implantação + E2E.
- [ ] Fechamento com aceite de Leandro.

## Registro de etapas
- 2026-12-19: onboarding registrado por Atlas (atlas-mcf[bot]) a pedido de Leandro. Sem execução.
