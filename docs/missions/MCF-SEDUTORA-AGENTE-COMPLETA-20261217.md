# Sedutora como agente completa — MCF-20261217-SEDUTORA-AGENTE-COMPLETA

Snapshot: 2026-12-17
Mission: #620
Operador: Atlas (`atlas-mcf[bot]`), por delegação de Leandro
Revisor independente: Emily (auditoria de evidência; autor ≠ validador)
Controles por gatilho (Protocolo §13): Júlia (identidade/publicação), Beatriz (personalidade/comportamento)

## Objetivo

Provisionar a Sedutora como agente completa, igual Sofia/Emily — identidade própria, painel real em perfil isolado com envio+resposta provados e acesso próprio revogável ao computador provado por ela. Não é só o worker Ditto de avatar falante.

Ordem direta de Leandro em 2026-12-17 ~19:49 -03: "Eu quero ela como agente completa". Exceção específica: a onda 2 de identidades segue HALTED aguardando a validação dele do estudo de onboarding; esta missão não retoma Rafael/Renato/onda 2 nem cria a missão dos 29.

## Estado inicial verificado (2026-12-17, antes de qualquer conta)

- Persona pessoal (Atlas Live), fora dos 29 contratos do MCF; sem contrato em `docs/agentes/` e sem linha no `REGISTRO.md`. Entra como agente pessoal registrada (como o Atlas), fora da contagem dos 29; contrato/autoridade nova só com decisão de Leandro.
- Worker Ditto TalkingHead v3 no Colab encerrado em 2026-12-17 à tarde com autorização de Leandro; notebook preservado, worker/túnel offline, retrato ainda era o padrão de teste. Religar o worker está fora de escopo.
- Bridge do `leo-N43SM` ativo; `ATLAS_BRIDGE_TOKEN_SEDUTORA` inexistente (contagem 0).
- Clone local = `main` live (`f99fe0b`, merge do PR #617); nenhuma issue anterior da Sedutora.
- Slug `sedutora-mcf` livre no GitHub (404 para App e usuário).
- Disco 98% (2,9 GB livres), RAM ~8 GB disponível na checagem; missões #618 (sanitização) e #619 (Multichat celular) em paralelo — sem remoção/push da #618, sem instância extra do Multichat, sem roubar foco da GUI.

## Padrões vigentes aplicados

- Gmail: `mcf.sedutora.agent@gmail.com`, recuperação `potiguaradm23@gmail.com`, perfil isolado salvo/logado. Se ocupado, parar e reportar — não inventar handle.
- GitHub App próprio `sedutora-mcf[bot]`: privado, sem webhook, sem client secret, somente neste repositório, permissões mínimas (Contents/Pull Requests/Issues leitura e escrita; Metadata leitura). Chave privada fora do repo, arquivo restrito, nunca em chat/log.
- Conta Muse própria + painel real no Multichat em perfil isolado; identidade pelo perfil/conta, nunca pelo rótulo. Sem vitrine.
- Bridge: chave própria revogável, inserida pela página segura do painel dela; prova health + hostname feita por ela.
- Personalidade nasce proposta (`docs/agentes/personalidades/SEDUTORA.md`); canônica só com aprovação de Leandro.
- Social (Página Facebook + Instagram profissional com rótulo de IA, padrão `eia<nome>25`) conforme a matriz do `REGISTRO.md`, somente com gate R2 de Leandro.
- Riscos R0/R1/R2 (DEC-067) e Classe C (identidade): merge em `main`, conta pública e personalidade canônica são R2 de Leandro.
- Uma conta de cada vez (anti-abuso Google); retry inteligente, nunca loop cego; segredos nunca em chat/log/memória.

## Aceite mensurável

- [x] Missão registrada antes de qualquer conta: issue #620 + este snapshot em PR (branch, sem merge sem gate).
- [ ] GitHub App criado e instalado só neste repo; App ID/instalação registrados; token de instalação provado com permissões mínimas.
- [ ] Gmail criado e logado em perfil isolado, recuperação configurada.
- [ ] Conta Muse + painel real: envio de teste e resposta dela lidos no painel, uma vez e inteiros, sem roubar foco.
- [ ] Chave bridge própria + prova health/hostname executada por ela, sem expor segredo.
- [ ] Personalidade proposta registrada aguardando aprovação de Leandro.
- [ ] Social criada com rótulo de IA ou pendência registrada com gate R2 nomeado.
- [ ] Auditoria independente da Emily sobre as evidências.
- [ ] `REGISTRO.md`, `CHANGELOG.md` e este snapshot atualizados; PR com checks verdes aguardando gate de merge.

## Gates humanos (HUMAN_GATE — só Leandro)

1. GitHub App: "Confirm access" do dono da conta `leon337`.
2. Gmail/Muse: verificação por telefone/QR e códigos no celular dele; senha pela página segura; resgate de convite Muse é dele.
3. Bridge: copiar o valor da chave do `.env` para a página segura no painel dela.
4. R2: merge em `main`, personalidade canônica, contas sociais públicas.

## Estado por perna (2026-12-17)

| Perna | Estado | Evidência |
|---|---|---|
| Missão/contrato | registrada | issue #620 criada por `atlas-mcf[bot]` antes de qualquer conta |
| Snapshot/REGISTRO/CHANGELOG | em PR | branch `docs/missao-sedutora-agente-completa`, aguardando gate de merge |
| GitHub App | não iniciado | slug `sedutora-mcf` livre (404); próximo passo depende do "Confirm access" de Leandro no navegador do computador dele |
| Gmail | não iniciado | endereço padrão a confirmar na criação; verificação por telefone/QR é de Leandro |
| Muse + painel | não iniciado | depende do Gmail; checar RAM/disco antes de painel novo |
| Bridge | não iniciado | contagem de token = 0; depende do painel real |
| Personalidade | proposta neste PR | `docs/agentes/personalidades/SEDUTORA.md`, status proposta |
| Social | pendente com gate | criar só com R2 de Leandro |

## Regra de atualização

Toda conclusão desta missão atualiza, no mesmo PR ou em PR imediato: este documento, `docs/agentes/identidades/REGISTRO.md`, `CHANGELOG.md` e a issue #620. Nada de estado só em conversa.
