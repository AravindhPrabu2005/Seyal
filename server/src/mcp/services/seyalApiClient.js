import { Readable, Writable } from 'stream';
import {
  AuthenticationError,
  AuthorizationError,
  BackendApiError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { decryptSecretValue, mintInternalSeyalJwt } from '../auth/tokenValidation.js';

const DEFAULT_TIMEOUT_MS = 10000;

/**
 * Resolve the base URL of the existing Seyal Express backend API (ending with /api).
 * @returns {string}
 */
export function resolveSeyalApiBaseUrl() {
  const configured = process.env.SEYAL_API_BASE_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  const port = process.env.PORT || 5000;
  return `http://127.0.0.1:${port}/api`;
}

/**
 * Dispatch an HTTP-like request directly into an Express app instance without opening a socket.
 * Used as a fallback inside AWS Lambda when MCP is co-hosted in the same Lambda and
 * SEYAL_API_BASE_URL is not configured. Still executes full Express middleware & requireAuth.
 */
async function dispatchInProcess(app, { method, path, headers, body }) {
  return await new Promise((resolve, reject) => {
    const bodyStr = body !== undefined && body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : '';
    const reqStream = new Readable({
      read() {
        if (bodyStr) this.push(bodyStr);
        this.push(null);
      },
    });

    reqStream.method = method;
    reqStream.url = `/api${path.startsWith('/') ? path : `/${path}`}`;
    reqStream.originalUrl = reqStream.url;
    reqStream.headers = {
      'accept-encoding': 'identity',
      ...(bodyStr ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(bodyStr)) } : {}),
      ...Object.fromEntries(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])),
    };
    reqStream.connection = { remoteAddress: '127.0.0.1' };
    reqStream.socket = reqStream.connection;

    const resHeaders = {};
    const chunks = [];
    let statusCode = 200;

    const resStream = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        cb();
      },
    });

    resStream.statusCode = 200;
    resStream.headersSent = false;
    resStream.setHeader = (name, value) => {
      resHeaders[name.toLowerCase()] = value;
    };
    resStream.getHeader = (name) => resHeaders[name.toLowerCase()];
    resStream.getHeaders = () => ({ ...resHeaders });
    resStream.removeHeader = (name) => {
      delete resHeaders[name.toLowerCase()];
    };
    resStream.hasHeader = (name) => name.toLowerCase() in resHeaders;
    resStream.writeHead = (code, hdrs) => {
      statusCode = code;
      resStream.statusCode = code;
      resStream.headersSent = true;
      if (hdrs && typeof hdrs === 'object') {
        for (const [k, v] of Object.entries(hdrs)) {
          resHeaders[k.toLowerCase()] = v;
        }
      }
      return resStream;
    };
    resStream.flushHeaders = () => {
      resStream.headersSent = true;
    };

    const originalEnd = resStream.end.bind(resStream);
    resStream.end = (chunk, enc, cb) => {
      statusCode = resStream.statusCode || statusCode;
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, enc));
      }
      originalEnd(() => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = text ? JSON.parse(text) : {};
        } catch {
          json = { rawText: text };
        }
        resolve({ status: statusCode, ok: statusCode >= 200 && statusCode < 300, data: json });
        if (typeof cb === 'function') cb();
      });
      return resStream;
    };

    app(reqStream, resStream, (err) => {
      if (err) reject(err);
    });
  });
}

export class SeyalApiClient {
  /**
   * @param {{
   *   baseUrl?: string,
   *   timeoutMs?: number,
   *   fetchImpl?: typeof fetch,
   *   inProcessApp?: any,
   *   oauthSecret?: string,
   * }} [options]
   */
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || resolveSeyalApiBaseUrl()).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs || Number(process.env.SEYAL_API_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl || globalThis.fetch;
    this.inProcessApp = options.inProcessApp || null;
    this.oauthSecret = options.oauthSecret;
  }

  /**
   * Attach an Express app for optional in-process serverless fallback.
   * @param {any} app
   */
  setInProcessApp(app) {
    this.inProcessApp = app;
  }

  /**
   * Resolve a short-lived Seyal backend Bearer token for an authenticated MCP user.
   * @param {{ userId: string, encryptedBackendToken?: string|null }} authContext
   * @returns {string}
   */
  resolveBackendBearerToken(authContext) {
    const internalJwt = mintInternalSeyalJwt(authContext.userId);
    if (internalJwt) {
      return internalJwt;
    }

    if (authContext.encryptedBackendToken) {
      const decrypted = decryptSecretValue(authContext.encryptedBackendToken, this.oauthSecret);
      if (decrypted) {
        return decrypted;
      }
    }

    throw new AuthenticationError(
      'Unable to obtain a valid Seyal backend credential for this session. Please re-authorize.'
    );
  }

  /**
   * Verify user email and password against the existing Seyal POST /api/auth/login endpoint.
   * @param {string} email
   * @param {string} password
   */
  async authenticateUserCredentials(email, password) {
    const res = await this.requestRaw('POST', '/auth/login', {
      body: { email, password },
      skipAuth: true,
    });
    if (!res.ok || !res.data?.success || !res.data?.user || !res.data?.token) {
      return {
        authenticated: false,
        message: res.data?.message || 'Invalid Seyal email or password.',
      };
    }
    return {
      authenticated: true,
      user: res.data.user,
      token: res.data.token,
    };
  }

  /**
   * Perform an authenticated request to the Seyal backend API.
   * @param {'GET'|'POST'|'PUT'|'PATCH'|'DELETE'} method
   * @param {string} path
   * @param {{ userId: string, encryptedBackendToken?: string|null }} authContext
   * @param {{ body?: any, query?: Record<string, string|number|boolean|undefined> }} [options]
   */
  async request(method, path, authContext, options = {}) {
    if (!authContext || !authContext.userId) {
      throw new AuthenticationError('Authenticated Seyal user is required.');
    }

    const token = this.resolveBackendBearerToken(authContext);
    let targetPath = path.startsWith('/') ? path : `/${path}`;

    if (options.query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined && v !== null && v !== '') {
          params.set(k, String(v));
        }
      }
      const qs = params.toString();
      if (qs) {
        targetPath += (targetPath.includes('?') ? '&' : '?') + qs;
      }
    }

    const res = await this.requestRaw(method, targetPath, {
      body: options.body,
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const msg = res.data?.message || `Seyal backend returned status ${res.status}`;
      if (res.status === 401) throw new AuthenticationError(msg);
      if (res.status === 403) throw new AuthorizationError(msg);
      if (res.status === 404) throw new NotFoundError(msg);
      if (res.status === 400) throw new ValidationError(msg);
      throw new BackendApiError(msg, res.status >= 500 ? 502 : res.status);
    }

    return res.data;
  }

  /**
   * Execute HTTP fetch (or serverless in-process fallback when configured) with timeout.
   */
  async requestRaw(method, path, { body, headers = {}, skipAuth = false } = {}) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const isServerless =
      Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
      Boolean(process.env.LAMBDA_TASK_ROOT) ||
      Boolean(process.env.IS_SERVERLESS);

    const shouldUseInProcess =
      Boolean(this.inProcessApp) &&
      !process.env.SEYAL_API_BASE_URL &&
      (isServerless || process.env.MCP_USE_IN_PROCESS_API === 'true');

    if (shouldUseInProcess) {
      return await dispatchInProcess(this.inProcessApp, {
        method,
        path: cleanPath,
        headers,
        body,
      });
    }

    const url = `${this.baseUrl}${cleanPath}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const reqHeaders = {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(skipAuth ? {} : {}),
        ...headers,
      };

      const response = await this.fetchImpl(url, {
        method,
        headers: reqHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { message: text || `Unexpected non-JSON response (${response.status})` };
      }

      return {
        status: response.status,
        ok: response.ok,
        data,
      };
    } catch (err) {
      if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
        throw new BackendApiError(
          `Seyal backend request timed out after ${this.timeoutMs}ms (${method} ${cleanPath}).`,
          504
        );
      }
      throw new BackendApiError(
        `Failed to reach Seyal backend API (${method} ${cleanPath}): ${err?.message || 'network error'}`,
        502
      );
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Convenience domain helpers (all delegate to existing Seyal APIs) ----

  async getMe(authContext) {
    return this.request('GET', '/auth/me', authContext);
  }

  async listTeams(authContext) {
    return this.request('GET', '/teams', authContext);
  }

  async getTeam(authContext, teamId) {
    return this.request('GET', `/teams/${encodeURIComponent(teamId)}`, authContext);
  }

  async listOrganizations(authContext) {
    return this.request('GET', '/organizations', authContext);
  }

  /**
   * Explicitly verify that the authenticated user belongs to the target team workspace.
   */
  async assertTeamMember(authContext, teamId) {
    const teamRes = await this.getTeam(authContext, teamId);
    if (!teamRes?.data) {
      throw new AuthorizationError('You do not have access to this team workspace.');
    }
    return teamRes.data;
  }
}
