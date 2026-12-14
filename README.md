# Crypto Tracker

A cryptocurrency market tracker: a web app, and an MCP server that gives AI assistants such as Claude the same data.

**Status:** portfolio project, ready for its first deployment. It is non-commercial, and its API is not a public data service.

## Features

- Top cryptocurrencies by market cap, with sorting, filtering, and pagination.
- A page for each coin, with its price, market data, links, and a price chart from 1 day to 1 year.
- Search by name or symbol, and a list of trending coins.
- Prices in USD, EUR, GBP, JPY, CAD, AUD, BTC, or ETH.
- Hourly price snapshots of the top 100 coins, covering the last 24 hours (available through the API).
- Five read-only MCP tools: top coins, coin details, price chart, search, and trending coins.

Prices can be a few minutes old.

## Overview

| Part | What it does | Main technologies |
|---|---|---|
| Web app | Shows the market, coin pages, and charts | Angular, TypeScript, Chart.js |
| API | Validates requests and serves market data | Node.js, Express, TypeScript |
| MCP server | Lets an AI assistant query the same data | Model Context Protocol SDK, TypeScript |
| Database | Keeps the hourly snapshots | PostgreSQL |

The web app and the MCP server read everything from the API, which gets its data from CoinGecko. Every change goes through automated tests and checks.

## License

[MIT](LICENSE) for the code. The market data is not part of it: it is powered by [CoinGecko](https://www.coingecko.com) and subject to [CoinGecko's API terms](https://www.coingecko.com/en/api_terms).
