# Sonora · Guia visual

| Função | Valor |
| --- | --- |
| Página, superfície, linha | Marfim #F7F6F2, branco #FFFFFF, cinza #DDDDD8 |
| Texto, apoio | Grafite #171819, cinza #60616A |
| Voice | Azul #2547F5 |
| Scribe | Coral #E94732 para ilustrações, #BD321D para ações |
| Títulos, texto, índices | Space Grotesk, Manrope, JetBrains Mono |
| Ritmo | Base de 4 px, margens fluidas, raio principal de 24 px |

Os papéis de cor são variáveis em CSS e utilitários Tailwind. O monograma K1 acompanha o nome no cabeçalho. A abertura usa a geometria gerada por `node scripts/sculpture.mjs` em WebP. Ao reduzir movimento, a imagem permanece estática.

Voice reúne roteiro e vozes lado a lado a partir de 901 px. Scribe indica estado por arquivo. As duas áreas mantêm os dados ao alternar pela navegação. Use textos de estado além da cor, foco visível e controles de 44 px. O coral de ilustração não serve como fundo de texto branco.

## Verificação de interface

Com o servidor local na porta 3148, use `node scripts/check-studios.cjs` em um ambiente com Playwright, Chromium e axe-core. Para manter as dependências opcionais separadas, instale Playwright e axe-core em uma pasta temporária, instale o Chromium pelo Playwright e copie o script para essa pasta antes de executá-lo. O teste usa dados simulados e aceita a variável SONORA_TEST_URL para apontar para outro servidor de teste.
