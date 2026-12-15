# Escolha e formato das sugestões

## Pontuação

Dê a cada candidata duas notas de 0 a 100 e uma frase de evidência.

| Nota | Alta quando | Baixa quando |
|---|---|---|
| Impacto | atinge a tela ou o fluxo que todo usuário usa; traz o usuário de volta; espalha o produto; evita perda de dados ou de conteúdo | afeta uma tela rara; ganho só estético; depende de adoção incerta |
| Esforço | exige serviço novo, migração de dados, conta paga, mudança de contrato | reaproveita dado, módulo ou canal que já existe; só front ou só leitura |

Ordene por impacto e, no empate, por menor esforço. Corte: o que já foi feito, o que contradiz uma decisão registrada (ADR, comentário de PR, README), o que não tem evidência e o que duplica outra sugestão. Fique com 3 a 5; variedade ajuda (uma de primeira impressão, uma de alcance, uma de retorno, uma de manutenção).

## Campos de cada sugestão

1. **Rótulo curto** com número e tema ("1 · Primeira tela").
2. **Título** que descreve o problema ou o ganho em linguagem do usuário, não do código.
3. **Por quê**: um parágrafo com o estado atual, a evidência (arquivo, issue, medição) e a proposta.
4. **Três fatos**: impacto (com o motivo), um número ou risco que convence, esforço em dias e onde mexe.
5. **Como**: duas a quatro linhas com arquivos, rotas, tabelas e o que é reaproveitado.
6. **Tela**: o que a simulação mostra e qual interação prova a ideia.
7. **Quem implementa**: a skill do domínio que faz a mudança e o critério de pronto verificável ("o script reprova um alternador quebrado"), para a rodada seguinte começar sem reler o repositório.

## Correções rápidas

Até três itens pequenos (horas, não dias) que valem fazer logo: bug aberto, configuração quebrada, carregamento que bloqueia, fila presa. Um título e uma frase cada, com o arquivo ou a issue. Diga se já estavam anotados como pendência.

## Texto da entrega

Lista numerada, uma linha por sugestão com o nome em negrito e o porquê; uma frase com as correções rápidas; "Não alterei o repositório."; e a pergunta de quais implementar, com "todas" recomendada. Quando o pedido ou uma regra permanente já autoriza implementar, troque a pergunta pelo plano: uma linha por sugestão com a skill e o critério de pronto. Nada de replay da exploração.
