# Crypto Tracker: MCP Server

A [Model Context Protocol](https://modelcontextprotocol.io) server that lets an LLM client (for example Claude Desktop or Claude Code) query the Crypto Tracker API. It runs locally over stdio and calls the backend over HTTP.

## Tools

All tools are read-only.

| Tool | Arguments | Backend endpoint |
|---|---|---|
| `get_top_cryptocurrencies` | `page?`, `limit?` (1–250), `currency?` | `GET /cryptocurrencies` |
| `get_cryptocurrency_details` | `id`, `currency?` | `GET /cryptocurrencies/:id` |
| `get_cryptocurrency_chart` | `id`, `days?` (1, 7, 14, 30, 90, 180, 365), `currency?` | `GET /cryptocurrencies/:id/chart` |
| `search_cryptocurrencies` | `query` (≥ 2 characters) | `GET /cryptocurrencies/search` |
| `get_trending_cryptocurrencies` | none | `GET /cryptocurrencies/trending` |

## Setup

```bash
npm ci
npm run build
cp .env.example .env   # set BACKEND_API_URL if the API is not on localhost:3000
```

| Variable | Default | Description |
|---|---|---|
| `BACKEND_API_URL` | `http://localhost:3000/api/v1` | Base URL of the backend API |
| `BACKEND_API_TIMEOUT` | `10000` | Request timeout in milliseconds |
| `MCP_SERVER_NAME` / `MCP_SERVER_VERSION` | `crypto-tracker-mcp` / `1.0.0` | Identity reported to the client |
| `MCP_SERVER_INSTRUCTIONS` | A short description of the tools | Instructions sent to the client when it connects |
| `LOG_LEVEL` | `info` | `error`, `warn`, `info`, or `debug`. Logs go to stderr; stdout carries the protocol. |

The configuration is validated at startup (`src/config/config.ts`): an invalid value stops the server with a list of every problem.

## Connecting a client

Add the server to the client's MCP configuration, for example in Claude Desktop's `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "crypto-tracker": {
      "command": "node",
      "args": ["/absolute/path/to/cryptocurrencies-tracker/mcp-server/dist/index.js"],
      "env": { "BACKEND_API_URL": "http://localhost:3000/api/v1" }
    }
  }
}
```

## Commands

| Task | Command |
|---|---|
| Run from source | `npm run dev` |
| Lint / type check / tests | `npm run lint` / `npm run typecheck` / `npm test` |
| Everything CI runs | `npm run check` |

## Layout

| Path | Responsibility |
|---|---|
| `src/index.ts` | Entry point: loads the config, connects the stdio transport, handles shutdown |
| `src/server.ts` | `createServer()`: builds the `McpServer` without a transport, so tests connect in memory |
| `src/tools.ts` | Tool registration: input schemas, read-only annotations, handlers |
| `src/services/` | Backend calls (`HttpClientService`, `CryptocurrencyService`) and error messages for the model |
| `src/types/` | Zod schemas for tool arguments and backend responses |
| `test/` | Vitest tests; `tools.test.ts` drives the server through a real MCP client |
