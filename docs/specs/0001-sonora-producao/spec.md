# Spec 0001 — Sonora em produção

- Status: aprovada
- Data: 2026-12-14
- Plano: `plan.md` · Verificação: `verification.md`

## Problema e objetivo

O Sonora precisa de uma experiência acessível, cotas confiáveis entre instâncias e suporte a arquivos de até 25 MB na Vercel. A entrega contempla Voice, Scribe, publicação e envio ao GitHub.

## Requisitos e aceite

| ID | Requisito | Evidência de aceite |
| --- | --- | --- |
| R1 | Renovar os dois estúdios preservando históricos locais | Verificação responsiva e de teclado |
| R2 | Aplicar cotas diárias de 1.000 caracteres e 10 áudios por visitante e 10.000 caracteres e 50 áudios no site | Testes de concorrência e limites |
| R3 | Aceitar áudios de até 25 MB por upload privado temporário | Testes de limites e exclusão |
| R4 | Aceitar chaves pessoais e proteger dados e credenciais | Testes de erros, revisão de segurança e logs |
| R5 | Atualizar dependências, testar e publicar em k1-sonora.vercel.app | Auditoria, build e teste em produção |

## Contrato e segurança

O envio multipart existente permanece disponível. Arquivos maiores usam referência temporária privada. A API de uso informa a disponibilidade da cota. Integrações externas, dados pessoais e custos estão envolvidos.

| Caso | Tentativa | Resultado esperado |
| --- | --- | --- |
| AB-01 | Exceder cotas simultaneamente | Reserva atômica rejeita excesso |
| AB-02 | Acessar ou reutilizar áudio de outro envio | Referência vinculada e de uso único é rejeitada |
| AB-03 | Enviar arquivo maior que 25 MB | Upload é recusado |
| AB-04 | Indisponibilidade do controle de cotas | Chaves do site não são usadas |

## Operação e riscos

Redis, Blob privado, chaves dos provedores e acesso à Vercel são necessários. Cotas reiniciam à meia-noite UTC. Logs não incluem áudio, texto ou chaves. A verificação mede os limites de upload e concorrência e registra testes externos pendentes.
