import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

function gatewayUrl(envVar: string, defaultPort: number): string {
  const base = process.env[envVar] ?? `http://localhost:${defaultPort}`;
  return base.replace(/\/+$/, "") + "/sse";
}

async function connectWithRetry(client: Client, url: string, label: string): Promise<boolean> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const transport = new SSEClientTransport(new URL(url));
      await client.connect(transport);
      console.log(`Connected to ${label} at ${url}`);
      return true;
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        console.error(`Failed to connect to ${label} after ${MAX_RETRIES + 1} attempts:`, err);
        return false;
      }
      const delay = BASE_DELAY_MS * Math.pow(2, attempt);
      console.warn(
        `[${label}] Connection attempt ${attempt + 1} failed, retrying in ${delay}ms...`,
        err
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return false;
}

export class McpClients {
  private toolsClient: Client;
  private resourcesClient: Client;
  private promptsClient: Client;

  private toolsConnected = false;
  private resourcesConnected = false;
  private promptsConnected = false;

  constructor() {
    this.toolsClient = new Client(
      { name: "mcp-supergateway-web-client-tools", version: "1.0.0" },
      { capabilities: {} }
    );
    this.resourcesClient = new Client(
      { name: "mcp-supergateway-web-client-resources", version: "1.0.0" },
      { capabilities: {} }
    );
    this.promptsClient = new Client(
      { name: "mcp-supergateway-web-client-prompts", version: "1.0.0" },
      { capabilities: {} }
    );
  }

  async connect(): Promise<void> {
    const toolsUrl     = gatewayUrl("TOOLS_GATEWAY_URL", 8811);
    const resourcesUrl = gatewayUrl("RESOURCES_GATEWAY_URL", 8812);
    const promptsUrl   = gatewayUrl("PROMPTS_GATEWAY_URL", 8813);

    const [toolsOk, resourcesOk, promptsOk] = await Promise.all([
      connectWithRetry(this.toolsClient,     toolsUrl,     "tools-gateway"),
      connectWithRetry(this.resourcesClient, resourcesUrl, "resources-gateway"),
      connectWithRetry(this.promptsClient,   promptsUrl,   "prompts-gateway"),
    ]);

    this.toolsConnected     = toolsOk;
    this.resourcesConnected = resourcesOk;
    this.promptsConnected   = promptsOk;
  }

  isConnected(): { tools: boolean; resources: boolean; prompts: boolean } {
    return {
      tools:     this.toolsConnected,
      resources: this.resourcesConnected,
      prompts:   this.promptsConnected,
    };
  }

  status(): { tools: boolean; resources: boolean; prompts: boolean } {
    return this.isConnected();
  }

  // ── Tools ──────────────────────────────────────────────────────────────────

  async listTools(): Promise<unknown> {
    const result = await this.toolsClient.listTools();
    return result.tools;
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    return this.toolsClient.callTool({ name, arguments: args });
  }

  // ── Resources ──────────────────────────────────────────────────────────────

  async listResources(): Promise<unknown> {
    const result = await this.resourcesClient.listResources();
    return result.resources;
  }

  async readResource(uri: string): Promise<unknown> {
    return this.resourcesClient.readResource({ uri });
  }

  // ── Prompts ────────────────────────────────────────────────────────────────

  async listPrompts(): Promise<unknown> {
    const result = await this.promptsClient.listPrompts();
    return result.prompts;
  }

  async getPrompt(name: string, args: Record<string, string>): Promise<unknown> {
    return this.promptsClient.getPrompt({ name, arguments: args });
  }
}
