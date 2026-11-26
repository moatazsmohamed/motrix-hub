import { actionDefinitions, assistantScopes } from "./scopes";

const readEndpoints = {
  "/me": { get: { summary: "Token and workspace identity", scope: "read" } },
  "/summary": { get: { summary: "Workspace totals and monitoring status", scope: "read" } },
  "/projects": { get: { summary: "List projects", scope: "read" } },
  "/projects/{id}": { get: { summary: "Project metadata and recent records", scope: "read" } },
  "/projects/duplicates": { get: { summary: "Suggest duplicate GitHub/Vercel project pairs", scope: "read" } },
  "/deployments": { get: { summary: "List deployments", scope: "read" } },
  "/deployments/{id}": { get: { summary: "Deployment metadata", scope: "read" } },
  "/monitoring": { get: { summary: "Current website health and recent failures", scope: "read" } },
  "/integrations": { get: { summary: "GitHub and Vercel integration status", scope: "read" } },
  "/notifications": { get: { summary: "Recent notifications", scope: "read" } },
  "/activity": { get: { summary: "Recent project activity", scope: "read" } },
  "/actions/{id}": { get: { summary: "Poll an assistant action", scope: "read" } },
} as const;

export function getOpenApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "MOTRIX HUB Assistant API",
      version: "1.0.0",
      description: "Metadata-only, least-privilege API for external assistants. No secrets or private repository contents are exposed.",
    },
    servers: [{ url: "/api/assistant-api/v1" }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "mhub_..." } },
      schemas: {
        Error: {
          type: "object",
          required: ["ok", "error"],
          properties: { ok: { const: false }, error: { type: "string" } },
        },
      },
    },
    paths: {
      ...readEndpoints,
      "/actions": {
        post: {
          summary: "Request a safe or approval-gated action",
          scope: "actions:request",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["action", "reason"],
                  properties: {
                    action: { type: "string", enum: Object.keys(actionDefinitions) },
                    params: { type: "object" },
                    reason: { type: "string", maxLength: 1000 },
                  },
                },
              },
            },
          },
        },
      },
    },
    "x-assistant-scopes": assistantScopes,
    "x-approval-required-actions": Object.values(actionDefinitions)
      .filter((action) => !["project.update_notes", "project.add_tag", "notification.mark_read", "monitoring.run_check", "integration.request_sync"].includes(action.type))
      .map((action) => action.type),
  };
}

export function renderAssistantDocs() {
  const rows = Object.entries(readEndpoints)
    .map(([path, methods]) => `<tr><td><code>GET</code></td><td><code>${path}</code></td><td>${methods.get.summary}</td><td>read</td></tr>`)
    .join("");
  const actions = Object.values(actionDefinitions)
    .map((action) => `<li><code>${action.type}</code> — ${action.description} — scope <code>${action.scope}</code></li>`)
    .join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>MOTRIX HUB Assistant API</title><style>body{background:#050816;color:#eef2ff;font:14px system-ui;max-width:980px;margin:48px auto;padding:0 24px}h1{color:#a78bfa}code{color:#67e8f9}table{width:100%;border-collapse:collapse}td,th{text-align:left;border-bottom:1px solid #ffffff14;padding:10px}li{margin:8px 0}</style></head><body><h1>MOTRIX HUB Assistant API v1</h1><p>Metadata-only API. Never sends secrets, environment values, OAuth tokens, or private repository contents.</p><p><a href="/api/assistant-api/v1/openapi.json">OpenAPI JSON</a></p><h2>Read endpoints</h2><table><thead><tr><th>Method</th><th>Path</th><th>Purpose</th><th>Scope</th></tr></thead><tbody>${rows}</tbody></table><h2>Actions</h2><p>POST <code>/actions</code> with <code>{ action, params, reason }</code>. Impactful actions return <code>pending_approval</code>.</p><ul>${actions}</ul></body></html>`;
}
