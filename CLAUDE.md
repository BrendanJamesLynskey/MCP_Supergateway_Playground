# CLAUDE.md — MCP Supergateway Playground

## File Style
- TypeScript for all server and client code
- 2-space indentation
- ES modules (type: "module" in package.json)
- Strict TypeScript with no `any` types
- Use @modelcontextprotocol/sdk for all MCP protocol handling

## Conventions
- Each MCP server is a self-contained service with its own package.json
- All servers use stdio transport internally
- supergateway wraps each server with SSE transport on its own port
- The web client connects to three separate SSE endpoints
- No Docker required — runs directly with Node.js

## When Updating
- Update README.md if adding new servers, tools, resources, or prompts
- Add a new supergateway instance in scripts/start.sh for new servers
- Wire up the new SSE endpoint in web-client/src/mcp-client.ts
- Run scripts/test.sh after changes

## Subagent Configuration
- Content generation: model: sonnet
- Code review: model: sonnet
- Scaffolding/boilerplate: model: sonnet
- Architecture/debugging: inherit (uses Opus from main session)
