import express from 'express';
import dotenv from 'dotenv';
import serverless from 'serverless-http';
import { pathToFileURL } from 'url';
import { connectDB } from '../config/db.js';
import { createSeyalMcpRouter } from './server.js';
import { resolveSeyalApiBaseUrl } from './services/seyalApiClient.js';

dotenv.config();

/**
 * Create a standalone Express app hosting only the Seyal MCP Server and OAuth 2.1 layer.
 * Communicates with the existing Seyal backend API via SEYAL_API_BASE_URL.
 * @param {Parameters<typeof createSeyalMcpRouter>[0]} [options]
 */
export function createStandaloneMcpApp(options = {}) {
  const app = express();
  app.set('trust proxy', 1);

  // Strip API Gateway stage prefixes if deployed standalone behind API Gateway
  app.use((req, _res, next) => {
    const prefixes = [
      '/default/Seyal_MCP',
      '/default/Seyal_Server',
      '/default_stage',
      '/default',
    ];
    for (const prefix of prefixes) {
      if (req.url === prefix || req.url === `${prefix}/`) {
        req.url = '/';
        break;
      }
      if (req.url.startsWith(`${prefix}/`)) {
        req.url = req.url.slice(prefix.length);
        break;
      }
    }
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      status: 'online',
      service: 'seyal-mcp-server',
      apiTarget: resolveSeyalApiBaseUrl(),
      timestamp: new Date().toISOString(),
    });
  });

  const mcpBundle = createSeyalMcpRouter(options);
  app.use(mcpBundle.router);

  return { app, ...mcpBundle };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const isServerless =
  Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
  Boolean(process.env.LAMBDA_TASK_ROOT) ||
  Boolean(process.env.IS_SERVERLESS);

let standaloneApp = null;
let serverlessHandler = null;

function getStandaloneApp() {
  if (!standaloneApp) {
    const bundle = createStandaloneMcpApp();
    standaloneApp = bundle.app;
  }
  return standaloneApp;
}

if (isDirectRun && !isServerless) {
  const port = Number(process.env.MCP_PORT || process.env.PORT || 5001);
  // Ensure PORT aligns if MCP_PUBLIC_URL wasn't overridden
  if (!process.env.MCP_PUBLIC_URL && !process.env.MCP_ISSUER_URL) {
    process.env.MCP_PUBLIC_URL = `http://localhost:${port}`;
  }
  connectDB().catch(() => {});
  const app = getStandaloneApp();
  app.listen(port, () => {
    console.log(`[Seyal MCP] Remote MCP Server listening on http://localhost:${port}/mcp`);
    console.log(`[Seyal MCP] Forwarding API calls to ${resolveSeyalApiBaseUrl()}`);
  });
}

export const handler = async (event, context) => {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }
  await connectDB();
  if (!serverlessHandler) {
    serverlessHandler = serverless(getStandaloneApp());
  }
  return await serverlessHandler(event, context);
};
