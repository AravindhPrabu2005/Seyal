import express from 'express';
import cors from 'cors';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js';
import {
  SeyalOAuthProvider,
  createMcpOAuthRouter,
  resolveMcpUrls,
} from './auth/oauth.js';
import { SeyalApiClient } from './services/seyalApiClient.js';
import { registerTaskTools } from './tools/tasks.js';
import { registerNoteTools } from './tools/notes.js';
import { registerReminderTools } from './tools/reminders.js';
import { registerCalendarTools } from './tools/calendar.js';
import { registerHabitTools } from './tools/habits.js';
import { registerFocusTools } from './tools/focus.js';
import { registerAnalyticsTools } from './tools/analytics.js';

/**
 * Create a fresh, stateless Seyal McpServer instance with all productivity tools registered.
 * @param {SeyalApiClient} apiClient
 * @returns {McpServer}
 */
export function createSeyalMcpServer(apiClient) {
  const server = new McpServer({
    name: 'seyal-pro-mcp',
    version: '1.0.0',
  });

  registerTaskTools(server, apiClient);
  registerNoteTools(server, apiClient);
  registerReminderTools(server, apiClient);
  registerCalendarTools(server, apiClient);
  registerHabitTools(server, apiClient);
  registerFocusTools(server, apiClient);
  registerAnalyticsTools(server, apiClient);

  return server;
}

/**
 * Create an Express router that mounts:
 * - OAuth 2.1 + PKCE discovery, registration, authorize UI, token, and revoke endpoints
 * - Protected Remote MCP Streamable HTTP endpoint (/mcp)
 *
 * @param {{
 *   apiClient?: SeyalApiClient,
 *   inProcessApp?: any,
 *   issuerUrl?: URL,
 *   resourceServerUrl?: URL,
 *   resourceMetadataUrl?: string,
 *   oauthSecret?: string,
 *   stores?: any,
 *   disableRateLimit?: boolean,
 * }} [options]
 */
export function createSeyalMcpRouter(options = {}) {
  const router = express.Router();
  const urls = resolveMcpUrls();
  const issuerUrl = options.issuerUrl || urls.issuerUrl;
  const resourceServerUrl = options.resourceServerUrl || urls.resourceServerUrl;
  const resourceMetadataUrl = options.resourceMetadataUrl || urls.resourceMetadataUrl;

  const apiClient =
    options.apiClient ||
    new SeyalApiClient({
      inProcessApp: options.inProcessApp || null,
      oauthSecret: options.oauthSecret,
    });

  if (options.inProcessApp && !apiClient.inProcessApp) {
    apiClient.setInProcessApp(options.inProcessApp);
  }

  const oauthProvider = new SeyalOAuthProvider({
    apiClient,
    issuerUrl,
    resourceServerUrl,
    oauthSecret: options.oauthSecret,
    stores: options.stores,
  });

  // 1. Mount OAuth 2.1 endpoints (.well-known, /register, /authorize, /token, /revoke)
  router.use(
    createMcpOAuthRouter({
      provider: oauthProvider,
      issuerUrl,
      resourceServerUrl,
      disableRateLimit: options.disableRateLimit,
    })
  );

  // 2. CORS for remote MCP clients (ChatGPT)
  const mcpCors = cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Mcp-Session-Id', 'MCP-Protocol-Version'],
    exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'],
  });

  const bearerAuth = requireBearerAuth({
    verifier: oauthProvider,
    resourceMetadataUrl,
  });

  const mcpPath = process.env.MCP_ENDPOINT_PATH || '/mcp';

  router.options(mcpPath, mcpCors);

  // Stateless Streamable HTTP handler for POST /mcp
  router.post(mcpPath, mcpCors, express.json({ limit: '2mb' }), bearerAuth, async (req, res) => {
    const server = createSeyalMcpServer(apiClient);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error('[Seyal MCP] Error handling MCP POST request:', error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal MCP server error' },
          id: null,
        });
      }
    }
  });

  // Stateless servers do not keep long-lived GET SSE streams or DELETE sessions
  router.get(mcpPath, mcpCors, bearerAuth, (_req, res) => {
    res.status(405).set('Allow', 'POST').json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed. Seyal MCP operates in stateless Streamable HTTP POST mode.',
      },
      id: null,
    });
  });

  router.delete(mcpPath, mcpCors, bearerAuth, (_req, res) => {
    res.status(405).set('Allow', 'POST').json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed in stateless mode.',
      },
      id: null,
    });
  });

  return {
    router,
    oauthProvider,
    apiClient,
    issuerUrl,
    resourceServerUrl,
    resourceMetadataUrl,
  };
}
