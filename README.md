# MCP Supergateway Playground

A self-contained project demonstrating the **Model Context Protocol (MCP)** with [supergateway](https://github.com/supercorp-ai/supergateway) acting as an SSE bridge. Three separate MCP servers — showcasing **tools**, **resources**, and **prompts** — each have their own dedicated supergateway instance, and a web client connects to all three independently.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (localhost:3000)                                        │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  Web App (Express + vanilla JS)                           │  │
│  │  - Tool invocation UI                                     │  │
│  │  - Resource browser                                       │  │
│  │  - Prompt template tester                                 │  │
│  └────────────┬──────────────┬──────────────┬────────────────┘  │
│               │ REST         │ REST         │ REST              │
│               ▼              ▼              ▼                   │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐    │
│  │ supergateway   │  │ supergateway   │  │ supergateway   │    │
│  │ Port 8811      │  │ Port 8812      │  │ Port 8813      │    │
│  │ (SSE ↔ stdio)  │  │ (SSE ↔ stdio)  │  │ (SSE ↔ stdio)  │    │
│  └───────┬────────┘  └───────┬────────┘  └───────┬────────┘    │
│          │                   │                   │             │
│          ▼                   ▼                   ▼             │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐       │
│  │ Tools Server  │  │ Resources     │  │ Prompts       │       │
│  │               │  │ Server        │  │ Server        │       │
│  │ - echo        │  │ - system-info │  │ - code-review │       │
│  │ - calculate   │  │ - config      │  │ - explain     │       │
│  │ - current_time│  │ - readme      │  │ - debug-error │       │
│  │ - generate_   │  │               │  │               │       │
│  │   uuid        │  │               │  │               │       │
│  └───────────────┘  └───────────────┘  └───────────────┘       │
└─────────────────────────────────────────────────────────────────┘
```

Each supergateway bridges one MCP server's stdio transport to an SSE endpoint, and the web client maintains three separate MCP client connections — one per server.

## Prerequisites

- [Node.js](https://nodejs.org/) >= 22 (supergateway is installed automatically by the start script)

## Quick Start

### Start the playground

```bash
./scripts/start.sh
```

This installs all dependencies, builds every package, launches three supergateway instances (one per MCP server), and starts the web client.

Then open [http://localhost:3000](http://localhost:3000) in your browser — or use the CLI below.

### Running on Claude Code Mobile / Cloud Sandbox

No Docker needed. Clone and run directly in the sandbox:

```bash
git clone https://github.com/BrendanJamesLynskey/MCP_Supergateway_Playground.git
cd MCP_Supergateway_Playground
./scripts/start.sh &
```

Wait for the `=== Ready ===` message, then control from the terminal:

```bash
# Full demo — calls every tool, resource, and prompt
./scripts/cli.sh demo

# Individual commands
./scripts/cli.sh health
./scripts/cli.sh tools
./scripts/cli.sh tool echo '{"message": "hello from mobile"}'
./scripts/cli.sh tool calculate '{"expression": "2 + 3 * 4"}'
./scripts/cli.sh tool current_time
./scripts/cli.sh tool generate_uuid
./scripts/cli.sh resources
./scripts/cli.sh resource playground://system-info
./scripts/cli.sh resource playground://config
./scripts/cli.sh resource playground://readme
./scripts/cli.sh prompts
./scripts/cli.sh prompt code-review '{"code": "const f = x => x*2", "language": "javascript"}'
./scripts/cli.sh prompt explain-concept '{"concept": "MCP", "audience": "beginner"}'
./scripts/cli.sh prompt debug-error '{"error_message": "TypeError", "context": "calling x()"}'
```

Stop with:
```bash
kill %1
```

## Project Structure

```
MCP_Supergateway_Playground/
├── README.md
├── servers/
│   ├── tools-server/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       └── index.ts          # Tools: echo, calculate, current_time, generate_uuid
│   ├── resources-server/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       └── index.ts          # Resources: system-info, config, readme
│   └── prompts-server/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── index.ts          # Prompts: code-review, explain-concept, debug-error
├── web-client/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts              # Express server + REST API
│       ├── mcp-client.ts         # Three MCP client instances (one per server)
│       └── public/
│           ├── index.html        # Single-page app
│           ├── styles.css        # Dark theme (GitHub dark palette)
│           └── app.js            # Frontend logic
└── scripts/
    ├── start.sh              # Install, build, and launch everything
    ├── cli.sh                # Terminal-based playground control
    └── test.sh               # Smoke tests
```

## What's Included

| Server | MCP Primitive | Port | Capabilities |
|--------|--------------|------|-------------|
| **Tools Server** | Tools | 8811 | `echo`, `calculate`, `current_time`, `generate_uuid` |
| **Resources Server** | Resources | 8812 | `playground://system-info`, `playground://config`, `playground://readme` |
| **Prompts Server** | Prompts | 8813 | `code-review`, `explain-concept`, `debug-error` |

## How It Works

Each MCP server uses stdio transport. Supergateway wraps each server individually and exposes it as an SSE endpoint:

```
supergateway --stdio "node servers/tools-server/dist/index.js"     --port 8811
supergateway --stdio "node servers/resources-server/dist/index.js" --port 8812
supergateway --stdio "node servers/prompts-server/dist/index.js"   --port 8813
```

The **web client** (`McpClients`) creates three separate `@modelcontextprotocol/sdk` Client instances, each connecting to a different supergateway SSE endpoint. This demonstrates the multi-server connection pattern without an aggregating gateway.

The Express server exposes a REST API that the browser calls:

1. Browser makes REST call → Express server
2. Express server delegates to the appropriate MCP client → Supergateway (SSE)
3. Supergateway forwards to the MCP server (stdio)
4. Response flows back through the chain

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Connection status for all three servers |
| `GET` | `/api/tools` | List all available tools |
| `POST` | `/api/tools/:name` | Call a tool (body: args JSON) |
| `GET` | `/api/resources` | List all available resources |
| `GET` | `/api/resources/:uri` | Read a resource (URI is base64-encoded) |
| `GET` | `/api/prompts` | List all available prompts |
| `POST` | `/api/prompts/:name` | Get a prompt with arguments (body: args JSON) |

## Environment Variables

The web client reads these environment variables (with defaults):

| Variable | Default | Description |
|----------|---------|-------------|
| `TOOLS_GATEWAY_URL` | `http://localhost:8811` | Supergateway for the tools server |
| `RESOURCES_GATEWAY_URL` | `http://localhost:8812` | Supergateway for the resources server |
| `PROMPTS_GATEWAY_URL` | `http://localhost:8813` | Supergateway for the prompts server |

## Links

- [MCP Specification](https://spec.modelcontextprotocol.io/)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Supergateway](https://github.com/supercorp-ai/supergateway)
