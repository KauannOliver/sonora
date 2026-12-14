# Plano 0001 — Sonora em produção

Spec aprovada em `spec.md`.

## Modelo de ameaças

ASVS L2. Ativos são credenciais, cotas, áudio e transcrições. As fronteiras são navegador, funções, armazenamento e provedores externos.

| Ameaça | Caso | Controle |
| --- | --- | --- |
| Consumo indevido | AB-01 | Reservas atômicas no Redis e limite de requisições |
| Divulgação de áudio | AB-02 | Blob privado, referência vinculada e limpeza |
| Esgotamento de recursos | AB-03 | Limites no token de upload e validação no servidor |
| Falha do controle | AB-04 | Bloqueio das chaves do site |

## Passos

- [x] **P1 — Dependências e base** · cobre R5 · tamanho: médio · frontend: não
- [ ] **P2 — Cotas distribuídas e segurança** · cobre R2, R4 · tamanho: grande · frontend: sim
- [ ] **P3 — Upload privado** · cobre R3, R4 · tamanho: grande · frontend: sim
- [ ] **P4 — Experiência dos estúdios** · cobre R1, R4 · tamanho: grande · frontend: sim
- [ ] **P5 — Verificação, commit e publicação** · cobre R1–R5 · tamanho: grande · frontend: sim

Executar na ordem indicada e registrar evidências em `verification.md`.
