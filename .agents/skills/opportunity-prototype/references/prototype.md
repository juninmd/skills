# Protótipo navegável

## Estrutura

Um arquivo `index.html` autônomo: CSS e JS embutidos, sem build, sem dependência obrigatória de rede. Partir de [prototype-skeleton.html](../templates/prototype-skeleton.html).

1. **Navegação fixa** com uma pílula por sugestão (`#resumo`, `#s1` …), rolável na horizontal no celular.
2. **Resumo**: título ("Cinco próximos passos para X"), um parágrafo com o fio que liga as sugestões e o que já foi feito, a linha "Telas com dados de exemplo. Nada foi alterado no repositório." e o ranking clicável com barras de impacto e esforço.
3. **Uma seção por sugestão**: texto (rótulo, título, por quê, três fatos, como) ao lado de uma tela simulada. Alterne o lado em telas largas; empilhe abaixo de 860 px.
4. **Rodapé**: "Também vale fazer logo" com as correções rápidas.

## Telas simuladas

- Moldura de celular (cerca de 360 px de largura, 640 px de altura, rolagem interna) para produto mobile; janela de navegador ou terminal para produto desktop, CLI ou API.
- Quando existe um "antes", um alternador `Hoje / Proposta` com `aria-pressed` troca o conteúdo da mesma moldura. Marque a dobra da primeira tela se o argumento for espaço.
- A interação prova a ideia: criar o alerta e ver a mensagem chegar, escolher o dia e ver o clima mudar, tocar numa linha e ver o motivo. Um mock estático só serve para comparação visual.
- Fora do app, simule o canal real (prévia de link no mensageiro, notificação do bot) com aparência genérica, sem logotipos de terceiros.
- Dados de exemplo plausíveis do domínio, com nomes inventados ("Banda Exemplo", "Bar Exemplo").

## Estilo

Use as cores, a fonte e o tom do próprio produto quando existirem (leia os tokens CSS do repositório). Contraste AA, alvos de toque de 40 px ou mais, foco visível, `prefers-reduced-motion` respeitado, `min-width: 0` nos itens de grid para evitar estouro. Escape todo texto inserido via `innerHTML`.

## Verificação

```bash
node -e "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();for(const w of [390,1280]){const p=await b.newPage({viewport:{width:w,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+process.argv[1]);const o=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);console.log(w,'overflow',o,'errors',errs.length);await p.screenshot({path:'shot-'+w+'.png',fullPage:true})}await b.close()})()" "$PWD/index.html"
```

Olhe as capturas: nenhuma sobreposição, texto legível, cada alternador e botão funcionando.

## Entrega

Prefira publicar como página privada (artifact) quando o ambiente oferecer; senão, anexe o arquivo HTML. Nunca publique o protótipo no repositório analisado.
