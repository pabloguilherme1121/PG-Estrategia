# PG Estratégia

Site independente para **150 missões em seis sistemas de regras**, além de 27 jogos originais independentes. Extraído de `public/estrategia` do [PG Arcade](https://github.com/pabloguilherme1121/PG-Arcade) com migração conservadora dos arquivos.

## Estrutura

- `catalog.mjs`: 150 missões distribuídas em 6 sistemas.
- `app.js`, `core.mjs`, `index.html`: campanha principal.
- `independentes/`: 27 jogos com motores e arquivos locais.
- `strategy-hub.mjs`: atalhos para os jogos clássicos do Arcade, que **continuam executados no Arcade** para preservar IDs, recordes e compatibilidade.
- `pg-bot-help.mjs`, `pg-bot.css`: ajuda no contexto da missão.
- `brand/pg-bot/mascot.webp`: mascote local sem dependência de outra pasta.
- `scripts/prepare-standalone.mjs`: normaliza caminhos e links após uma atualização a partir do Arcade.
- `tests/site.test.mjs`: cobertura de 150 missões, 27 jogos, navegação e arquivos locais.
- `docs/pages-workflow.example.yml`: modelo de CI e deploy a ativar com permissão GitHub `workflow`. Até lá, publicação via branch principal com testes locais.

## Comandos

`npm ci`, `npm test`, `npm run check`, `npm run build`, `npm run test:e2e`, `npm run serve`.

## Limites

As **150 missões não equivalem a 150 motores distintos**. Os jogos clássicos incorporados continuam usando o PG Arcade. Os recordes são locais ao navegador e não sincronizam automaticamente. Os service workers do novo site têm cache isolado do site antigo para reduzir conflitos de atualização. Links profundos do endereço antigo continuam no Arcade até uma migração controlada.

## Produtos

[PG Bot](https://github.com/pabloguilherme1121/PG-Bot) · [PG Arcade](https://github.com/pabloguilherme1121/PG-Arcade) · [PG Portfólio](https://github.com/pabloguilherme1121/PG-portfolio)
