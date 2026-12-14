# Verificação 0001 — Sonora em produção

Status: em andamento.

- R1: a interface local foi aberta nos estúdios Voice e Scribe. A troca preservou um rascunho. Foram conferidas larguras de 320, 768 e 1280 pixels sem transbordamento horizontal, além do fechamento do diálogo com Escape.
- R2 / AB-01: testes de reservas concorrentes com Redis real passaram para limite de visitante e limite global.
- R3 / AB-02 / AB-03: testes automatizados rejeitaram referência alheia, reutilizada e externa, além de arquivo acima do limite. Um WAV sintético de 4,21 MB foi enviado ao Blob privado e processado pela Groq. Após a resposta, a listagem do prefixo temporário estava vazia.
- R4 / AB-04: teste confirmou que a reserva falha sem configuração do Redis. Chaves individuais são encaminhadas somente ao provedor selecionado.
- R5: build, lint, tipos, oito testes e auditoria de produção foram executados localmente. A auditoria não apontou vulnerabilidades. No candidato Vercel, a ElevenLabs gerou um MP3 que a Groq transcreveu com sucesso. O Redis refletiu o consumo das duas operações.
- Pendências de verificação: chaves pessoais, cancelamento e repetição de lote em produção, teste de arquivo próximo ao limite de 25 MB e revisão completa de segurança.
- A configuração de lint desativa `react-hooks/set-state-in-effect` para manter os efeitos existentes que hidratam dados locais após a renderização inicial.
