# MCF Showcase — Pre-mortem de Patrícia

MCF-SITE-001 — Pre-mortem para MESTRE

Escopo: Debugging e Análise de Falhas apenas. Nenhuma correção proposta/implementada.

Área	Falha provável	Sintoma observável	Como reproduzir/detectar
UX	Hero comunica estética antes de explicar MCF	Usuário não consegue responder rapidamente “o que é / para que serve”	Abrir página sem contexto; após 5–10 s, verificar se propósito, mecanismo e próximo passo são identificáveis
UX	Hierarquia visual excessiva ou CTA ambíguo	Usuário hesita entre ações ou ignora conteúdo importante	Percorrer página visualmente sem clicar; identificar primeiro elemento percebido e primeira ação aparentemente disponível
UX	Showcase vira documentação comprimida	Blocos densos, leitura cansativa, abandono antes da demonstração	Testar leitura em desktop e mobile; observar tamanho dos parágrafos, repetição e distância até evidência concreta
Responsivo	Overflow horizontal ou elementos cortados	Scroll lateral, cards/code blocks escapando da viewport	Testar 320, 360, 390, 768 px e zoom 200%; procurar scrollWidth > clientWidth
Responsivo	Layout funciona apenas nos breakpoints previstos	Sobreposição ou espaços anormais em larguras intermediárias	Redimensionar lentamente entre ~320–1440 px, não apenas presets do DevTools
Responsivo	Texto/CTAs quebram com conteúdo real	Botões deformados, títulos órfãos, cards com alturas inconsistentes	Testar zoom, fonte maior e viewport estreita; observar wrapping e clipping
Motion	Animação compete com compreensão	Elementos continuam se movendo durante leitura ou desviam atenção do CTA	Gravar/observar primeira carga por 15–30 s e durante scroll
Motion	prefers-reduced-motion ignorado	Usuário que pediu redução ainda recebe animações significativas	DevTools → emular prefers-reduced-motion: reduce; comparar comportamento
Motion	Scroll/entrada produz jank	Frames saltam, elementos aparecem tarde ou piscam	CPU throttling + scroll contínuo; observar long tasks/layout shifts
Acessibilidade	Contraste insuficiente no visual “tech”	Texto secundário, bordas ou CTAs difíceis de distinguir	Lighthouse/axe + inspeção dos pares foreground/background
Acessibilidade	Navegação por teclado incompleta	Foco invisível, ordem incoerente ou controle inalcançável	Usar somente Tab, Shift+Tab, Enter, Space, Esc desde o topo
Acessibilidade	Semântica/ARIA incompatível com aparência	Screen reader anuncia controles incorretamente ou estrutura não possui landmarks/headings coerentes	Inspecionar Accessibility Tree e sequência H1→Hn; testar leitor de tela
Performance	Assets visuais pesados comprometem primeira impressão	Hero demora, imagens surgem tarde, CLS/LCP altos	Lighthouse mobile + Network Slow 4G + cache desabilitado
Performance	JS/motion excessivos	Interação atrasada ou CPU alta mesmo após carregamento	Performance profiler; procurar long tasks, listeners e animação contínua
Credibilidade / claims	Showcase afirma capacidades que o repositório não demonstra	Frases como “autônomo”, “produção”, métricas ou garantias sem evidência verificável	Auditar cada claim factual contra README/docs/código/evidências do repo
Credibilidade / claims	Demo visual parece evidência operacional quando é apenas representação	Visitante interpreta animação/mock como execução real do MCF	Revisar textos próximos a diagramas, terminais e métricas; verificar distinção entre exemplo, simulação e evidência
Credibilidade / claims	Terminologia diverge do MCF canônico	Site descreve papéis, fluxo ou autoridade de forma incompatível com documentação	Comparação textual com contratos/docs vigentes do repositório
Browser	Dependência de comportamento Chromium	Safari/Firefox apresentam layout, blur, sticky ou animação diferentes	Executar smoke test em Chromium, Firefox e WebKit
Browser	100vh, sticky/fixed ou viewport mobile falham	Hero cortado, conteúdo escondido pela barra do navegador	Testar navegador mobile real/emulado, rotação portrait↔landscape e scroll
Browser	Hydration/renderização inicial instável	Flash visual, conteúdo muda após load ou console registra mismatch	Hard reload com cache desabilitado; observar console, DOM inicial e layout shifts
Prioridade adversarial

Os maiores riscos para a primeira revisão são credibilidade do showcase, clareza do hero, overflow/zoom mobile, reduced motion, navegação por teclado e comportamento WebKit/Firefox. Esses pontos podem produzir uma página visualmente convincente que falha assim que submetida a condições não ideais.

Aguardando screenshot/preview para revisão adversarial.
