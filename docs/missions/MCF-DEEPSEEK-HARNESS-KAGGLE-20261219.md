# MCF DeepSeek Harness no Kaggle — missão #648

**Identificador:** MCF-20261219-DEEPSEEK-HARNESS  
**Issue:** [#648](https://github.com/leon337/multiagent-collaboration-framework/issues/648)  
**Missão relacionada:** [#625 — qualificação do Kaggle GPU](https://github.com/leon337/multiagent-collaboration-framework/issues/625)  
**Snapshot:** 2026-12-19  
**Estado:** IN_PROGRESS  
**Classificação:** EXPERIMENTAL — harness externo, sessão Kaggle efêmera  
**Coordenador:** MESTRE  
**Autoridade humana final:** LEANDRO

## 1. Objetivo

Estabilizar uma interface de chat DeepSeek R1 no Kaggle, operada por agente via CLI oficial, acessível pelo navegador com autenticação, e transformar o procedimento em conhecimento reproduzível do MCF. Esta missão registra a execução real, inclusive falhas, hipóteses, correções e resultados negativos.

A missão #625 qualificou hardware, CLI, GPU e workloads de Whisper/embeddings e registrou uma prova separada de vLLM + Qwen2.5-Coder 32B. A #648 é especificamente sobre o notebook de chat Transformers + Gradio e seu comportamento fim a fim.

## 2. Ambiente e arquitetura observados

| Componente | Estado observado |
|---|---|
| Host operador | `leo-N43SM`, Linux |
| Acesso remoto | Remote Desktop Commander, device `a58fcb63-c5f8-4612-9dd6-82c1872a72ee` |
| CLI | Kaggle CLI 2.2.5 |
| Conta Kaggle | `leon337`, OAuth |
| Diretório de trabalho | `/tmp/mcf-deepseek-harness` |
| Kernel privado | `leon337/mcf-deepseek-harness` |
| Notebook | `deepseek_harness.ipynb` |
| GPU do kernel | 2 × NVIDIA Tesla T4 |
| Internet do kernel | habilitada |
| Model Source | `deepseek-ai/deepseek-r1/Transformers/deepseek-r1-distill-qwen-1.5b/2` |
| Stack | Python, PyTorch, Transformers, Accelerate, Gradio |
| Interface | Gradio ChatInterface |
| Exposição | túnel temporário `*.gradio.live`, protegido por Basic Auth |
| Keepalive | loop de espera após `demo.launch`; runtime permanece ativo enquanto Kaggle mantiver a sessão |
| Persistência | não é serviço 24/7; sessão e URL são efêmeras |

A GPU é alocada no Kaggle. A máquina local não precisa de GPU NVIDIA; é usada para CLI, edição do notebook e controle remoto.

## 3. Topologia operacional

```text
MESTRE / agente autorizado
        |
        v
leo-N43SM (RDC + Kaggle CLI 2.2.5 + OAuth)
        |
        | kaggle kernels push / status / logs / output
        v
Kaggle Kernel privado: leon337/mcf-deepseek-harness
        |
        +-- Model Source DeepSeek R1 Distill Qwen 1.5B
        +-- PyTorch + Transformers (device_map=auto)
        +-- função de geração + limpeza de resposta
        +-- Gradio ChatInterface
        |
        v
URL efêmera gradio.live + autenticação
        |
        v
Navegador Brave autorizado do usuário/agente
```

## 4. Linha do tempo de execução e erros

> Os números de versão abaixo representam as iterações do kernel observadas na sessão. Antes de reutilizar, reconciliar com o histórico de versões do Kaggle; não assumir que o número mais alto está saudável.

| Iteração | Ação / sintoma | Diagnóstico | Resultado / aprendizado |
|---|---|---|---|
| v1 | Criação do notebook de chat a partir de uma pasta local e push via CLI | Notebook novo, privado, GPU/internet habilitadas | Kernel criado. |
| v1 inicial | Uso como referência do kernel comunitário `josephrynkiewicz/reasoningvllm10` | Conteúdo original era avaliação matemática, não interface de chat | Não copiar como se fosse Harness. |
| v1/v2 | Status RUNNING, logs vazios e sem arquivos de output disponíveis | Estado RUNNING não prova que modelo ou servidor estejam prontos | Exigir marcador explícito e teste real. |
| v2 | Falha de execução por célula documental tratada como código | Célula de documentação estava com `cell_type=code` | Corrigido para Markdown; validar sintaxe/estrutura de todas as células antes do push. |
| v3/v4 | Carregamento do modelo e criação do túnel Gradio | Transformers encontrou Model Source; Gradio subiu | A cadeia de inicialização foi provada em uma execução. |
| tentativa GPU única | Alteração para `device_map={"": 0}` e `low_cpu_mem_usage=True` | Execução ficou presa durante a carga; não houve prova de sucesso | Revertido. Não regredir a distribuição automática sem teste. |
| v5 | `device_map="auto"` com duas T4 | Modelo carregou e URL foi emitida | Configuração conhecida como funcional para carga. |
| v6 | Inclusão de keepalive após Gradio | Necessário impedir que o processo termine logo após o lançamento do servidor | A sessão precisa permanecer RUNNING para o túnel continuar vivo. |
| v7 | Reversão para `device_map="auto"`, ChatInterface em formato messages e keepalive | Kernel ficou RUNNING; URL temporária abriu no Brave | Autenticação funcionou e uma mensagem foi submetida. |
| v7 — teste UI | Primeira resposta continha texto de raciocínio em inglês, seguida de resposta pt-BR incoerente, truncada e com terminologia corrompida | Falha de qualidade/decodificação da resposta; conectividade e inferência estavam funcionando | Não declarar aceite funcional apenas porque o endpoint respondeu. |
| tentativa de correção seguinte | `kaggle kernels push` rejeitado com `Maximum batch GPU session count of 2 reached` | Limite de sessões GPU simultâneas da conta/ambiente | Identificar e encerrar sessão ociosa pela UI/controle autorizado antes de novo push; não apagar kernel nem fazer retry cego. |

### Erros e fatos que não devem ser confundidos

1. **404 de slug anterior:** `leon337/reasoningvllm10` não existia. Era incorreto dizer que uma cópia havia sido criada.
2. **RUNNING sem evidência:** Kaggle pode reportar RUNNING sem logs úteis ou output; o estado não substitui teste de modelo.
3. **Túnel expirado:** URL `gradio.live` de uma execução anterior deixou de responder após encerramento do runtime. URL nova deve ser lida dos logs da execução atual.
4. **Célula de Markdown como código:** erro de estrutura do notebook, não falha do modelo.
5. **GPU única:** `device_map={"":0}` não foi validado; `device_map="auto"` com 2 T4 foi a configuração que carregou.
6. **Resposta de baixa qualidade:** modelo 1.5B pode ser limitado; além disso, a decodificação com `skip_special_tokens=True` pode apagar marcadores especiais como `</think>` e misturar conteúdo de raciocínio com a resposta final. Esta é hipótese técnica a validar com decodificação preservando tokens especiais.
7. **Limite de sessões GPU:** `Maximum batch GPU session count of 2 reached` impediu push de nova versão. Ação correta é reconciliar sessões ativas, não repetir push indefinidamente.

## 5. Correção técnica em andamento

### 5.1 Decodificação DeepSeek-R1

O código original usava:

```python
tokenizer.decode(generated_tokens, skip_special_tokens=True)
```

A correção em preparação usa `skip_special_tokens=False`, preserva os delimitadores de raciocínio e retorna apenas o texto posterior a `</think>`. Se houver `<think>` sem fechamento, a função deve falhar de forma segura, sem devolver o raciocínio interno. Se não houver marcadores, pode retornar a saída limpa, sem tokens estruturais.

### 5.2 Prompt e geração

- System prompt em pt-BR, exigindo somente resposta final, sem revelar raciocínio interno, rascunhos ou análise privada.
- Geração determinística (`do_sample=False`) para smoke tests e menor variabilidade durante diagnóstico.
- Penalidade de repetição moderada.
- Limite explícito de tokens de saída e fallback quando a resposta final estiver vazia.
- Histórico Gradio em formato `messages`, sem duplicar a mensagem atual.
- Teste de inferência automatizado antes de lançar a interface.

**Limitação:** prompt e pós-processamento não transformam um modelo 1.5B em modelo grande. Se a resposta continuar incorreta ou fraca, comparar com o modelo Qwen2.5-Coder-32B-Instruct-AWQ já qualificado na missão #625, avaliando latência (~4,1 tokens/s na primeira requisição registrada), consumo de GPU e adequação à conversa. A troca depende de decisão registrada e não deve ser feita silenciosamente.

## 6. Runbook provisório de operação

### Pré-checagem

1. Confirmar RDC online e identidade do dispositivo autorizado.
2. Confirmar Kaggle CLI e conta `leon337` sem expor token:
   `kaggle --version`
3. Inspecionar `kernel-metadata.json`: kernel privado, GPU, internet e Model Source corretos.
4. Validar JSON e sintaxe Python do notebook local.
5. Consultar sessões ativas do Kaggle e não exceder o limite simultâneo de GPU.
6. Confirmar que o push não irá expor arquivos locais, credenciais ou dados do usuário.

### Envio e acompanhamento

```bash
kaggle kernels push -p /tmp/mcf-deepseek-harness
kaggle kernels status leon337/mcf-deepseek-harness
kaggle kernels logs leon337/mcf-deepseek-harness
kaggle kernels output leon337/mcf-deepseek-harness -p /tmp/mcf-deepseek-output
```

Não considerar concluído até observar, na execução correspondente:
- marcador de modelo carregado;
- marcador e conteúdo do smoke test;
- URL Gradio emitida;
- processo de keepalive ativo;
- UI autenticada;
- pergunta enviada e resposta final real recebida.

### Acesso

- Abrir a URL `gradio.live` emitida pela execução atual.
- Usar credenciais geradas no runtime; nunca salvar senha em GitHub ou logs compartilhados.
- A URL é efêmera e a interface só permanece acessível enquanto o runtime e o túnel estiverem ativos.
- Não prometer serviço contínuo/24×7 em Kaggle.

### Recuperação

- Se URL antiga falhar: consultar logs da execução atual; não reutilizar URL anterior.
- Se status RUNNING sem log: consultar UI Kaggle e eventos ativos; não assumir que o modelo está pronto.
- Se limite de sessões GPU for atingido: localizar sessões ociosas e encerrá-las pela interface autorizada; não apagar kernel.
- Se carga ficar presa: conferir logs, versão, Model Source, VRAM e estratégia de distribuição; evitar retry idêntico.
- Se resposta expuser raciocínio: preservar tokens especiais na decodificação e extrair apenas a resposta final.
- Se resposta estiver semanticamente ruim: executar testes de benchmark e comparar modelo/quantização; não mascarar erro com prompt excessivo.

## 7. Critérios de aceite

- [ ] Kernel privado, conta, GPU e Model Source confirmados.
- [ ] Carga do modelo comprovada por log.
- [ ] Smoke test de código retorna resposta final correta e sem raciocínio interno.
- [ ] Teste UI pt-BR, resposta coerente, completa e sem tokens especiais.
- [ ] Teste multi-turn sem duplicação ou perda de histórico.
- [ ] URL atual abre com autenticação e responde a uma pergunta real.
- [ ] Keepalive confirmado e limites de sessão documentados.
- [ ] Runbook reproduzido por agente diferente do autor.
- [ ] Auditoria independente.
- [ ] Nenhum segredo publicado no GitHub.
- [ ] Evidência e decisão de Leandro registradas para eventual uso recorrente.

## 8. Guardrails

- Notebook e Model Source permanecem privados.
- Não publicar modelos, datasets ou outputs pessoais.
- Não registrar senha, token, cookie, API key, URL assinada ou conteúdo privado em issues/commits.
- Não apagar kernel nem alterar configurações da conta sem autorização.
- Não alegar sucesso com base somente no status RUNNING ou na URL.
- Toda nova versão exige hipótese, alteração identificável e critério de validação.
- Esta documentação em branch/PR não implica merge em `main`, deploy ou ativação automática do runtime MCF.

## 9. Próxima atualização

Registrar aqui o resultado da liberação de slot GPU, push da correção de decodificação, logs do smoke test e novo teste real pela UI. Atualizar também Issue #648 e CHANGELOG no mesmo ciclo documental.
