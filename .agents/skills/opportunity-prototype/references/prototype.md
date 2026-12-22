# Protótipo navegável

## Estrutura

Um arquivo `index.html` autônomo: CSS e JS embutidos, sem build, sem dependência obrigatória de rede. Partir de [prototype-skeleton.html](../templates/prototype-skeleton.html).

1. **Navegação fixa** com uma pílula por sugestão (`#resumo`, `#s1` …), rolável na horizontal no celular.
2. **Resumo**: título ("Cinco próximos passos para X"), um parágrafo com o fio que liga as sugestões e o que já foi feito, a linha "Telas com dados de exemplo. Nada foi alterado no repositório." e o ranking clicável com barras de impacto e esforço.
3. **Uma seção por sugestão**: texto (rótulo, título, por quê, três fatos, como) ao lado de uma tela simulada. Alterne o lado em telas largas; empilhe abaixo de 860 px.
4. **Rodapé**: "Também vale fazer logo" com as correções rápidas.

## Telas simuladas

- A moldura imita onde o produto vive, e o esqueleto traz as quatro: `.phone` (celular, cerca de 360 × 640 px, rolagem interna) só para produto mobile; `.frame.win` para site ou app desktop; `.frame.term` para CLI, biblioteca, skill ou pipeline; `.frame.api` para resposta de API. Celular num produto sem celular esconde o produto real.
- Quando existe um "antes", um alternador `Hoje / Proposta` com `aria-pressed` troca o conteúdo da mesma moldura. Marque a dobra da primeira tela se o argumento for espaço.
- A interação prova a ideia: criar o alerta e ver a mensagem chegar, escolher o dia e ver o clima mudar, tocar numa linha e ver o motivo. Um mock estático só serve para comparação visual.
- Fora do app, simule o canal real (prévia de link no mensageiro, notificação do bot) com aparência genérica, sem logotipos de terceiros.
- Dados de exemplo plausíveis do domínio, com nomes inventados ("Banda Exemplo", "Bar Exemplo").

## Estilo

Use as cores, a fonte e o tom do próprio produto quando existirem (leia os tokens CSS do repositório). Contraste AA, alvos de toque de 44 px ou mais, foco visível, `prefers-reduced-motion` respeitado, `min-width: 0` nos itens de grid para evitar estouro. Escape todo texto inserido via `innerHTML`.

## Verificação

```bash
node <skill-dir>/scripts/check-prototype.mjs "$OUT/index.html"   # código 0 = aprovado
```

Sem Playwright o script roda só as checagens estáticas e imprime `SKIP`: diga isso na entrega. As capturas `shot-390.png` e `shot-1280.png` ficam ao lado do HTML, nunca no repositório analisado. Olhe-as: nenhuma sobreposição, texto legível. Botões de alternância usam `aria-pressed` e seções de sugestão usam `id="s1"` a `id="s5"`, que é o que o script procura.

## Entrega

Prefira publicar como página privada (artifact) quando o ambiente oferecer; senão, anexe o arquivo HTML. Nunca publique o protótipo no repositório analisado.

Depois, abra o resultado para o usuário quando o ambiente permitir: no Claude Code com artifacts, abra o artifact publicado e ponha o link na resposta; numa máquina com navegador, abra o arquivo local; numa sessão sem tela (nuvem, CI), só o link ou o anexo.

```bash
case "$(uname -s)" in Darwin) open "$OUT/index.html" ;; Linux) xdg-open "$OUT/index.html" ;; *) start "" "$OUT/index.html" ;; esac
```
