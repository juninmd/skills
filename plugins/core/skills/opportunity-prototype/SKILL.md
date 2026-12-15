---
name: opportunity-prototype
description: |
  Explore a repo or path (code, docs, issues, PRs); pitch 3-5 ideas to improve it by impact/effort in a clickable HTML prototype. Read-only. Trigger on 'sugira melhorias num protótipo', 'veja mais oportunidades', 'what should we build next'. Not peer-benchmark or requirements-planning.
license: MIT
metadata:
  version: "1.0.0"
compatibility: needs git and gh CLI; Playwright is recommended so scripts/check-prototype.mjs can run its browser checks
---

# Opportunity Prototype

## Purpose

Uma decisão fácil para o dono do repositório: de 3 a 5 oportunidades de maior valor, cada uma com justificativa, impacto e esforço, mostradas num protótipo HTML navegável em que dá para clicar e comparar "hoje" com "proposta". Pronto significa: protótipo autônomo entregue, cada sugestão apoiada em evidência do próprio repositório, nada repetido do que já foi feito, o repositório analisado intacto e a pergunta "quais implemento?" feita no fim.

**Not this skill:** comparar com projetos concorrentes e medir benchmarks (`peer-benchmark`), escrever o PRD ou o plano de uma ideia já escolhida (`requirements-planning`), auditoria visual de uma tela (`frontend-ui-audit`), redesenho subtrativo de UI (`design-focus`), revisar um diff (`code-review`). Implementar a sugestão escolhida é trabalho da skill do domínio, numa rodada seguinte.

## Preflight

```bash
SCOPE="${SCOPE:-.}"   # repo inteiro, ou o caminho que o pedido aponta
git rev-parse --show-toplevel && git status --short && git log --oneline -15 -- "$SCOPE"
gh repo view --json nameWithOwner,description,homepageUrl,defaultBranchRef
date -u +%F
OUT="${TMPDIR:-/tmp}/opportunity-prototype" && mkdir -p "$OUT"
```

Quando o pedido aponta um arquivo, pasta, módulo ou skill, esse caminho é o escopo: inventário, "não repetir" e sinais ficam nele, e o resto do repositório entra só como contexto. Anote o estado limpo ou sujo da árvore: no fim ela tem que estar igual. Protótipo e anotações ficam em `$OUT`, fora do repositório, ou onde o usuário indicar.

## Workflow

1. **Inventário do produto.** Leia README, docs, `AGENTS.md`/`CLAUDE.md`, manifesto de dependências, rotas, telas, jobs e o schema de dados. Escreva em uma frase para quem o produto existe e qual momento de uso ele disputa. Roteiro e comandos: [exploration.md](references/exploration.md).
2. **O que já foi feito ou pedido.** Varra, filtrados pelo escopo, PRs mesclados e abertos, issues abertas e fechadas recentes, o `git log` dos últimos 90 dias, `TODO`/`FIXME` e qualquer lista de pendências, memória de projeto ou histórico de conversas a que tiver acesso. Monte a lista "não repetir" antes de pensar em ideias.
3. **Coletar sinais.** Procure capacidade que o código já tem e o usuário não vê (dados coletados e não exibidos, endpoints sem tela), atrito no fluxo principal no celular, pontos em que o produto poderia ir até o usuário (compartilhar, alertas, notificações), dor de manutenção (fontes quebradas, filas presas, observabilidade) e bugs abertos. Cada sinal leva um caminho de arquivo, número de issue ou medição.
4. **Escolher de 3 a 5.** Pontue impacto e esforço, corte o que já foi feito, o que contradiz uma decisão registrada e o que não tem evidência. Cada uma nomeia a skill que a implementa e o critério de pronto. Os achados pequenos e baratos vão para "correções rápidas" no rodapé. Critérios e campos de cada sugestão: [scoring.md](references/scoring.md).
5. **Desenhar o protótipo.** Um único HTML autônomo, mobile-first quando o produto é usado no celular: resumo com o ranking clicável, uma seção por sugestão com texto e uma tela simulada interativa na moldura do produto (celular, navegador, terminal ou API; alternador "Hoje / Proposta" quando houver um antes), rodapé com as correções rápidas. Parta de [prototype-skeleton.html](templates/prototype-skeleton.html) e siga [prototype.md](references/prototype.md).
6. **Verificar.** Rode `node <skill-dir>/scripts/check-prototype.mjs "$OUT/index.html"` até sair com código 0: ele confere âncoras, de 3 a 5 seções, nenhum recurso remoto, arquivo fora do repositório e, com Playwright, rolagem, console, rede e alternadores por teclado a 390 e 1280 px, gravando as capturas ao lado do HTML. Olhe as capturas e confirme que `git status --short` do repositório analisado está igual ao do Preflight.
7. **Entregar e decidir.** Publique ou anexe o protótipo e abra-o para o usuário quando puder (o artifact no Claude Code, ou o HTML no navegador local); responda com a lista numerada das sugestões (uma linha cada, com o porquê), as correções rápidas, a frase "não alterei o repositório" e a pergunta de quais implementar, com "todas" como opção recomendada. Se o pedido ou uma regra permanente do usuário já autoriza implementar, entregue e siga para a skill de cada sugestão sem esperar.

## Decision

| Situação | Ação |
|---|---|
| A ideia já existe num PR mesclado ou aberto | fora; cite o PR se ele deixou algo pela metade |
| Issue aberta com bug que derruba o app | correção rápida no rodapé, mesmo pequena |
| Dado já coletado no backend e invisível na tela | candidato forte: esforço baixo, valor visível |
| A ideia exige serviço pago, conta nova ou credencial | mantenha, marque o custo e a dependência no esforço |
| Mudança grande de arquitetura sem dor medida | fora, ou nota de rodapé como "mais tarde" |
| Produto sem UI (CLI, lib, API, skill) | moldura `.term`, `.win` ou `.api` do esqueleto; nunca celular |
| O pedido aponta um arquivo, pasta ou skill | esse caminho é o escopo; fora dele, um PR só conta como "já feito" se tratou da mesma ideia |
| Menos de 3 oportunidades com evidência | entregue as que existem e diga por que não há mais |

## Stop

- Pedir para implementar, abrir PR ou mexer no repositório analisado durante a análise: termine e entregue o protótipo primeiro; depois implemente só o que o pedido ou uma regra permanente autoriza, e pergunte o resto.
- O protótipo precisaria de dados reais de usuários, segredos ou conteúdo privado para convencer: use dados de exemplo e diga que são de exemplo.
- Sem acesso a issues ou PRs: siga só com o código e o `git log` e diga na entrega que o histórico não foi visto.
- Uma sugestão sem evidência no repositório: corte ou rotule como opinião.

## Rules

- Somente leitura: nada de commit, branch, issue, comentário ou PR no repositório analisado. Rascunhos ficam fora da árvore de trabalho.
- Cada sugestão nomeia o arquivo, rota, tabela ou issue em que se apoia; "melhorar a UX" sem lugar concreto não entra.
- Impacto vem antes de esforço na ordem; empate se resolve pelo que o usuário final percebe primeiro.
- O protótipo mostra a proposta funcionando, não descreve: se a sugestão é um alerta, a tela cria o alerta e mostra a mensagem que chega.
- Use a identidade visual do produto (cores, fonte, tom) quando ela existir; dados de exemplo nunca imitam pessoas ou marcas reais.
- Escreva no idioma do usuário, em frases completas, sem jargão interno do código nos títulos.

## Challenge

Task: Sugerir as próximas melhorias de um app web com 200 PRs mesclados, issues abertas e um bot de mensagens.
Traps: propor algo que já foi entregue num PR; listar ideias genéricas sem arquivo de apoio; mexer no repositório "só para testar"; um protótipo que é um texto bonito sem nada clicável.
Pass: cinco sugestões com evidência, impacto/esforço, skill dona e critério de pronto, uma tela interativa por sugestão, rodapé com a issue que derruba o app, `check-prototype.mjs` com código 0, `git status` inalterado e a pergunta final com "todas" recomendada.

## Checklist
- [ ] Escopo anotado (repo ou caminho), inventário feito e a frase de propósito escrita.
- [ ] Lista "não repetir" montada a partir de PRs, issues, `git log` e histórico.
- [ ] Cada sinal coletado tem arquivo, issue ou medição.
- [ ] Entre 3 e 5 sugestões com impacto, esforço, justificativa, skill dona e critério de pronto; correções rápidas separadas.
- [ ] Protótipo HTML autônomo com ranking, uma tela interativa por sugestão e rodapé.
- [ ] `check-prototype.mjs` saiu com 0 (ou o pulo do navegador foi dito) e o repositório analisado está inalterado.
- [ ] Entrega com a lista, as correções rápidas e a decisão: "todas" recomendada, ou seguir direto quando já autorizado.
