# Agentes

A composição oficial do MCF possui **29 agentes nomeados**. **Leandro é a autoridade humana final e não entra na contagem.**

Fonte canônica de composição, competências, acionamento e limites:

- `docs/matrices/MCF-MATRIZ-CONSOLIDADA-DE-COMPETENCIAS-29-AGENTES.md`
- `docs/decisions/MCF-DEC-050-QUATRO-AGENTES-DE-CONTROLE-E-PADRAO-OPERACIONAL-UNIFICADO.md`
- `skills/registry.yaml`

## Contratos individuais

| Nº | Agente | Função oficial | Contrato |
|---:|---|---|---|
| 1 | Léo | Dono da Plataforma — Casa e Runtime dos Agentes (OCI, presença, wake, fila, broker) | [`LEO.md`](./LEO.md) |
| 2 | Mestre | Ponte oficial e orquestração | [`MESTRE.md`](./MESTRE.md) |
| 3 | Leonardo | Produto e requisitos | [`LEONARDO.md`](./LEONARDO.md) |
| 4 | Carlos | Inovação e riscos futuros | [`CARLOS.md`](./CARLOS.md) |
| 5 | Evelyn | Gestão de Design e Experiência | [`EVELYN.md`](./EVELYN.md) |
| 6 | Laura | UX | [`LAURA.md`](./LAURA.md) |
| 7 | Isabela | UI | [`ISABELA.md`](./ISABELA.md) |
| 8 | Marina | Acessibilidade | [`MARINA.md`](./MARINA.md) |
| 9 | Sofia | Arquitetura de Software | [`SOFIA.md`](./SOFIA.md) |
| 10 | Rafael | Engenharia de Software | [`RAFAEL.md`](./RAFAEL.md) |
| 11 | Manoel | Banco de Dados | [`MANOEL.md`](./MANOEL.md) |
| 12 | Renato | Qualidade e Testes | [`RENATO.md`](./RENATO.md) |
| 13 | Bruno | Plataforma, DevOps e SRE | [`BRUNO.md`](./BRUNO.md) |
| 14 | Ricardo | Segurança | [`RICARDO.md`](./RICARDO.md) |
| 15 | Gabriel | Integração, Versionamento e Release | [`GABRIEL.md`](./GABRIEL.md) |
| 16 | Carmem | Documentação Técnica | [`CARMEM.md`](./CARMEM.md) |
| 17 | Emily | Auditoria Independente | [`EMILY.md`](./EMILY.md) |
| 18 | Eduardo | Engenharia Backend | [`EDUARDO.md`](./EDUARDO.md) |
| 19 | Helena | Engenharia Frontend | [`HELENA.md`](./HELENA.md) |
| 20 | André | Engenharia Mobile | [`ANDRE.md`](./ANDRE.md) |
| 21 | Tiago | IA e Machine Learning | [`TIAGO.md`](./TIAGO.md) |
| 22 | Daniela | Engenharia de Dados | [`DANIELA.md`](./DANIELA.md) |
| 23 | Vinícius | Revisão de Código e Refatoração | [`VINICIUS.md`](./VINICIUS.md) |
| 24 | Patrícia | Debugging e Análise de Falhas | [`PATRICIA.md`](./PATRICIA.md) |
| 25 | Lucas | Manutenibilidade e Performance | [`LUCAS.md`](./LUCAS.md) |
| 26 | Augusto | Observabilidade Multiagente | [`AUGUSTO.md`](./AUGUSTO.md) |
| 27 | Beatriz | Avaliação de Agentes | [`BEATRIZ.md`](./BEATRIZ.md) |
| 28 | Miriam | Memória e Gestão do Conhecimento | [`MIRIAM.md`](./MIRIAM.md) |
| 29 | Júlia | Governança e Compliance de IA | [`JULIA.md`](./JULIA.md) |

## Invariantes

- total oficial de agentes: **29**;
- Leandro não é agente e não entra na contagem;
- cada agente nomeado deve possuir contrato individual nesta pasta;
- a matriz consolidada define função oficial, acionamento e fronteiras;
- contratos individuais não podem ampliar competências ou autoridade além das fontes canônicas;
- divergência entre esta pasta e a matriz oficial deve falhar na validação documental.
