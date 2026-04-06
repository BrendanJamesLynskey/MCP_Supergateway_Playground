#!/bin/bash

# ── MCP Supergateway Playground — CLI Control ────────────────────────────────
# Interact with the playground from the terminal. Designed for use in
# Claude Code mobile / cloud sandboxes where there is no browser.
# ─────────────────────────────────────────────────────────────────────────────

BASE_URL="${MCP_PLAYGROUND_URL:-http://localhost:3000}"

BOLD='\033[1m'
DIM='\033[2m'
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
RESET='\033[0m'

json_pretty() {
  if command -v python3 &>/dev/null; then
    python3 -m json.tool 2>/dev/null || cat
  elif command -v jq &>/dev/null; then
    jq . 2>/dev/null || cat
  else
    cat
  fi
}

api_get() {
  curl -sf "$BASE_URL$1" | json_pretty
}

api_post() {
  curl -sf -X POST "$BASE_URL$1" \
    -H "Content-Type: application/json" \
    -d "$2" | json_pretty
}

cmd_health() {
  echo -e "${BOLD}Health Check${RESET}"
  api_get "/api/health"
}

cmd_list_tools() {
  echo -e "${BOLD}Available Tools${RESET}"
  echo ""
  api_get "/api/tools"
}

cmd_call_tool() {
  local name="$1"; shift; local body="$1"
  if [ -z "$name" ]; then
    echo -e "${YELLOW}Usage: $0 tool <name> [json-args]${RESET}"
    echo ""
    echo "Examples:"
    echo "  $0 tool echo '{\"message\": \"hello\"}'"
    echo "  $0 tool calculate '{\"expression\": \"2 + 3 * 4\"}'"
    echo "  $0 tool current_time"
    echo "  $0 tool generate_uuid"
    return 1
  fi
  echo -e "${BOLD}Calling tool: ${CYAN}$name${RESET}"
  echo ""
  api_post "/api/tools/$name" "${body:-{}}"
}

cmd_list_resources() {
  echo -e "${BOLD}Available Resources${RESET}"
  echo ""
  api_get "/api/resources"
}

cmd_read_resource() {
  local uri="$1"
  if [ -z "$uri" ]; then
    echo -e "${YELLOW}Usage: $0 resource <uri>${RESET}"
    echo ""
    echo "Examples:"
    echo "  $0 resource playground://system-info"
    echo "  $0 resource playground://config"
    echo "  $0 resource playground://readme"
    return 1
  fi
  local encoded
  encoded=$(echo -n "$uri" | base64 -w 0 2>/dev/null || echo -n "$uri" | base64 2>/dev/null)
  echo -e "${BOLD}Reading resource: ${CYAN}$uri${RESET}"
  echo ""
  api_get "/api/resources/$encoded"
}

cmd_list_prompts() {
  echo -e "${BOLD}Available Prompts${RESET}"
  echo ""
  api_get "/api/prompts"
}

cmd_get_prompt() {
  local name="$1"; shift; local body="$1"
  if [ -z "$name" ]; then
    echo -e "${YELLOW}Usage: $0 prompt <name> [json-args]${RESET}"
    echo ""
    echo "Examples:"
    echo "  $0 prompt code-review '{\"code\": \"const add = (a,b) => a+b\", \"language\": \"js\"}'"
    echo "  $0 prompt explain-concept '{\"concept\": \"recursion\", \"audience\": \"beginner\"}'"
    echo "  $0 prompt debug-error '{\"error_message\": \"TypeError\", \"context\": \"calling x()\"}'"
    return 1
  fi
  echo -e "${BOLD}Getting prompt: ${CYAN}$name${RESET}"
  echo ""
  api_post "/api/prompts/$name" "${body:-{}}"
}

cmd_demo() {
  echo -e "${BOLD}=== MCP Supergateway Playground Demo ===${RESET}"
  echo ""

  echo -e "${CYAN}1. Health check${RESET}"
  api_get "/api/health"
  echo ""

  echo -e "${CYAN}2. Echo tool${RESET}"
  api_post "/api/tools/echo" '{"message": "Hello from Supergateway Playground!"}'
  echo ""

  echo -e "${CYAN}3. Calculate tool${RESET}"
  api_post "/api/tools/calculate" '{"expression": "sqrt(144) + 2^3"}'
  echo ""

  echo -e "${CYAN}4. Current time${RESET}"
  api_post "/api/tools/current_time" '{}'
  echo ""

  echo -e "${CYAN}5. Generate UUID${RESET}"
  api_post "/api/tools/generate_uuid" '{}'
  echo ""

  echo -e "${CYAN}6. System info resource${RESET}"
  local uri_b64
  uri_b64=$(echo -n "playground://system-info" | base64 -w 0 2>/dev/null || echo -n "playground://system-info" | base64 2>/dev/null)
  api_get "/api/resources/$uri_b64"
  echo ""

  echo -e "${CYAN}7. Config resource${RESET}"
  uri_b64=$(echo -n "playground://config" | base64 -w 0 2>/dev/null || echo -n "playground://config" | base64 2>/dev/null)
  api_get "/api/resources/$uri_b64"
  echo ""

  echo -e "${CYAN}8. Code review prompt${RESET}"
  api_post "/api/prompts/code-review" '{"code": "const add = (a, b) => a + b;", "language": "javascript"}'
  echo ""

  echo -e "${GREEN}${BOLD}=== Demo complete ===${RESET}"
}

cmd_help() {
  echo -e "${BOLD}MCP Supergateway Playground — CLI${RESET}"
  echo ""
  echo -e "${DIM}Control the playground from the terminal — no browser needed.${RESET}"
  echo ""
  echo -e "${BOLD}Usage:${RESET}  $0 <command> [args]"
  echo ""
  echo -e "${BOLD}Commands:${RESET}"
  echo "  health                          Check server connections"
  echo "  tools                           List available tools"
  echo "  tool <name> [json-args]         Call a tool"
  echo "  resources                       List available resources"
  echo "  resource <uri>                  Read a resource"
  echo "  prompts                         List available prompts"
  echo "  prompt <name> [json-args]       Get a prompt"
  echo "  demo                            Run a full demo of all features"
  echo "  help                            Show this help"
}

case "${1:-help}" in
  health)    cmd_health ;;
  tools)     cmd_list_tools ;;
  tool)      cmd_call_tool "$2" "$3" ;;
  resources) cmd_list_resources ;;
  resource)  cmd_read_resource "$2" ;;
  prompts)   cmd_list_prompts ;;
  prompt)    cmd_get_prompt "$2" "$3" ;;
  demo)      cmd_demo ;;
  help|*)    cmd_help ;;
esac
