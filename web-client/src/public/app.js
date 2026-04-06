// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Simple JSON syntax highlighter.
 * Returns an HTML string with <span> classes for keys, strings, numbers,
 * booleans, and null values.
 */
function highlightJson(value) {
  const json = JSON.stringify(value, null, 2);
  return json.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(\.\d+)?([eE][+-]?\d+)?)/g,
    (match) => {
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          return `<span class="json-key">${match}</span>`;
        }
        return `<span class="json-string">${match}</span>`;
      }
      if (/true|false/.test(match)) {
        return `<span class="json-boolean">${match}</span>`;
      }
      if (/null/.test(match)) {
        return `<span class="json-null">${match}</span>`;
      }
      return `<span class="json-number">${match}</span>`;
    }
  );
}

function showResult(codeEl, resultEl, data) {
  codeEl.innerHTML = highlightJson(data);
  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showError(codeEl, resultEl, message) {
  codeEl.innerHTML = `<span class="json-string">"${escapeHtml(message)}"</span>`;
  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function apiFetch(url, options = {}) {
  const res  = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? `HTTP ${res.status}`);
  }
  return data;
}

// ── Health / Status ──────────────────────────────────────────────────────────

function setDot(id, connected) {
  const dot = document.getElementById(id);
  if (!dot) return;
  dot.className = "status-dot " + (connected ? "connected" : "disconnected");
}

async function updateHealth() {
  try {
    const { connections } = await apiFetch("/api/health");
    setDot("status-dot-tools",     connections.tools);
    setDot("status-dot-resources", connections.resources);
    setDot("status-dot-prompts",   connections.prompts);
  } catch {
    setDot("status-dot-tools",     false);
    setDot("status-dot-resources", false);
    setDot("status-dot-prompts",   false);
  }
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

function initTabs() {
  const buttons = document.querySelectorAll(".tab-btn");
  const panels  = document.querySelectorAll(".tab-panel");

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      panels.forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");

      const target = document.getElementById("tab-" + btn.dataset.tab);
      if (target) target.classList.add("active");
    });
  });
}

// ── Tools ────────────────────────────────────────────────────────────────────

async function loadTools() {
  const listEl   = document.getElementById("tools-list");
  const resultEl = document.getElementById("tools-result");
  const codeEl   = document.getElementById("tools-result-code");

  try {
    const tools = await apiFetch("/api/tools");

    if (!tools || tools.length === 0) {
      listEl.innerHTML = '<p class="placeholder">No tools available.</p>';
      return;
    }

    listEl.innerHTML = "";

    tools.forEach((tool) => {
      const card = document.createElement("div");
      card.className = "card";

      const props    = tool.inputSchema?.properties ?? {};
      const required = tool.inputSchema?.required ?? [];

      let fieldsHtml = "";
      Object.entries(props).forEach(([key, schema]) => {
        const isRequired = required.includes(key);
        const hint       = schema.description ? ` — ${escapeHtml(schema.description)}` : "";
        fieldsHtml += `
          <div class="field-group">
            <label for="tool-${escapeHtml(tool.name)}-${escapeHtml(key)}">
              ${escapeHtml(key)}${isRequired ? " *" : ""}${hint}
            </label>
            <input
              type="text"
              id="tool-${escapeHtml(tool.name)}-${escapeHtml(key)}"
              name="${escapeHtml(key)}"
              placeholder="${escapeHtml(schema.type ?? "string")}"
              ${isRequired ? "required" : ""}
            />
          </div>`;
      });

      const hasFields = Object.keys(props).length > 0;

      card.innerHTML = `
        <div class="card-title">${escapeHtml(tool.name)}</div>
        <div class="card-description">${escapeHtml(tool.description ?? "")}</div>
        <form class="arg-form" data-tool="${escapeHtml(tool.name)}">
          ${fieldsHtml}
          <button type="submit" class="btn">${hasFields ? "Call Tool" : "Call Tool (no args)"}</button>
        </form>`;

      card.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const args = {};
        new FormData(form).forEach((val, key) => {
          if (val !== "") args[key] = val;
        });
        try {
          const result = await apiFetch(`/api/tools/${encodeURIComponent(tool.name)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(args),
          });
          showResult(codeEl, resultEl, result);
        } catch (err) {
          showError(codeEl, resultEl, err.message);
        }
      });

      listEl.appendChild(card);
    });
  } catch (err) {
    listEl.innerHTML = `<p class="error-msg">Failed to load tools: ${escapeHtml(err.message)}</p>`;
  }
}

// ── Resources ────────────────────────────────────────────────────────────────

async function loadResources() {
  const listEl   = document.getElementById("resources-list");
  const resultEl = document.getElementById("resources-result");
  const codeEl   = document.getElementById("resources-result-code");

  try {
    const resources = await apiFetch("/api/resources");

    if (!resources || resources.length === 0) {
      listEl.innerHTML = '<p class="placeholder">No resources available.</p>';
      return;
    }

    listEl.innerHTML = "";

    resources.forEach((resource) => {
      const card = document.createElement("div");
      card.className = "card";

      const encodedUri = btoa(resource.uri);

      card.innerHTML = `
        <div class="card-title">${escapeHtml(resource.name ?? resource.uri)}</div>
        <div class="card-description">${escapeHtml(resource.description ?? "")}</div>
        <div class="card-uri">${escapeHtml(resource.uri)}</div>
        <button class="btn btn-secondary" data-uri="${escapeHtml(encodedUri)}">Read Resource</button>`;

      card.querySelector("button").addEventListener("click", async (e) => {
        const uri = e.currentTarget.dataset.uri;
        try {
          const result = await apiFetch(`/api/resources/${encodeURIComponent(uri)}`);
          showResult(codeEl, resultEl, result);
        } catch (err) {
          showError(codeEl, resultEl, err.message);
        }
      });

      listEl.appendChild(card);
    });
  } catch (err) {
    listEl.innerHTML = `<p class="error-msg">Failed to load resources: ${escapeHtml(err.message)}</p>`;
  }
}

// ── Prompts ──────────────────────────────────────────────────────────────────

async function loadPrompts() {
  const listEl   = document.getElementById("prompts-list");
  const resultEl = document.getElementById("prompts-result");
  const codeEl   = document.getElementById("prompts-result-code");

  try {
    const prompts = await apiFetch("/api/prompts");

    if (!prompts || prompts.length === 0) {
      listEl.innerHTML = '<p class="placeholder">No prompts available.</p>';
      return;
    }

    listEl.innerHTML = "";

    prompts.forEach((prompt) => {
      const card    = document.createElement("div");
      card.className = "card";

      const argsDef = prompt.arguments ?? [];

      let fieldsHtml = "";
      argsDef.forEach((arg) => {
        const hint = arg.description ? ` — ${escapeHtml(arg.description)}` : "";
        fieldsHtml += `
          <div class="field-group">
            <label for="prompt-${escapeHtml(prompt.name)}-${escapeHtml(arg.name)}">
              ${escapeHtml(arg.name)}${arg.required ? " *" : ""}${hint}
            </label>
            <input
              type="text"
              id="prompt-${escapeHtml(prompt.name)}-${escapeHtml(arg.name)}"
              name="${escapeHtml(arg.name)}"
              placeholder="string"
              ${arg.required ? "required" : ""}
            />
          </div>`;
      });

      const hasArgs = argsDef.length > 0;

      card.innerHTML = `
        <div class="card-title">${escapeHtml(prompt.name)}</div>
        <div class="card-description">${escapeHtml(prompt.description ?? "")}</div>
        <form class="arg-form" data-prompt="${escapeHtml(prompt.name)}">
          ${fieldsHtml}
          <button type="submit" class="btn">${hasArgs ? "Get Prompt" : "Get Prompt (no args)"}</button>
        </form>`;

      card.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const args = {};
        new FormData(form).forEach((val, key) => {
          if (val !== "") args[key] = val;
        });
        try {
          const result = await apiFetch(`/api/prompts/${encodeURIComponent(prompt.name)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(args),
          });
          showResult(codeEl, resultEl, result);
        } catch (err) {
          showError(codeEl, resultEl, err.message);
        }
      });

      listEl.appendChild(card);
    });
  } catch (err) {
    listEl.innerHTML = `<p class="error-msg">Failed to load prompts: ${escapeHtml(err.message)}</p>`;
  }
}

// ── Init ─────────────────────────────────────────────────────────────────────

(async function init() {
  initTabs();
  await updateHealth();
  // Refresh health every 10 seconds
  setInterval(updateHealth, 10_000);
  // Load all data in parallel
  await Promise.all([loadTools(), loadResources(), loadPrompts()]);
})();
