# Verificação 0001 — Sonora em produção

Status: em andamento.

- R1: a interface local foi aberta nos estúdios Voice e Scribe. A troca preservou um rascunho. Foram conferidas larguras de 320, 768 e 1280 pixels sem transbordamento horizontal, além do fechamento do diálogo com Escape.
- R2 / AB-01: testes de reservas concorrentes com Redis real passaram para limite de visitante e limite global.
- R3 / AB-02: testes automatizados rejeitaram referência alheia, reutilizada e externa. Upload e exclusão reais no Blob estão pendentes de credenciais.
- R4 / AB-04: teste confirmou que a reserva falha sem configuração do Redis. Chaves individuais são encaminhadas somente ao provedor selecionado.
- R5: build, lint, tipos, testes e auditoria de produção foram executados localmente. A auditoria não apontou vulnerabilidades. O projeto Vercel foi criado com Blob privado e Redis gratuito, usando a CLI autenticada. Os fluxos reais com os provedores e o Blob e a publicação estão pendentes.
- A configuração de lint desativa `react-hooks/set-state-in-effect` para manter os efeitos existentes que hidratam dados locais após a renderização inicial.
