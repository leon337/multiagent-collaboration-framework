. A auditoria aplica o contrato de Emily e trata como bloqueante qualquer equivalência entre 29 papéis/contratos canônicos e 29 modelos de IA independentes. Não encontrei conteúdo indexado do apps/mcf-showcase na branch padrão via busca conectada; portanto, este documento funciona como contrato de claims para a implementação, e não como certificação linha a linha do copy ainda não verificável.

CLAIMS-AUDIT.md
MCF Showcase — Claims Audit

Mission: MCF-SITE-001
Auditor: Emily — Auditoria Independente
Purpose: Controlar claims públicos do showcase do Multiagent Collaboration Framework (MCF) antes de release.
Status: Pre-release quality gate

1. Regra central

Todo claim público do MCF deve distinguir claramente:

o que está documentado;

o que está implementado;

o que foi observado/testado;

o que é experimental;

o que é planejado/candidato;

e o que ainda não possui evidência suficiente.

Uma especificação, contrato, arquitetura ou roadmap não constitui, por si só, evidência de execução real.

Regra crítica: 29 agentes

O MCF possui 29 papéis/agentes canônicos definidos por contratos e competências.

Isso NÃO significa automaticamente:

29 modelos de IA independentes;

29 LLMs diferentes;

29 processos simultâneos;

29 contextos cognitivos independentes;

29 agentes executando concorrentemente;

29 instâncias autônomas permanentemente ativas.

Qualquer copy, animação, diagrama ou métrica que permita razoavelmente essa interpretação deve ser corrigido.

Formulação preferida:

29 papéis canônicos de agentes, com responsabilidades, competências e limites definidos.

Quando necessário:

Os 29 papéis canônicos não implicam 29 modelos de IA independentes ou simultaneamente ativos.

2. Allowed Claims

Os claims abaixo são aceitáveis desde que continuem compatíveis com a documentação e evidência vigentes no release auditado.

Identidade

ALLOWED

Multiagent Collaboration Framework (MCF)

Um framework para coordenação estruturada de trabalho multiagente.

O MCF organiza agentes especializados por papéis, responsabilidades, autoridade e contratos explícitos.

O MCF define 29 papéis canônicos de agentes.

Governança

ALLOWED

O MCF separa capacidade operacional de autoridade para agir.

O MCF utiliza contratos, gates, critérios de aceite e mecanismos de rastreabilidade para governar missões.

A autoridade humana pode ser preservada por HUMAN_GATE quando uma decisão exige aprovação humana.

LEANDRO permanece a autoridade humana final no modelo operacional definido pelo MCF.

Coordenação

ALLOWED, quando suportado pelos artefatos correspondentes:

O MESTRE atua como orquestrador do fluxo multiagente.

Missões podem ser decompostas e encaminhadas para papéis especializados.

Handoffs estruturados preservam contexto operacional e responsabilidade entre etapas.

O MCF utiliza identificadores e registros de missão para melhorar rastreabilidade.

Evidência e qualidade

ALLOWED

O MCF trata evidência como parte do processo de execução e validação.

Auditoria e execução possuem responsabilidades distintas.

Claims e entregas podem ser submetidos a gates e auditoria antes de liberação.

O framework prevê classificação e tratamento explícito de não conformidades.

Posicionamento

ALLOWED

Governed multi-agent collaboration.

Evidence-driven multi-agent coordination.

Coordenação multiagente com autoridade explícita, rastreabilidade e gates.

Essas frases descrevem a proposta arquitetural. Elas não devem ser convertidas em garantias absolutas de segurança, correção ou autonomia.

3. Prohibited / Unsafe Claims
3.1 29 agentes ≠ 29 modelos independentes

PROHIBITED

29 independent AI models

29 independent AIs

29 autonomous intelligences

29 LLMs working together

29 AI minds

29 agents running simultaneously

Uma equipe de 29 IAs independentes

salvo se uma demonstração específica produzir evidência verificável exatamente para aquela configuração e o texto limitar explicitamente o claim à execução demonstrada.

CORRECT TO

29 canonical agent roles

ou:

29 papéis canônicos de agentes, definidos por contratos especializados.

3.2 Autonomia absoluta

PROHIBITED

Fully autonomous

Zero human intervention

Runs everything autonomously

Replaces human oversight

No human supervision required

O MCF possui autoridade humana, limites e gates. Autonomia deve sempre ser descrita dentro do escopo efetivamente autorizado.

CORRECT TO

Supports bounded agent execution under explicit authority and governance.

ou:

Permite execução multiagente dentro de limites e autoridades definidos.

3.3 Garantias absolutas

PROHIBITED

100% reliable

Error-free

Hallucination-free

Fail-safe

Impossible to bypass

Guarantees correctness

Guarantees security

Eliminates hallucinations

Testes e controles reduzem riscos; não demonstram ausência universal de falhas.

CORRECT TO

Designed to improve traceability and verification.

Introduz controles destinados a reduzir execução sem evidência ou autoridade adequada.

3.4 Superioridade não demonstrada

PROHIBITED sem estudo comparativo verificável

The world's most advanced multi-agent framework

The first framework to...

Better than every other agent framework

The safest multi-agent framework

Industry-leading

Unmatched reliability

Production-grade / enterprise-grade

Termos de superioridade exigem metodologia, população comparada, critérios e evidência reproduzível.

3.5 Roadmap apresentado como realidade

PROHIBITED

Qualquer funcionalidade classificada como:

PLANNED;

CANDIDATE;

PROPOSED;

EXPERIMENTAL;

não pode aparecer visual ou textualmente como capacidade consolidada.

REQUIRED

Exibir estado de maturidade quando ele for material para interpretação do visitante.

4. Evidence / Source Expectations
4.1 Hierarquia mínima de evidência

Claims devem apontar, conforme aplicável, para:

decisão normativa vigente;

contrato ou especificação canônica;

implementação;

testes;

execução observada;

receipt/log/artefato;

auditoria independente.

A existência de um nível inferior não substitui automaticamente os superiores.

Exemplo:

documentado → implementado → testado → observado → auditado

O site não deve promover um claim para o próximo nível sem evidência correspondente.

4.2 Claims arquiteturais

Devem possuir referência para documentação canônica vigente.

Exemplos:

número de papéis canônicos;

responsabilidades;

autoridade;

gates;

handoffs;

arquitetura;

modelo de governança.

4.3 Claims de implementação

Exigem evidência no código/artefato correspondente.

Uma documentação dizendo que uma funcionalidade existe não é suficiente para classificá-la como implementada.

4.4 Claims de funcionamento

Exigem pelo menos:

implementação identificável;

teste ou execução verificável;

resultado observável.

Para claims relevantes à confiança do produto, preferir receipt ou outra evidência reproduzível.

4.5 Métricas

Toda métrica pública deve responder:

O que foi contado?

Em qual revisão/data?

Qual é a fonte?

Qual é o escopo?

Evitar números decorativos que aparentem telemetria real.

Exemplo:

29 canonical roles

é aceitável se a matriz canônica vigente contiver exatamente 29.

Já:

29 agents active

exige evidência runtime daquele estado específico.

5. Wording Corrections
Evitar	Preferir
29 independent AI agents	29 canonical agent roles
29 AI models	29 agent roles/contracts
AI workforce of 29 agents	system of 29 canonical specialized roles
Fully autonomous framework	governed multi-agent framework
Agents can do anything	agents operate within defined capabilities and authority
Guaranteed execution	governed / evidence-tracked execution
Error-free collaboration	collaboration with explicit verification and audit mechanisms
Eliminates hallucinations	introduces verification and evidence requirements
Every action is verified	actions subject to the applicable verification/gate rules
Complete audit trail	traceability/audit records where the applicable runtime and mission protocol produce them
Production ready	use only with explicit release evidence and defined production criteria
Secure by design	designed with explicit authority and control boundaries
Self-healing	recovery/remediation mechanisms, naming the actual implemented mechanism
Human-free	human authority preserved where required
Agents decide autonomously	agents act within delegated authority
Real-time orchestration	use only if runtime evidence demonstrates real-time behavior
Infinite scalability	omit; replace with measured scalability results
Enterprise-grade	omit unless concrete enterprise criteria are defined and demonstrated
6. Visual Claims Are Claims

Copy audit também se aplica a representação visual.

Não permitido

mostrar 29 nós executando simultaneamente quando isso não é uma execução observada;

representar cada papel como um modelo independente;

mostrar gates inexistentes como concluídos;

apresentar métricas fictícias como telemetria;

apresentar animações simuladas como runtime real;

usar badges como VERIFIED, SECURE, PRODUCTION ou AUDITED sem gate correspondente.

Permitido

Diagramas conceituais devem ser identificáveis como:

Architecture

Conceptual flow

Example mission

Simulated visualization

quando houver risco de confusão com runtime observado.

7. Demo / Mission Trace Rules

Uma demonstração apresentada como real deve possuir vínculo verificável com sua execução.

Preferencialmente registrar:

mission_id;

trace_id;

papéis participantes;

estado;

gates;

evidências;

resultado;

limitações.

Uma animação criada apenas para explicar o funcionamento deve ser tratada como representação, não como prova de funcionamento.

8. Claim Severity
CRITICAL

evidência fabricada;

execução simulada apresentada como real;

estado futuro apresentado conscientemente como capacidade existente;

falsa certificação/auditoria.

Resultado: bloqueio de release.

HIGH

“29 agentes” apresentado como 29 modelos independentes;

garantia absoluta sem evidência;

claim relevante de produção/segurança/confiabilidade sem suporte;

capacidade experimental apresentada como consolidada.

Resultado: corrigir antes do release.

MEDIUM

métrica sem contexto suficiente;

terminologia ambígua;

ausência de estado de maturidade;

diagrama que possa induzir interpretação incorreta.

Resultado: corrigir ou obter aceitação formal.

LOW

wording excessivamente promocional;

inconsistência terminológica sem impacto factual;

oportunidade de melhorar referência/evidência.

9. Final Pre-Release Audit Checklist
Claims

Cada claim técnico relevante possui fonte identificável.

Nenhum claim excede sua evidência.

Nenhum roadmap é apresentado como implementação atual.

Nenhum experimento é apresentado como capacidade consolidada.

Nenhuma garantia absoluta aparece sem prova compatível.

Claims comparativos possuem metodologia verificável ou foram removidos.

29 papéis canônicos

O site fala em 29 canonical roles / 29 papéis canônicos.

Não afirma nem implica 29 modelos independentes.

Não afirma nem implica 29 LLMs distintos.

Não afirma execução simultânea dos 29 sem evidência runtime.

Diagramas e animações preservam essa distinção.

Governança

Capacidade e autoridade são apresentadas como conceitos distintos.

HUMAN_GATE não é escondido para aumentar aparência de autonomia.

A autoridade humana final permanece corretamente representada.

MESTRE é apresentado como orquestrador, não como autoridade humana final.

Agentes não recebem poderes além de seus contratos.

Evidência

Links de evidência funcionam.

Commits/artefatos referenciados existem.

Métricas possuem fonte, escopo e contexto.

Demonstrações reais são distinguíveis de simulações.

Badges de estado correspondem ao estado verificável.

Claims de execução possuem evidência de execução, não apenas documentação.

Consistência visual

Diagramas não exageram autonomia.

Animações não fabricam concorrência.

Dashboards fictícios não parecem telemetria real.

IMPLEMENTED, EXPERIMENTAL, PLANNED/CANDIDATE e HISTORICAL são distinguíveis quando aplicáveis.

Elementos promocionais não contradizem documentação técnica.

Release gate

Antes da publicação:

revisar o copy renderizado, não apenas arquivos-fonte;

revisar desktop e mobile;

revisar metadata/SEO/OpenGraph;

revisar textos de imagens, diagramas e animações;

revisar CTAs e páginas secundárias;

validar novamente claims voláteis contra o estado atual do repositório;

registrar commit/revisão auditada;

registrar achados e respectivas remediações;

executar reteste após qualquer correção HIGH/CRITICAL.

10. Gate de Emily

O showcase NÃO DEVE SER LIBERADO enquanto existir qualquer achado CRITICAL ou HIGH aberto.

Em especial, é condição explícita de release:

29 canonical agent roles/contracts ≠ 29 independent AI models.

Nenhum texto, número, animação, diagrama ou interação deve apagar essa distinção.

A aprovação final de claims deve se referir a uma revisão/commit específico. Alterações posteriores em copy, métricas ou representações técnicas invalidam a aprovação daquela superfície até nova verificação.

Audit conclusion

Current result: CONDITIONAL / PRE-RELEASE CONTRACT

Este documento define os critérios de claims para apps/mcf-showcase.

Ele não certifica o copy final até que a versão efetivamente destinada ao release seja inspecionada contra estes critérios.

Release rule: zero CRITICAL, zero HIGH, demais achados tratados conforme o contrato de auditoria da Emily.

Limitação registrada: a busca conectada ao repositório não retornou o conteúdo atual de apps/mcf-showcase; por isso não estou declarando o copy existente como aprovado. Para o gate final de Emily, a auditoria deve ser repetida sobre o commit/revisão exatos destinados ao release.
