import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { evaluate } from "mathjs";

const server = new Server(
  {
    name: "mcp-tools-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "echo",
        description: "Returns the input string unchanged.",
        inputSchema: {
          type: "object",
          properties: {
            message: {
              type: "string",
              description: "The message to echo back.",
            },
          },
          required: ["message"],
        },
      },
      {
        name: "calculate",
        description: "Evaluates a mathematical expression and returns the result.",
        inputSchema: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "A math expression to evaluate (e.g. '2 + 2', 'sqrt(16)').",
            },
          },
          required: ["expression"],
        },
      },
      {
        name: "current_time",
        description: "Returns the current UTC time in ISO 8601 format.",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      },
      {
        name: "generate_uuid",
        description: "Generates and returns a UUID v4.",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "echo": {
      const { message } = args as { message: string };
      return {
        content: [{ type: "text", text: message }],
      };
    }

    case "calculate": {
      const { expression } = args as { expression: string };
      try {
        const result: unknown = evaluate(expression);
        return {
          content: [{ type: "text", text: String(result) }],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          content: [{ type: "text", text: `Error: ${message}` }],
          isError: true,
        };
      }
    }

    case "current_time": {
      return {
        content: [{ type: "text", text: new Date().toISOString() }],
      };
    }

    case "generate_uuid": {
      return {
        content: [{ type: "text", text: crypto.randomUUID() }],
      };
    }

    default:
      return {
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
        isError: true,
      };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
