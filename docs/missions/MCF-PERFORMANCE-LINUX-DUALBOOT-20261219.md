# Missão #659 — Performance do Linux no leo-N43SM + menu de escolha dual boot

**Estado:** ONBOARDING_REGISTRADO (2026-12-19). Somente registro; nenhuma mudança de performance, boot, BIOS ou GRUB executada; nada apagado.
**Issue (contrato completo):** https://github.com/leon337/multiagent-collaboration-framework/issues/659
**Origem:** Leandro, 2026-12-19 22:03 America/Sao_Paulo (voz) — Linux percebido muito mais lento que o Windows, suspeita de GPU não utilizada; dual boot entra direto no Windows sem menu de escolha. Aprovou o registro.
**Sessão responsável:** a registrar — uma sessão paralela dedicada por missão, sem misturar com a missão bridge #657.

## Mapa dual boot confirmado
**Mapa dual boot corrigido por Leandro (2026-12-19 22:05 -03, fala completada):** "Um SSD de 256 GB com Linux e o Windows e o que a gente estava usando no Leo 43 SN ele é no SSD do outro SSD da Samsung. E o 256 GB ele está particionado com dual boot." Mapa correto, substituindo o mapa anterior (que tratava o 256GB como só Windows e o Samsung como único Linux): **SSD SWR256G-201II (P4, 256GB) particionado em dual boot Linux + Windows**; **SSD Samsung MZ7TY128HDHP-000L1 (P1, 128GB) com o Linux principal que vinha sendo usado no leo-N43SM/MCF**. Ou seja, pode haver dois Linux instalados (um na partição do 256GB, outro no Samsung) — não assumir distro/estado do Linux do 256GB sem inventário. Na BIOS fotografada, Boot #1 é o Windows Boot Manager (P4) e as entradas Ubuntu visíveis são apenas do P1 Samsung, sem entrada Ubuntu/GRUB visível no P4; por isso entra direto no Windows, sem menu.

**Correção e lição:** o contrato foi fechado com mapa de discos incompleto a partir de frase cortada. Lição registrada: confirmar o mapa de discos/partições com o dono antes de fechar contrato que dependa dele; frase cortada é hipótese, não fato. Esta correção é somente documental — nenhuma mudança de boot/BIOS/GRUB/partição/performance foi executada.

**Decisão de Leandro (2026-12-19 22:06 -03): menu com as TRÊS opções** — (1) Linux do SSD Samsung P1 128GB (principal/MCF), (2) Linux da partição do SSD SWR256G P4 256GB, (3) Windows do SSD 256GB — para escolher qual sistema utilizar a cada boot. O padrão após timeout em reboot desacompanhado segue hipótese a validar com ele (recomendação: Windows, para as bridges voltarem sozinhas no logon), **não decidido**.

**Acesso hoje ao Linux do dual boot (pergunta de Leandro, caminho a validar):** pela BIOS atual não há entrada Ubuntu/GRUB no P4 — o Boot Override fotografado só mostra Ubuntu no Samsung P1 e Windows no P4. Portanto o acesso imediato ao Linux da partição do 256GB depende de o GRUB do Samsung listar esse outro Linux (os-prober) ou de inventário R0 somente leitura de partições/EFI para criar a entrada. Não prometer acesso antes desse inventário.

## Evidências de partida
- Auditoria GPU 2026-12-15 (somente leitura): Radeon RX 580 2048SP 8GB, Mesa 25.2.8 saudável; Electron/Braves com aceleração de hardware real, GPU ~1% (carga MCF é DOM/texto/screenshot/nuvem); video encode software, sem VAAPI decode exposto; Whisper CPU-only, A/B Vulkan isolado pendente. Nunca forçar Vulkan em navegador/cockpit; não reverter --disable-gpu do Chart Live (400–1500% CPU). RAM é o recurso apertado.
- Gargalos: 16GB RAM, swap cheio, disco Linux 99% / ~2,1GB livres (2026-12-18), muitos navegadores/painéis; #647 (teto RAM/PSS) referenciado, não duplicado. Sanitização #618 tem HUMAN_GATE: apenas referenciar, não executar/alterar.
- BIOS 2026-12-19 21:57 (fotos de Leandro; Aptio X99RS00B, 16384MB): #1 Windows Boot Manager (P4: SWR256G-201II), #2 UEFI Generic Flash Disk, #3 Windows Boot Manager, #4 Ubuntu (P1: SAMSUNG MZ7TY128HDHP-000L1); Restore AC Power Loss [Power Off]; Wake on LAN [Enabled]. Entradas Ubuntu visíveis apenas no P1 Samsung, nenhuma entrada Ubuntu/GRUB visível no P4; BIOS chama o Windows Boot Manager (P4) primeiro — por isso entra direto no Windows, sem menu.

## Contrato (resumo; íntegra na issue)
- **Objetivo:** baseline medido antes/depois e redução da lentidão pelo gargalo real; menu dual boot visível com as três opções decididas (Linux Samsung P1, Linux 256GB P4, Windows 256GB) sem quebrar retorno autônomo das bridges Windows; padrão após timeout a validar com Leandro (recomendação: Windows).
- **Hipótese dual boot condicionada ao inventário (não executar sem R2):** GRUB como Boot #1, timeout ~10s, padrão Windows (chainload) — só desenhar depois do inventário R0 somente leitura de partições e entradas EFI nos dois SSDs (lsblk/fdisk -l somente leitura, efibootmgr -v, conteúdo EFI) Requisito decidido: três opções no menu. Acesso hoje ao Linux do 256GB: sem entrada Ubuntu/GRUB no P4 na BIOS atual, depende do GRUB do Samsung (os-prober) listar o outro Linux ou de inventário R0 para criar a entrada. Alternativa segura: Windows #1 + menu de boot da BIOS sob demanda. Verificar os-prober, Fast Startup/hibernação, Secure Boot/CSM. Restore AC Power Loss [Power On] é decisão separada. Rollback: ordem BIOS fotografada.
- **Fora de escopo:** trocar hardware, forçar Vulkan, apagar sem confirmação item a item, mexer #618.
- **Gates:** R0 medições; R1 mudanças reversíveis com revisor independente; R2 Leandro para boot/BIOS/GRUB, exclusões, merge, Restore AC Power Loss.
- **Rollback:** mudanças isoladas/reversíveis com estado anterior registrado; dual boot restaura a ordem BIOS fotografada e backup de /etc/default/grub.
- **Aceite/E2E:** baseline com números; antes/depois por intervenção; menu com três opções e boot real nas três (Linux Samsung → cockpit/MESTRE; Linux 256GB → sistema sobe; Windows → bridges no logon), com foto/print do menu; reboot sem toque → padrão validado com Leandro; links entregues a Leandro a cada etapa.

## Checklist
- [x] Onboarding: issue + este snapshot + CHANGELOG em branch/PR rastreável.
- [ ] Sessão paralela dedicada registrada.
- [ ] Baseline R0 publicado aqui, incluindo inventário somente leitura de partições/entradas EFI dos dois SSDs e validação do caminho de acesso ao Linux do 256GB (os-prober no GRUB do Samsung ou criação de entrada); menu requisito: três opções.
- [ ] Plano priorizado apresentado a Leandro.
- [ ] Intervenções aprovadas, uma a uma, com antes/depois.
- [ ] Implantação do menu de três opções (gate R2) + E2E de boot real nas três opções com foto/print do menu.
- [ ] Fechamento com aceite de Leandro.

## Registro de etapas
- 2026-12-19: onboarding registrado por Atlas (atlas-mcf[bot]) a pedido de Leandro. Sem execução.
- 2026-12-19 22:05 -03: correção documental do mapa de discos com a fala completada de Leandro (256GB particionado dual boot Linux+Windows; Samsung 128GB = Linux principal do MCF; possíveis dois Linux, sem assumir estado do Linux do 256GB). Substitui o mapa anterior; hipótese de menu condicionada a inventário R0. Lição: confirmar mapa de discos com o dono antes de fechar contrato. Sem execução.
- 2026-12-19 22:06 -03: decisão de Leandro — menu de boot com as três opções (Linux Samsung P1 principal/MCF, Linux da partição do 256GB P4, Windows 256GB). Padrão após timeout não decidido (recomendação: Windows, pelas bridges). Acesso hoje ao Linux do 256GB registrado como caminho a validar (sem entrada P4 na BIOS; os-prober ou inventário R0). Somente documentação.
