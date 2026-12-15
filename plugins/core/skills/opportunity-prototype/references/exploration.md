# Exploração do repositório

Objetivo: em pouco tempo, saber o que o produto faz, o que já foi entregue ou pedido e onde estão os sinais de oportunidade. Leia amplo e raso primeiro; aprofunde só onde um sinal aparecer.

## Produto e código

```bash
rg --files -g '!node_modules' -g '!dist' "$SCOPE" | head -200   # mapa de pastas
rg -n -g '!node_modules' -e 'app\.(get|post)|router\.|@(Get|Post)\(' "$SCOPE" | head -40   # rotas
rg -n -g '!node_modules' -e 'CREATE TABLE|model |@Entity' "$SCOPE" | head -40            # dados
rg -n -g '!node_modules' -e 'TODO|FIXME|HACK|XXX' "$SCOPE" | head -40
```

Leia o README, `docs/`, `AGENTS.md` ou `CLAUDE.md`, o manifesto (`package.json`, `pyproject.toml`, `go.mod`), o `Dockerfile` e os workflows de CI. Anote stack, como roda, quem usa e em qual dispositivo.

## Histórico: o que não repetir

```bash
git log --since='90 days ago' --pretty='%h %ad %s' --date=short -- "$SCOPE" | head -80
gh api 'repos/{owner}/{repo}/pulls?state=all&per_page=50' --jq '.[] | "\(.number) \(.state) \(.merged_at // "-") \(.title)"'
gh api 'repos/{owner}/{repo}/pulls/{n}/files' --jq '.[].filename'   # com escopo: mantenha só os PRs que tocam $SCOPE
gh api 'repos/{owner}/{repo}/issues?state=all&per_page=50' --jq '.[] | select(.pull_request|not) | "\(.number) \(.state) \(.title)"'
```

`gh api` preenche `{owner}` e `{repo}` a partir do remoto; troque `{n}` pelo número do PR. Os PRs de `git log -- "$SCOPE"` (sufixo `(#123)`) já dão a maior parte da lista. Some ao histórico o que estiver na memória do projeto, em threads ou conversas anteriores e em listas de pendências (`ROADMAP`, `TODO.md`, rodapés de PR com "próximos passos"). Uma ideia que aparece como pendência proposta e nunca implementada é candidata forte; uma ideia já mesclada sai.

## Sinais que viram oportunidade

| Sinal | Onde procurar | Exemplo de oportunidade |
|---|---|---|
| Dado coletado e não exibido | módulos do backend sem chamada no front | mostrar no detalhe o que já existe |
| Primeira tela sem conteúdo | captura a 390 px do fluxo principal | conteúdo antes dos controles |
| Compartilhamento genérico | links com `#`, meta `og:` fixas | link próprio por item com prévia |
| Usuário precisa voltar sozinho | bot, e-mail, push já existentes | alerta por busca salva |
| Manutenção às cegas | tabelas de execução, logs de descarte | painel de status interno |
| Bug que derruba | issues abertas com crash, Docker, deploy | correção rápida no rodapé |

## Medições baratas

Quando o produto tem UI, sirva o build localmente e capture a tela principal a 390 e 1280 px antes de opinar sobre ela. Conte o que aparece acima da dobra. Números concretos ("nenhum título de evento aparece sem rolar") convencem mais que adjetivos.
