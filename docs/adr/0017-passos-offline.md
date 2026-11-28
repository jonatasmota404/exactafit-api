# ADR 0017 — Passos do dia offline: reenvio idempotente por (usuário, dia)

- **Status:** aceito
- **Data:** 2026-11-28
- **Autor:** Jônatas Júnior

## Contexto
O [ADR 0004](0004-uso-offline-e-sincronizacao.md) e o [ADR 0015](0015-registro-de-refeicao-offline.md) definiram o offline por `id` gerado no aparelho ([ADR 0013](0013-idempotencia-por-id-do-cliente.md)). Os passos do dia (tarefa 15b) não têm `id` do aparelho: há um estado por pessoa e por dia, que o aparelho marca com um toque e corrige ao longo do dia, às vezes sem rede.

## Decisão
- Os passos funcionam offline. O app reenvia o estado do dia pelo `PUT /day-logs/:date` quando a rede volta. O `PUT` é **idempotente por (usuário, dia)**, não por id: exceção ao "idempotente por id" do ADR 0004.
- **Vale o último que chegar.** Diferente do ADR 0013 (reenvio com corpo diferente não atualiza), aqui o reenvio com corpo diferente substitui `marked` e `steps`. Risco aceito: um envio atrasado de outro aparelho pode sobrescrever uma correção mais nova. Com passos vindos do celular o número só cresce no dia, então o próximo envio do aparelho certo corrige.
- **Meta guardada no dia** é a do perfil quando o **primeiro envio chega** à API, não a do momento do toque; depois não muda.
- **400 no reenvio é definitivo** e não deve ser repetido (ex.: o aparelho em outro fuso manda um dia que, no fuso do perfil, ainda é futuro). O que o app faz com esse dia fica para a tarefa 18.
- Passos no `POST /sync` ficam fora de escopo: o `PUT` basta para o reenvio.

## Alternativas descartadas
- **Id de registro gerado no aparelho (como ADR 0013):** o dia já é a chave natural; um id a mais permitiria duas linhas para o mesmo dia.
- **Versão ou carimbo de hora para resolver conflito:** complexidade sem necessidade enquanto o número só cresce e há um aparelho principal.
- **Meta do momento do toque enviada pelo aparelho:** deixaria o cliente definir um dado guardado; a API usa a meta do perfil.

## Consequências
- **Positivas:** reenvio simples e seguro; sem duplicar linha mesmo com envios simultâneos.
- **Negativas / custos:** envio atrasado pode sobrescrever correção mais nova; a meta do dia pode diferir da que o usuário via no aparelho se a mudou offline.
- **O que passa a ser obrigatório:** a gravação do `PUT` é atômica e nunca altera `steps_goal` no conflito; o app não repete um 400 do `PUT`.
