import express, { Request, Response, NextFunction, RequestHandler } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { McpClients } from "./mcp-client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const app  = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const mcpClients = new McpClients();

// Connect on startup (non-blocking so the HTTP server still starts)
mcpClients.connect().catch((err) => {
  console.error("MCP clients failed to connect on startup:", err);
});

// ── Health ─────────────────────────────────────────────────────────────────

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", connections: mcpClients.isConnected() });
});

// ── Tools ──────────────────────────────────────────────────────────────────

app.get("/api/tools", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const tools = await mcpClients.listTools();
    res.json(tools);
  } catch (err) {
    next(err);
  }
});

app.post(
  "/api/tools/:name",
  (async (req: Request<{ name: string }>, res: Response, next: NextFunction) => {
    try {
      const result = await mcpClients.callTool(
        req.params.name,
        (req.body as Record<string, unknown>) ?? {}
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }) as RequestHandler
);

// ── Resources ──────────────────────────────────────────────────────────────

app.get("/api/resources", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const resources = await mcpClients.listResources();
    res.json(resources);
  } catch (err) {
    next(err);
  }
});

app.get(
  "/api/resources/:uri",
  (async (req: Request<{ uri: string }>, res: Response, next: NextFunction) => {
    try {
      const uri    = Buffer.from(req.params.uri, "base64").toString("utf8");
      const result = await mcpClients.readResource(uri);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }) as RequestHandler
);

// ── Prompts ────────────────────────────────────────────────────────────────

app.get("/api/prompts", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const prompts = await mcpClients.listPrompts();
    res.json(prompts);
  } catch (err) {
    next(err);
  }
});

app.post(
  "/api/prompts/:name",
  (async (req: Request<{ name: string }>, res: Response, next: NextFunction) => {
    try {
      const result = await mcpClients.getPrompt(
        req.params.name,
        (req.body as Record<string, string>) ?? {}
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }) as RequestHandler
);

// ── JSON error handler ─────────────────────────────────────────────────────

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Request error:", message);
  res.status(500).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`Web client listening on http://0.0.0.0:${PORT}`);
});
