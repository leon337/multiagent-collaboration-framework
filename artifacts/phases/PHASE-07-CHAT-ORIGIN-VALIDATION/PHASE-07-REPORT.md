# MCF-BROWSER-BRIDGE-001 — fase 07
Data: 2026-10-23. Estado: SYNTHETIC_POSTGRES_E2E_VERIFIED / MISSION_OPEN.
MESTRE integra e verifica; Claude/Antigravity contribuiu auditoria e patch do registro; outro CHAT contribuiu execução anterior e auditoria via relay de Leandro.

## Evidência recebida do CHAT
PID535032, candidato bf4d7c0a7ae440ba12b1b0adab3e22dc2e08202c: PASS, exit0, live2/2, after-stop1/1, failed0, skipped0.
Dois registros originais do histórico local foram preservados em pid-535032-source-extract.jsonl com hashes em provenance.json. O histórico é rotativo. A origem CHAT depende do relay de Leandro; não há atestado criptográfico do modo CHAT nem SHA embutido na saída do teste. Este teste usou repositório/ledger em memória.
A auditoria recebida foi registrada em CHAT-POSTGRES-AUDIT-RELAY.md e orientou os critérios da integração durável. A revisão externa do novo harness foi solicitada pelo relay; não foi recebida até este checkpoint.

## Reparos e testes globais
As13 falhas Zod foram reproduzidas e resolvidas ao fornecer DATABASE_URL sintética apenas nos testes com doubles; nenhuma fonte foi alterada para isso. Para a suíte real, MESTRE provisionou PostgreSQL16 de pacotes oficiais Ubuntu, extraídos em diretório temporário privado, sem instalação global, sudo ou serviços pessoais.
Migrações oficiais rodaram duas vezes com exit0. A primeira suíte com banco teve1159PASS/1FAIL/4SKIP; o único FAIL foi o regex de inspeção do registro de adapters, interrompido pelo ternário do #460. Claude isolou a causa e extraiu browserBridgeAdapters(), preservando condições e sem mudar testes. MESTRE revisou o diff, resolveu somente o conflito de formatação e verificou37/37 testes, formatação e typecheck.
Suíte completa após patch:1160PASS/0FAIL/4SKIP, exit0,229,42s, --maxWorkers=1, candidato d6b726d900b26754f61440208fd71ba182342735. Dos4SKIP:1 é bootstrap vazio, aprovado separadamente1/1 em banco exclusivo;3 são E2Es de Cloud externo condicionais, não executados. Não alegar zero skipped global.
A primeira invocação pnpm test -- manteve o separador literal e ignorou os novos argumentos; o JSON foi copiado do caminho canônico e o fato foi registrado. O reteste usou pnpm exec vitest run com os parâmetros efetivos. Não se atribui maxWorkers1 à primeira execução.
pnpm9.10.0 na raiz e11.17.0 dentro do workspace: migrações/testes rodaram no workspace correto com11.17.0.
Claude atingiu cota RESOURCE_EXHAUSTED após entregar o patch. Não houve troca de plano ou modelo. MESTRE implementou o novo harness.

## Persistência conjunta da bridge — evidência final
Candidato testado, antes/depois idênticos:136d948e3da85be3f61fc889d5fc77e27b6466df.
Commit inclui harness PostgreSQL separado, modo opcional --postgres e POSTGRES-DEMO.md. Código de runtime/persistência/guards não foi modificado para acomodar o teste.
Stack real: MissionRuntimeService, SkillExecutor, PermissionEngine, ExternalActionDispatcher, McfBrowserBridgeAdapter com runner padrão, CLI, socket Unix, broker/Native Messaging e Brave descartável; DatabaseService, PostgresMcfRuntimeRepository, OrderedMcfRuntimeRepository e CanonicalExternalActionLedger.
Modo PostgreSQL:PASS, exit0, live1/1, after-stop1/1, failed0, skipped0,9,35s. ReciboVALID único vinculado a missão/faseUUID; ledgerEVIDENCE_VALIDATED; faseCOMPLETED; eventos ordenados pelo bigint; missão/fase/receipt/ledger/eventos recuperados após fechar e recriar pool/repository. ApósSTOP, outra missão produz faseRECOVERING, tentativaFAILED e zero receipts, com uma única chamada ao adapter. O spy observa chamadas e não substitui o método real.
Snapshot durável antes do encerramento:2missões,2fases,1receipt,2tentativas,23eventos. Snapshot e hashes das fontes preservados. O teste inicial falhou por ordenar alias textual sequence::text; a correção foi somente na query do harness (ORDER BY mcf_events.sequence), sem afrouxar asserções. LogFAIL mantido.
Modo original em memória:PASS, live2/2, after-stop1/1, failed/skipped0 no mesmo candidato final. Node bridge24/24PASS. Novo harness:lint, formatação e typecheckPASS; runner node--checkPASS; guard de produção rejeitou antes de abrir browser/banco.

## Cleanup
Cluster encerrado por pg_ctl fast; porta TCP fechada; diretório temporário de pacotes/dados/senha sintética removido. Zero processos com caminhos temporários da bridge; zero diretórios mcf-rt remanescentes. cleanup.json e postgres-stop.txt registram os resultados.

## Limites e continuação
A leitura segue restrita à fixture local. Pareamento e opt-in foram automatizados no popup real; não alegar clique humano. Reabrir o pool comprova persistência entre conexões, não crash recovery do PostgreSQL.
Ainda não homologados: navegação geral, clique/preenchimento de negócio, screenshot, contas reais, endpoint HTTP autenticado completo ou transporte remoto nativo próprio do CHAT. O outro CHAT invocou o harness via conector Remote Desktop Commander.
Suíte global e novo harness são baterias distintas; não somar totais sobrepostos. Não foi executado novo workflow remoto de production-readiness, nem audit atualizado nesta fase sem mudanças de dependências. A aprovação antiga b021b06 não libera este candidato.
Sem merge, push, deploy ou ativação em produção. Três flags seguem desligadas por padrão. Missão permanece aberta.
Próxima frente: revisar o novo harness pelo relay; definir e implementar a menor interação de navegação autorizada, com escopo/consentimento/STOP/evidência, antes de alegar controle geral do navegador.
