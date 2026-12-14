# ADR 0001 — Armazenamento temporário e cotas distribuídas

- Status: proposto, sujeito à validação na Vercel
- Spec: `../specs/0001-sonora-producao/spec.md`

## Contexto

As funções da Vercel atendem requisições em instâncias independentes e limitam o tamanho do corpo. O produto precisa compartilhar cotas e aceitar áudios de até 25 MB.

## Decisão

Usar Redis por API REST para reservas atômicas de cotas e limitação de requisições. Para arquivos acima de 4 MB, usar upload direto ao Vercel Blob privado, referência de uso único e exclusão após leitura, complementada por limpeza agendada.

## Alternativas e consequências

Cotas em memória não compartilham estado entre instâncias. Um limite de 4 MB para todos os áudios reduziria a capacidade solicitada. Redis e Blob adicionam dependências operacionais e configuração de segredos. A cota é reservada antes da chamada ao provedor para evitar ultrapassagem concorrente.

## Verificação

O aceite depende de testes concorrentes no Redis e de upload, transcrição, exclusão e limpeza no ambiente Vercel configurado.
