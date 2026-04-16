# santzss.github.io

    SOBRE O PROJETO:
SantzssTrader é uma dashboard de mercado cripto, com foco em leitura rápida, visual mais refinado e narrativa mais próxima de um produto real. A interface mostra os ativos com melhor desempenho, os ativos em correção e um painel principal com dados de preço, variação, market cap, volume e distância da máxima histórica. O projeto apresenta uma página de login, com opção de compras de criptomoedas simuladas, integradas diretamente na dashboard.

    O que o sistema entrega:
- Dashboard com textos mais semi-profissionais e leitura mais organizada.
- Destaque para altas e baixas em 30 minutos, 1 hora, 24 horas e 7 dias.
- Alternância entre USD e BRL.
- Login local para liberar a experiência de conta.
- Página de compra simulada, com estimativa de quantidade, taxa ilustrativa e histórico local de ordens.

    COMO O PROJETO FUNCIONA:
O painel principal consome a API pública da CoinPaprika e aplica um filtro para destacar ativos mais relevantes dentro do mercado:
- ranking até a posição 250;
- market cap acima de USD 50 milhões;
- volume de 24 horas acima de USD 5 milhões.
Esse recorte ajuda a reduzir ruído visual e evita que ativos com pouca liquidez dominem a interface.
O sistema de login funciona de forma local, usando armazenamento no navegador. Ele não autentica em servidor e não existe base de usuários remota. A ideia aqui é demonstrar fluxo, estado de sessão e experiência de produto. A página de compra também funciona em modo demonstrativo. Ela usa a cotação atual para montar uma ordem simulada, calcula quantidade estimada e registra a operação localmente. Nenhuma compra real é enviada ao mercado.

    Estrutura do projeto:
- index.html: página principal da dashboard.
- dashboard.js: lógica do painel, consumo da API e renderização dos cards e tabela.
- login.html: página de entrada da conta local.
- login.js: validação e criação da sessão local.
- buy.html: página de compra simulada.
- buy.js: cotação, montagem da ordem e histórico local.
- auth.js: utilitários de sessão e ordens locais.
- styles.css: identidade visual compartilhada entre as páginas.

    Tecnologias usadas:
- HTML
- CSS
- JavaScript puro
- CoinPaprika API

    COMO RODAR O PROJETO:
O projeto continua estático e não precisa de build. Basta iniciar um servidor local dentro da pasta:

```bash
python -m http.server 4173
```
Depois, abra (http://localhost:4173
) no navegador.

Se preferir, também funciona com Live Server ou qualquer outro servidor de arquivos estáticos.

Fluxo sugerido de uso:
Abra a dashboard principal para acompanhar o mercado.
Clique em Entrar para iniciar uma sessão local.
Acesse Comprar para selecionar um ativo e registrar uma compra simulada.
Consulte o histórico local para revisar as ordens criadas na conta atual.

OBS: SÃO APENAS DEMONSTRAÇÕES, NÃO ENVOLVEM UMA TRANSAÇÃO REAL.

API utilizada:
Endpoint principal: https://api.coinpaprika.com/v1/tickers?quotes=USD,BRL
Documentação oficial: https://docs.coinpaprika.com/api-reference/tickers/get-tickers-for-all-active-coins