import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import os from "os";

const SERVER_NAME = "mcp-resources-server";
const SERVER_VERSION = "1.0.0";

const server = new Server(
  { name: SERVER_NAME, version: SERVER_VERSION },
  { capabilities: { resources: {} } }
);

// Resource definitions
const RESOURCES = [
  {
    name: "System Info",
    uri: "playground://system-info",
    description: "Live system information: hostname, platform, uptime, Node.js version, and memory usage",
    mimeType: "application/json",
  },
  {
    name: "Server Config",
    uri: "playground://config",
    description: "Server configuration and environment: NODE_ENV, server name, version, and transport type",
    mimeType: "application/json",
  },
  {
    name: "Readme",
    uri: "playground://readme",
    description: "A short Markdown readme describing the MCP Supergateway Playground",
    mimeType: "text/markdown",
  },
];

// List resources handler
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return { resources: RESOURCES };
});

// Read resource handler
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  switch (uri) {
    case "playground://system-info": {
      const memTotal = os.totalmem();
      const memFree = os.freemem();
      const systemInfo = {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        uptimeSeconds: os.uptime(),
        nodeVersion: process.version,
        memory: {
          totalBytes: memTotal,
          freeBytes: memFree,
          usedBytes: memTotal - memFree,
          usedPercent: Number((((memTotal - memFree) / memTotal) * 100).toFixed(2)),
        },
      };
      return {
        contents: [
          {
            uri,
            mimeType: "application/json",
            text: JSON.stringify(systemInfo, null, 2),
          },
        ],
      };
    }

    case "playground://config": {
      const config = {
        serverName: SERVER_NAME,
        serverVersion: SERVER_VERSION,
        transport: "stdio",
        nodeEnv: process.env["NODE_ENV"] ?? "production",
        pid: process.pid,
        cwd: process.cwd(),
      };
      return {
        contents: [
          {
            uri,
            mimeType: "application/json",
            text: JSON.stringify(config, null, 2),
          },
        ],
      };
    }

    case "playground://readme": {
      const readme = `# MCP Supergateway Playground

A demonstration project showing how multiple MCP (Model Context Protocol) servers
can be composed behind a single supergateway.

## Servers

- **tools-server** — Exposes callable tools (e.g. maths operations, utilities)
- **resources-server** — Exposes readable resources (system info, config, this readme)
- **prompts-server** — Exposes prompt templates for common tasks

## Resources (this server)

| URI | Description |
|-----|-------------|
| \`playground://system-info\` | Live hostname, platform, uptime, Node version, memory |
| \`playground://config\` | Server name, version, transport, NODE_ENV |
| \`playground://readme\` | This document |

## Transport

All servers communicate over **stdio** and are proxied through the MCP Supergateway,
which clients connect to over HTTP/SSE or WebSocket.
`;
      return {
        contents: [
          {
            uri,
            mimeType: "text/markdown",
            text: readme,
          },
        ],
      };
    }

    default:
      throw new Error(`Unknown resource URI: ${uri}`);
  }
});

// Start the server
const transport = new StdioServerTransport();
await server.connect(transport);
