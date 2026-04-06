#!/bin/bash
set -e

echo "=== MCP Supergateway Playground Tests ==="

# Wait for services
echo "Waiting for services to start..."
sleep 5

# Health check
echo "1. Health check..."
curl -sf http://localhost:3000/api/health || { echo "FAIL: Health check"; exit 1; }
echo " OK"

# List tools
echo "2. List tools..."
TOOLS=$(curl -sf http://localhost:3000/api/tools)
echo "$TOOLS" | grep -q "echo" || { echo "FAIL: echo tool not found"; exit 1; }
echo "$TOOLS" | grep -q "calculate" || { echo "FAIL: calculate tool not found"; exit 1; }
echo " OK"

# Call echo tool
echo "3. Call echo tool..."
RESULT=$(curl -sf -X POST http://localhost:3000/api/tools/echo \
  -H "Content-Type: application/json" \
  -d '{"message": "hello playground"}')
echo "$RESULT" | grep -q "hello playground" || { echo "FAIL: echo result"; exit 1; }
echo " OK"

# Call calculate tool
echo "4. Call calculate tool..."
RESULT=$(curl -sf -X POST http://localhost:3000/api/tools/calculate \
  -H "Content-Type: application/json" \
  -d '{"expression": "2 + 3 * 4"}')
echo "$RESULT" | grep -q "14" || { echo "FAIL: calculate result"; exit 1; }
echo " OK"

# Call current_time tool
echo "5. Call current_time tool..."
RESULT=$(curl -sf -X POST http://localhost:3000/api/tools/current_time \
  -H "Content-Type: application/json" \
  -d '{}')
echo "$RESULT" | grep -qE "[0-9]{4}" || { echo "FAIL: time result"; exit 1; }
echo " OK"

# List resources
echo "6. List resources..."
RESOURCES=$(curl -sf http://localhost:3000/api/resources)
echo "$RESOURCES" | grep -q "system-info" || { echo "FAIL: system-info not found"; exit 1; }
echo " OK"

# Read a resource
echo "7. Read system-info resource..."
URI_B64=$(echo -n "playground://system-info" | base64 -w 0)
RESULT=$(curl -sf "http://localhost:3000/api/resources/$URI_B64")
echo "$RESULT" | grep -q "hostname" || { echo "FAIL: system-info content"; exit 1; }
echo " OK"

# List prompts
echo "8. List prompts..."
PROMPTS=$(curl -sf http://localhost:3000/api/prompts)
echo "$PROMPTS" | grep -q "code-review" || { echo "FAIL: code-review not found"; exit 1; }
echo " OK"

# Get a prompt
echo "9. Get code-review prompt..."
RESULT=$(curl -sf -X POST http://localhost:3000/api/prompts/code-review \
  -H "Content-Type: application/json" \
  -d '{"code": "function add(a, b) { return a + b; }", "language": "javascript"}')
echo "$RESULT" | grep -q "messages" || { echo "FAIL: prompt messages"; exit 1; }
echo " OK"

# Web UI loads
echo "10. Web UI loads..."
curl -sf http://localhost:3000/ | grep -q "MCP Supergateway Playground" || { echo "FAIL: UI"; exit 1; }
echo " OK"

echo ""
echo "=== All tests passed ==="
