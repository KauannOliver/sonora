# Verificação 0003

| Requisito | Evidência |
| --- | --- |
| R1 | Revisão das capturas de desktop e celular. Arte WebP de 546 KB e K1 vetorial de 1,1 KB. Duas entradas visíveis no desktop e movimento reduzido verificado. |
| R2 | Playwright em 320, 375, 768, 1280 e 1920 px. Testes de teclado, rascunho, fila e modais. axe-core sem violações A/AA detectadas nas sete verificações. |
| R3 | Oito testes Node aprovados com Redis isolado. Áudio WAV sintético e respostas simuladas para seleção, reprodução, exportação, falha e nova tentativa no Scribe. |
| R4 | Validação de publicação pendente. |

Revisão de código e segurança feita sequencialmente pelo implementador. Não houve alteração nas rotas, nos cabeçalhos de autorização, nas credenciais ou na política de cotas. Testes de interface sem chamadas pagas. Corrigidos o acesso por teclado ao registro do lote, o diálogo em tela estreita e a mensagem de sucesso em caso de falha. A auditoria automática não cobre todos os critérios de acessibilidade.
