# Seyal Pro — ChatGPT Remote MCP Integration Setup Guide

This guide explains how to configure, run, test, deploy, and connect **Seyal Pro** to **ChatGPT** using the **Model Context Protocol (MCP)** over **Streamable HTTP** with **OAuth 2.1 + PKCE**.

---

## 1. Architecture Overview

```text
ChatGPT (Remote MCP Client)
   │  HTTPS + OAuth 2.1 (PKCE S256) + Bearer JWT
   ▼
Seyal MCP Server Layer (server/src/mcp/)
   ├─ OAuth 2.1 + Discovery Endpoints:
   │    ├─ GET  /.well-known/oauth-protected-resource/mcp  (RFC 9728)
   │    ├─ GET  /.well-known/oauth-protected-resource      (Fallback)
   │    ├─ GET  /.well-known/oauth-authorization-server    (RFC 8414)
   │    ├─ POST /register                                  (RFC 7591 Dynamic Client Registration)
   │    ├─ GET/POST /authorize                             (Seyal Sign-In & Consent UI)
   │    ├─ POST /token                                     (Auth Code + PKCE / Refresh Token)
   │    └─ POST /revoke                                    (Token Revocation)
   ├─ Streamable HTTP MCP Transport:
   │    └─ POST /mcp                                       (Stateless JSON-RPC via @modelcontextprotocol/sdk)
   └─ SeyalApiClient (HTTP + timeout + Bearer JWT)
           │
           ▼
Existing Seyal Express Backend API (/api/*)
           │
           ▼
MongoDB Atlas / CollectionStore
```

### Design Principles

- **Separate integration layer:** All MCP protocol handling, OAuth 2.1 flows, tool schemas, and response formatting live inside `server/src/mcp/`.
- **Reuses existing Seyal APIs:** Tools authenticate as the connected Seyal user and call existing `/api/todos`, `/api/notes`, `/api/reminders`, `/api/events`, `/api/habits`, `/api/focus`, `/api/analytics`, `/api/teams`, and `/api/organizations` routes via `SeyalApiClient`.
- **Stateless execution:** Each `POST /mcp` request creates an isolated `McpServer` and `StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })` instance. No user tokens or session state are stored in global variables.
- **Persistent OAuth state for AWS Lambda:** Dynamic OAuth clients, short-lived PKCE authorization codes, refresh token hashes, and revoked JWT IDs (`jti`) are persisted via `CollectionStore` (MongoDB Atlas in production, JSON fallback locally).
- **Dual deployment modes:** Can run mounted inside the existing `Seyal_Server` Express/Lambda app (`MCP_MOUNT_IN_APP=true`, default) or as a standalone process/Lambda (`node src/mcp/index.js` / `src/mcp/index.handler`).

---

## 2. Module Structure

```text
server/
  src/
    mcp/
      index.js                 # Standalone MCP server & Lambda handler
      server.js                # McpServer factory & Express Streamable HTTP + OAuth router
      auth/
        oauth.js               # SeyalOAuthProvider (OAuth 2.1 + PKCE + HTML login/consent UI)
        store.js               # CollectionStore models for OAuth clients, codes, refresh & revoked tokens
        tokenValidation.js     # MCP JWT minting/verification, AES-256-GCM sealing, CSRF helpers
      services/
        seyalApiClient.js      # HTTP client calling existing Seyal backend APIs with timeouts
      tools/
        tasks.js               # list_tasks, create_task, update_task, complete_task, delete_task
        notes.js               # list_notes, create_note, update_note, delete_note, search_notes
        reminders.js           # list_reminders, create_reminder, update_reminder, delete_reminder
        calendar.js            # list_calendar_events, create_calendar_event, update_calendar_event, delete_calendar_event
        habits.js              # list_habits, create_habit, update_habit, toggle_habit_completion, get_habit_statistics
        focus.js               # start_focus_session, end_focus_session, list_focus_sessions, get_focus_statistics
        analytics.js           # get_productivity_overview, get_task_statistics, get_weekly_productivity_report, list_workspaces
      utils/
        errors.js              # Structured MCP error types & tool response formatters
        validation.js          # ID/date validation, HTML sanitization, entity sanitizers
  tests/
    mcp.test.js                # Automated OAuth, security, isolation, tool & failure tests
```

---

## 3. Required Dependencies

Installed in `server/package.json`:

- `@modelcontextprotocol/sdk` (`^1.32.2`): Official MCP SDK (`McpServer`, `StreamableHTTPServerTransport`, `mcpAuthRouter`, `requireBearerAuth`).
- `zod`: Runtime parameter validation and JSON Schema generation for MCP tools.
- Existing server dependencies: `express`, `jsonwebtoken`, `mongoose`, `cors`, `dotenv`, `serverless-http`.

Install dependencies on Windows:

```powershell
cd server
npm install
```

*(If PowerShell execution policy blocks `npm.ps1`, use `npm.cmd install`.)*

---

## 4. Environment Variables

Copy `server/.env.example` to `server/.env` and replace all placeholders with real values. **Never commit `.env` or put real secrets in source files.**

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | Port for the main Seyal Express server |
| `NODE_ENV` | Yes (prod) | `development` | Set to `production` in deployed environments |
| `MONGODB_URI` | Yes (prod) | — | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | — | Existing Seyal backend JWT signing secret |
| `MCP_OAUTH_SECRET` | Yes (prod) | Falls back to `JWT_SECRET` in dev | Dedicated >=32 char secret for MCP OAuth JWTs, CSRF tokens, and AES-256-GCM sealing |
| `MCP_PUBLIC_URL` | Yes (prod) | `http://localhost:5000` | Public HTTPS base URL where ChatGPT reaches the MCP server (no trailing slash) |
| `MCP_ISSUER_URL` | No | `MCP_PUBLIC_URL` | Optional OAuth issuer override (must be HTTPS outside localhost) |
| `MCP_ENDPOINT_PATH` | No | `/mcp` | Path where Streamable HTTP MCP requests are handled |
| `MCP_MOUNT_IN_APP` | No | `true` | Mount MCP/OAuth routes on the main Express app (`false` for standalone-only) |
| `MCP_PORT` | No | `5001` | Port when running standalone `npm run mcp:start` |
| `SEYAL_API_BASE_URL` | Standalone / Prod | `http://127.0.0.1:5000/api` | Base URL of the existing Seyal API (`/api`) |
| `SEYAL_API_TIMEOUT_MS` | No | `10000` | Request timeout in ms for MCP → Seyal backend API calls |
| `MCP_ACCESS_TOKEN_TTL_SECONDS` | No | `3600` | Lifetime of issued MCP OAuth access tokens (seconds) |
| `MCP_STATIC_CLIENTS_JSON` | No | — | Optional JSON array of pre-registered OAuth client objects |

Generate strong secrets in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 5. Local Development & Testing (Windows)

### Option A: Integrated Mode (Recommended for local dev)

Runs the existing Seyal backend API and the MCP server together on `http://localhost:5000`:

```powershell
cd server
npm.cmd run dev
```

Endpoints exposed:
- Seyal API: `http://localhost:5000/api`
- MCP Endpoint: `http://localhost:5000/mcp`
- OAuth Protected Resource Metadata: `http://localhost:5000/.well-known/oauth-protected-resource/mcp`
- OAuth Authorization Server Metadata: `http://localhost:5000/.well-known/oauth-authorization-server`

### Option B: Standalone MCP Server Mode

1. Terminal 1 — Start the Seyal backend (`http://localhost:5000`):
   ```powershell
   cd server
   $env:MCP_MOUNT_IN_APP = "false"
   npm.cmd run dev
   ```
2. Terminal 2 — Start the standalone MCP server (`http://localhost:5001`):
   ```powershell
   cd server
   $env:MCP_PORT = "5001"
   $env:SEYAL_API_BASE_URL = "http://127.0.0.1:5000/api"
   npm.cmd run mcp:dev
   ```

### Exposing Locally to ChatGPT via HTTPS Tunnel

ChatGPT requires a public **HTTPS** URL for remote MCP connectors:

```powershell
ngrok http 5000
```

Then set `MCP_PUBLIC_URL` to your ngrok HTTPS URL (for example `https://abc123.ngrok-free.app`) and restart the server so OAuth metadata advertises the HTTPS URLs.

### Running Automated Tests

```powershell
cd server
npm.cmd run test:mcp
```

To run the existing Seyal E2E suite from the repository root:

```powershell
npm.cmd test
```

---

## 6. AWS Lambda & API Gateway Deployment

Seyal's existing backend deploys to AWS Lambda (`Seyal_Server`, region `eu-north-1`) behind AWS API Gateway HTTP API (`0ghmafww24`).

### Integrated Deployment (Single Lambda)

1. **Configure Lambda Environment Variables** in AWS Lambda (`Seyal_Server` → Configuration → Environment variables) or GitHub Secrets:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-mongodb-atlas-uri>`
   - `JWT_SECRET=<your-production-jwt-secret>`
   - `MCP_OAUTH_SECRET=<your-dedicated-64-char-mcp-oauth-secret>`
   - `MCP_PUBLIC_URL=https://<your-api-id>.execute-api.<region>.amazonaws.com` (using the API Gateway `$default` stage URL or a custom domain like `https://mcp.seyal.app` — **do not include a stage path suffix**, because OAuth endpoints live at `/authorize`, `/token`, `/register`, `/.well-known/*`, and `/mcp`)
   - `SEYAL_API_BASE_URL=https://<your-api-id>.execute-api.<region>.amazonaws.com/default/Seyal_Server/api` (optional; if omitted on Lambda, `SeyalApiClient` dispatches in-process through Express `app` so `requireAuth` and all route middleware still execute)

2. **Verify API Gateway HTTP API Routes & CORS:**
   - Ensure the `$default` route (`$default`) is present and points to the `Seyal_Server` Lambda integration (already configured in `.github/workflows/deploy-backend.yml`).
   - Ensure CORS `AllowHeaders` includes `Authorization`, `Content-Type`, `Accept`, `Mcp-Session-Id`, `MCP-Protocol-Version`.

3. **Package and Deploy:**
   ```powershell
   npm.cmd run package:lambda
   ```
   Upload `server/seyal-lambda.zip` to AWS Lambda or push to `main` to trigger `.github/workflows/deploy-backend.yml`.

### Optional Standalone MCP Lambda

`server/src/mcp/index.js` exports `handler` (`src/mcp/index.handler`). If you deploy MCP as a separate Lambda function, set `MCP_MOUNT_IN_APP=false` on the main backend, set `SEYAL_API_BASE_URL` on the MCP Lambda to point to the backend API Gateway URL, and ensure both share `MONGODB_URI` (or configure MongoDB for the OAuth store).

---

## 7. OAuth 2.1 Authentication Flow

1. ChatGPT sends an unauthenticated request to `POST /mcp`.
2. Seyal MCP returns `401 Unauthorized` with:
   ```http
   WWW-Authenticate: Bearer error="invalid_token", error_description="Missing Authorization header", resource_metadata="https://<your-mcp-host>/.well-known/oauth-protected-resource/mcp"
   ```
3. ChatGPT fetches `/.well-known/oauth-protected-resource/mcp` (RFC 9728) and `/.well-known/oauth-authorization-server` (RFC 8414).
4. ChatGPT dynamically registers via `POST /register` (RFC 7591) using its HTTPS redirect URI (e.g. `https://chatgpt.com/connector_platform_oauth_redirect`).
5. ChatGPT opens the user's browser to `GET /authorize` with `response_type=code`, `code_challenge`, `code_challenge_method=S256`, `state`, and `scope`.
6. Seyal renders a secure Sign-In & Consent page (with `Content-Security-Policy`, `X-Frame-Options: DENY`, and a signed CSRF token). The user signs in using their normal Seyal email & password (verified via `POST /api/auth/login`).
7. Seyal issues a single-use, 5-minute authorization code bound to the user, client, redirect URI, and PKCE challenge, and redirects back to ChatGPT.
8. ChatGPT exchanges the code + `code_verifier` at `POST /token` and receives a short-lived MCP Access JWT (`1h`) and a rotatable Refresh Token (`30d`).
9. Every MCP tool call verifies the Bearer JWT, extracts `userId` strictly from the verified token (`extra.authInfo.extra.userId`), and calls the Seyal backend on behalf of that user.

---

## 8. Connecting Seyal Pro to ChatGPT

1. Deploy your Seyal server (or expose localhost via HTTPS tunnel) and verify `https://<your-mcp-domain>/.well-known/oauth-authorization-server` returns JSON.
2. In **ChatGPT**, open **Settings → Connectors / Apps (or Developer Mode → Create MCP Connector)**.
3. Enter:
   - **Name:** `Seyal Pro`
   - **MCP Server URL:** `https://<your-mcp-domain>/mcp`
   - **Authentication:** `OAuth`
4. Save the connector and click **Connect / Authenticate**.
5. A browser popup opens Seyal's `/authorize` login page. Sign in with your Seyal email and password and click **Sign In & Authorize**.
6. Once redirected back to ChatGPT, enable the `Seyal Pro` connector in a chat and start prompting.

---

## 9. Available MCP Tools

### Tasks
- `list_tasks` — `workspace` (`personal|team|all`), `teamId`, `status` (`all|pending|completed|overdue|todo|in_progress|review|done`), `priority`, `dueDate`, `startDate`, `endDate`, `isMyDay`, `isImportant`, `limit`
- `create_task` — `title` (required), `description`, `priority`, `dueDate`, `category`, `tags`, `isMyDay`, `isImportant`, `teamId`
- `update_task` — `taskId` (required), `teamId`, `title`, `description`, `priority`, `dueDate`, `completed`, `status`, `category`, `tags`, `isMyDay`, `isImportant`
- `complete_task` — `taskId` (required), `teamId`, `completed` (default `true`)
- `delete_task` — `taskId` (required), `teamId`, `confirm` (must be `true` to execute)

### Notes
- `list_notes` — `workspace` (`personal|team|all`), `teamId`, `folder`, `tag`, `pinnedOnly`, `includeContent`, `limit`
- `search_notes` — `query` (required), `workspace`, `teamId`, `limit`
- `create_note` — `title` (required), `content`, `folder`, `category`, `tags`, `isPinned`, `teamId`
- `update_note` — `noteId` (required), `title`, `content`, `folder`, `category`, `tags`, `isPinned`
- `delete_note` — `noteId` (required), `confirm` (must be `true` to execute)

### Reminders
- `list_reminders` — `status` (`upcoming|pending|overdue|completed|all`), `date`, `startDate`, `endDate`, `priority`, `limit`
- `create_reminder` — `title` (required), `scheduledTime` (required ISO 8601), `description`, `priority`, `category`, `recurring`
- `update_reminder` — `reminderId` (required), `title`, `description`, `scheduledTime`, `priority`, `category`, `recurring`, `isCompleted`
- `delete_reminder` — `reminderId` (required), `confirm` (must be `true` to execute)

### Calendar
- `list_calendar_events` — `startDate`, `endDate`, `teamId`, `category`, `meetingType`, `limit`
- `create_calendar_event` — `title` (required), `startDate` (required), `endDate`, `description`, `allDay`, `category`, `location`, `meetingType`, `meetingUrl`, `reminderMinutes`, `teamId`
- `update_calendar_event` — `eventId` (required), `title`, `description`, `startDate`, `endDate`, `allDay`, `category`, `location`, `meetingType`, `meetingUrl`, `reminderMinutes`
- `delete_calendar_event` — `eventId` (required), `confirm` (must be `true` to execute)

### Habits
- `list_habits` — `category`, `frequency`, `completedToday`
- `create_habit` — `name` (required), `description`, `frequency`, `customDays`, `targetDaysPerWeek`, `category`
- `update_habit` — `habitId` (required), `name`, `description`, `frequency`, `customDays`, `targetDaysPerWeek`, `category`
- `toggle_habit_completion` — `habitId` (required), `date` (`YYYY-MM-DD`), `completed` (optional idempotent boolean)
- `get_habit_statistics` — `days` (1–90, default `7`)

### Focus Sessions
- `start_focus_session` — `type` (`work|shortBreak|longBreak`), `plannedDurationMinutes`, `tag`, `notes`, `taskId`, `taskTitle`
- `end_focus_session` — `sessionId` (optional; defaults to latest active), `durationMinutes`, `notes`
- `list_focus_sessions` — `type`, `startDate`, `endDate`, `includeActive`, `limit`
- `get_focus_statistics` — `days` (1–90, default `7`)

### Analytics & Workspaces
- `get_productivity_overview` — Productivity score, task counts (including overdue), habit summary, focus totals, 7-day trend
- `get_task_statistics` — `includeTeamTasks`, `teamId`
- `get_weekly_productivity_report` — Comprehensive 7-day report across tasks, habits, focus, reminders, and calendar
- `list_workspaces` — Lists user's Personal workspace, authorized Teams, and Enterprise Organizations

---

## 10. Example ChatGPT Prompts

- *"Show me my pending tasks."*
- *"Create a task called Complete Java revision with high priority due tomorrow."*
- *"Mark my database assignment as completed."*
- *"What reminders do I have tomorrow?"*
- *"Create a reminder for my meeting tomorrow at 10 AM."*
- *"Show my calendar events for this week."*
- *"Create a note titled Project Ideas with my Q1 roadmap bullet points."*
- *"How productive was I this week?"*
- *"Show my habit completion statistics for the last 14 days."*
- *"Start a 25-minute focus session tagged Deep Work."*

---

## 11. Security Considerations

- **No password/JWT pasting:** Users authenticate exclusively through the OAuth 2.1 + PKCE `/authorize` browser flow.
- **No static hardcoded MCP secrets:** `MCP_OAUTH_SECRET` is mandatory in production; non-production generates a runtime CSPRNG secret when unset.
- **Token separation:** MCP access tokens include `token_use: "mcp_access"` and cannot be substituted for Seyal web login JWTs. Refresh tokens are stored hashed (SHA-256) and rotated on use.
- **Zero trust in LLM parameters:** `userId` is always extracted from the verified OAuth token (`extra.authInfo.extra.userId`), never from tool arguments. Team operations verify membership before querying or mutating data.
- **Destructive action safeguards:** `delete_task`, `delete_note`, `delete_reminder`, and `delete_calendar_event` require explicit `confirm: true` and return a structured confirmation prompt otherwise.
- **Existing repository security audit items to remediate before production rotation:**
  - `.github/workflows/deploy-backend.yml`, `server/src/config/db.js`, `server/src/middleware/auth.js`, `server/src/routes/auth.js`, and `server/src/routes/notes.js` contain legacy hardcoded fallback secrets / MongoDB URIs. Rotate those credentials and inject `JWT_SECRET`, `MCP_OAUTH_SECRET`, and `MONGODB_URI` exclusively via GitHub Secrets / AWS Lambda environment variables.

---

## 12. Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `401 Unauthorized` on `/mcp` | Missing, expired, or revoked Bearer token | Re-authorize the Seyal connector in ChatGPT; verify `MCP_PUBLIC_URL` matches the URL configured in ChatGPT |
| `Issuer URL must be HTTPS` error on startup | `MCP_PUBLIC_URL` is `http://` for a non-localhost domain | Set `MCP_PUBLIC_URL` to your `https://` API Gateway or ngrok URL |
| `Invalid client_id` during `/authorize` on Lambda | In-memory fallback used without MongoDB on multi-container Lambda | Ensure `MONGODB_URI` is connected so `mcpOAuthClients` and `mcpOAuthCodes` persist in MongoDB Atlas |
| `npm` blocked in Windows PowerShell | PowerShell script execution policy restricts `npm.ps1` | Use `npm.cmd` (e.g., `npm.cmd run test:mcp`) |
| Tool returns `BACKEND_API_ERROR` / timeout | `SEYAL_API_BASE_URL` unreachable or slow | Verify backend server is running and `SEYAL_API_BASE_URL` points to `/api` |
