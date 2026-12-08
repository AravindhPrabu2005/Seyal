import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { mcpAuthRouter, getOAuthProtectedResourceMetadataUrl } from '@modelcontextprotocol/sdk/server/auth/router.js';
import {
  AccessDeniedError,
  InvalidClientMetadataError,
  InvalidGrantError,
  InvalidRequestError,
  InvalidScopeError,
  InvalidTargetError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import {
  oauthClientStore,
  oauthCodeStore,
  oauthRefreshTokenStore,
  oauthRevokedTokenStore,
} from './store.js';
import {
  createAuthorizeCsrfToken,
  encryptSecretValue,
  getMcpOAuthSecret,
  mintMcpAccessToken,
  sha256Hex,
  verifyAuthorizeCsrfToken,
  verifyMcpAccessToken,
} from './tokenValidation.js';
import { escapeHtml } from '../utils/validation.js';

export const SUPPORTED_MCP_SCOPES = ['seyal:read', 'seyal:write', 'seyal:workspaces'];
const AUTH_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function normalizeResourceUrl(value) {
  if (!value) return null;
  const str = String(value);
  const hashIdx = str.indexOf('#');
  return (hashIdx === -1 ? str : str.slice(0, hashIdx)).replace(/\/+$/, '');
}

function isAllowedRedirectUri(uri) {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname)) return true;
    return false;
  } catch {
    return false;
  }
}

function cleanClientRecord(doc) {
  if (!doc) return undefined;
  return {
    client_id: doc.client_id,
    ...(doc.client_secret ? { client_secret: doc.client_secret } : {}),
    ...(doc.client_secret_expires_at !== undefined ? { client_secret_expires_at: doc.client_secret_expires_at } : {}),
    ...(doc.client_id_issued_at !== undefined ? { client_id_issued_at: doc.client_id_issued_at } : {}),
    redirect_uris: doc.redirect_uris,
    ...(doc.grant_types ? { grant_types: doc.grant_types } : {}),
    ...(doc.response_types ? { response_types: doc.response_types } : {}),
    ...(doc.token_endpoint_auth_method ? { token_endpoint_auth_method: doc.token_endpoint_auth_method } : {}),
    ...(doc.client_name ? { client_name: doc.client_name } : {}),
    ...(doc.scope ? { scope: doc.scope } : {}),
    ...(doc.client_uri ? { client_uri: doc.client_uri } : {}),
  };
}

function resolveScopes(requestedScopes) {
  if (!Array.isArray(requestedScopes) || requestedScopes.length === 0) {
    return [...SUPPORTED_MCP_SCOPES];
  }
  const cleaned = requestedScopes.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return [...SUPPORTED_MCP_SCOPES];
  }
  const invalid = cleaned.filter((s) => !SUPPORTED_MCP_SCOPES.includes(s));
  if (invalid.length > 0) {
    throw new InvalidScopeError(`Unsupported scope(s): ${invalid.join(', ')}`);
  }
  return Array.from(new Set(cleaned));
}

function renderAuthorizeHtml({
  actionUrl,
  clientName,
  scopes,
  redirectUri,
  clientId,
  codeChallenge,
  state,
  resource,
  csrfToken,
  errorMessage,
  emailValue,
}) {
  let redirectHost = redirectUri;
  try {
    redirectHost = new URL(redirectUri).host;
  } catch {
    // keep raw
  }

  const scopeLabels = {
    'seyal:read': 'Read your Seyal tasks, notes, reminders, calendar, habits, focus sessions, and analytics',
    'seyal:write': 'Create, update, complete, and manage your Seyal productivity items',
    'seyal:workspaces': 'Access authorized team and enterprise workspaces',
  };

  const scopeListHtml = scopes
    .map((s) => `<li><strong>${escapeHtml(s)}</strong>: ${escapeHtml(scopeLabels[s] || s)}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize Seyal Pro MCP Access</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 16px;
      padding: 28px;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.45);
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(99, 102, 241, 0.18);
      color: #a5b4fc;
      border: 1px solid rgba(99, 102, 241, 0.35);
      margin-bottom: 12px;
    }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p.sub { font-size: 14px; color: #94a3b8; margin: 0 0 18px; line-height: 1.5; }
    .scopes {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 18px;
      font-size: 13px;
    }
    .scopes ul { margin: 8px 0 0; padding-left: 18px; color: #cbd5e1; }
    .scopes li { margin-bottom: 6px; }
    .err {
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid rgba(239, 68, 68, 0.45);
      color: #fecaca;
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 13px;
      margin-bottom: 14px;
    }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: #e2e8f0; }
    input[type="email"], input[type="password"] {
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #475569;
      background: #0f172a;
      color: #f8fafc;
      font-size: 14px;
      margin-bottom: 14px;
    }
    input:focus { outline: 2px solid #6366f1; border-color: #6366f1; }
    .actions { display: flex; gap: 10px; margin-top: 6px; }
    button {
      flex: 1;
      padding: 11px 14px;
      border-radius: 10px;
      border: none;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary { background: #6366f1; color: #ffffff; }
    .btn-primary:hover { background: #4f46e5; }
    .btn-secondary { background: #334155; color: #e2e8f0; }
    .btn-secondary:hover { background: #475569; }
    .meta { margin-top: 16px; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">Seyal Pro • OAuth 2.1 + PKCE</span>
    <h1>Connect ${escapeHtml(clientName)} to Seyal</h1>
    <p class="sub">Sign in with your Seyal Pro account to grant <strong>${escapeHtml(clientName)}</strong> (redirecting to <code>${escapeHtml(redirectHost)}</code>) secure access:</p>
    <div class="scopes">
      <strong>Requested permissions:</strong>
      <ul>${scopeListHtml}</ul>
    </div>
    ${errorMessage ? `<div class="err" role="alert">${escapeHtml(errorMessage)}</div>` : ''}
    <form method="POST" action="${escapeHtml(actionUrl)}">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="response_type" value="code" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="S256" />
      <input type="hidden" name="scope" value="${escapeHtml(scopes.join(' '))}" />
      ${state ? `<input type="hidden" name="state" value="${escapeHtml(state)}" />` : ''}
      ${resource ? `<input type="hidden" name="resource" value="${escapeHtml(resource)}" />` : ''}
      <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken)}" />

      <label for="email">Seyal Email</label>
      <input id="email" name="email" type="email" autocomplete="username" required value="${escapeHtml(emailValue || '')}" placeholder="you@example.com" />

      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required placeholder="••••••••" />

      <div class="actions">
        <button type="submit" name="action" value="deny" formnovalidate class="btn-secondary">Cancel</button>
        <button type="submit" name="action" value="approve" class="btn-primary">Sign In &amp; Authorize</button>
      </div>
    </form>
    <p class="meta">Your password and Seyal credentials are never shared with ChatGPT.</p>
  </main>
</body>
</html>`;
}

export class SeyalOAuthProvider {
  /**
   * @param {{
   *   apiClient: import('../services/seyalApiClient.js').SeyalApiClient,
   *   issuerUrl: URL,
   *   resourceServerUrl?: URL,
   *   oauthSecret?: string,
   *   stores?: {
   *     clientStore: any,
   *     codeStore: any,
   *     refreshTokenStore: any,
   *     revokedTokenStore: any,
   *   },
   * }} options
   */
  constructor(options) {
    this.apiClient = options.apiClient;
    this.issuerUrl = options.issuerUrl;
    this.resourceServerUrl = options.resourceServerUrl || new URL('/mcp', options.issuerUrl);
    this.oauthSecret = options.oauthSecret;
    this.stores = options.stores || {
      clientStore: oauthClientStore,
      codeStore: oauthCodeStore,
      refreshTokenStore: oauthRefreshTokenStore,
      revokedTokenStore: oauthRevokedTokenStore,
    };

    this._clientsStore = {
      getClient: async (clientId) => {
        if (!clientId) return undefined;
        // Optional static pre-configured clients from environment
        if (process.env.MCP_STATIC_CLIENTS_JSON) {
          try {
            const list = JSON.parse(process.env.MCP_STATIC_CLIENTS_JSON);
            const match = Array.isArray(list) ? list.find((c) => c.client_id === clientId) : null;
            if (match) return cleanClientRecord(match);
          } catch {
            // ignore malformed optional env
          }
        }
        const doc = await this.stores.clientStore.findOne({ client_id: clientId });
        return cleanClientRecord(doc);
      },

      registerClient: async (clientMetadata) => {
        const uris = clientMetadata.redirect_uris || [];
        if (uris.length === 0 || !uris.every(isAllowedRedirectUri)) {
          throw new InvalidClientMetadataError(
            'All redirect_uris must use HTTPS (or http://localhost / http://127.0.0.1 for local development).'
          );
        }
        const created = await this.stores.clientStore.create(clientMetadata);
        return cleanClientRecord(created);
      },
    };
  }

  get clientsStore() {
    return this._clientsStore;
  }

  _getSecret() {
    return this.oauthSecret || getMcpOAuthSecret();
  }

  /**
   * Handle GET (render login/consent UI) and POST (authenticate Seyal user & issue PKCE auth code).
   */
  async authorize(client, params, res) {
    const req = res.req;
    const requestedScopes = resolveScopes(params.scopes);

    if (params.resource) {
      const normalizedReqResource = normalizeResourceUrl(params.resource.href);
      const normalizedExpected = normalizeResourceUrl(this.resourceServerUrl.href);
      if (normalizedReqResource !== normalizedExpected) {
        throw new InvalidTargetError('Requested resource does not match this Seyal MCP server.');
      }
    }

    const sendForm = (statusCode, errorMessage = '', emailValue = '') => {
      const csrfToken = createAuthorizeCsrfToken(client.client_id, params.codeChallenge, this._getSecret());
      const actionUrl = req?.originalUrl?.split('?')[0] || '/authorize';
      res.status(statusCode);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'");
      res.send(
        renderAuthorizeHtml({
          actionUrl,
          clientName: client.client_name || 'ChatGPT',
          scopes: requestedScopes,
          redirectUri: params.redirectUri,
          clientId: client.client_id,
          codeChallenge: params.codeChallenge,
          state: params.state,
          resource: params.resource?.href,
          csrfToken,
          errorMessage,
          emailValue,
        })
      );
    };

    if (!req || req.method === 'GET') {
      sendForm(200);
      return;
    }

    // POST /authorize form submission
    const action = req.body?.action;
    if (action === 'deny') {
      throw new AccessDeniedError('The user declined to authorize Seyal access.');
    }

    const csrfToken = req.body?.csrf_token;
    if (!verifyAuthorizeCsrfToken(csrfToken, client.client_id, params.codeChallenge, this._getSecret())) {
      sendForm(400, 'Your authorization form expired or failed security validation. Please try again.');
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      sendForm(400, 'Please enter both your Seyal email and password.', email);
      return;
    }

    const authResult = await this.apiClient.authenticateUserCredentials(email, password);
    if (!authResult.authenticated || !authResult.user) {
      sendForm(401, authResult.message || 'Invalid email or password.', email);
      return;
    }

    const userId = String(authResult.user._id || authResult.user.id);
    const code = crypto.randomBytes(32).toString('base64url');
    const codeHash = sha256Hex(code);
    const encryptedBackendToken = encryptSecretValue(authResult.token, this._getSecret());

    await this.stores.codeStore.create({
      codeHash,
      clientId: client.client_id,
      userId,
      userEmail: authResult.user.email || email.toLowerCase(),
      userName: authResult.user.name || '',
      userPlan: authResult.user.plan || 'individual',
      userRole: authResult.user.role || 'user',
      redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge,
      scopes: requestedScopes,
      resource: params.resource ? normalizeResourceUrl(params.resource.href) : null,
      encryptedBackendToken,
      expiresAt: new Date(Date.now() + AUTH_CODE_TTL_MS),
      used: false,
    });

    const redirectUrl = new URL(params.redirectUri);
    redirectUrl.searchParams.set('code', code);
    if (params.state) {
      redirectUrl.searchParams.set('state', params.state);
    }
    res.redirect(302, redirectUrl.href);
  }

  async challengeForAuthorizationCode(client, authorizationCode) {
    const record = await this.stores.codeStore.findOne({ codeHash: sha256Hex(authorizationCode) });
    if (!record || record.clientId !== client.client_id || record.used) {
      throw new InvalidGrantError('Authorization code is invalid or has already been used.');
    }
    if (new Date(record.expiresAt) <= new Date()) {
      throw new InvalidGrantError('Authorization code has expired.');
    }
    return record.codeChallenge;
  }

  async exchangeAuthorizationCode(client, authorizationCode, _codeVerifier, redirectUri, resource) {
    const record = await this.stores.codeStore.findOne({ codeHash: sha256Hex(authorizationCode) });
    if (!record || record.clientId !== client.client_id) {
      throw new InvalidGrantError('Invalid authorization code.');
    }
    if (record.used) {
      throw new InvalidGrantError('Authorization code has already been used.');
    }
    if (new Date(record.expiresAt) <= new Date()) {
      throw new InvalidGrantError('Authorization code has expired.');
    }
    if (redirectUri && redirectUri !== record.redirectUri) {
      throw new InvalidGrantError('redirect_uri does not match the authorization request.');
    }
    if (record.resource && resource && normalizeResourceUrl(resource.href) !== record.resource) {
      throw new InvalidGrantError('resource does not match the authorization request.');
    }

    // Single-use enforcement
    await this.stores.codeStore.findByIdAndUpdate(record._id, { used: true });

    return this._issueTokenPair({
      clientId: client.client_id,
      userId: record.userId,
      userEmail: record.userEmail,
      userName: record.userName,
      userPlan: record.userPlan,
      userRole: record.userRole,
      scopes: record.scopes || [...SUPPORTED_MCP_SCOPES],
      resource: resource ? normalizeResourceUrl(resource.href) : record.resource || normalizeResourceUrl(this.resourceServerUrl.href),
      encryptedBackendToken: record.encryptedBackendToken,
    });
  }

  async exchangeRefreshToken(client, refreshToken, requestedScopes, resource) {
    const record = await this.stores.refreshTokenStore.findOne({ tokenHash: sha256Hex(refreshToken) });
    if (!record || record.clientId !== client.client_id || record.revoked) {
      throw new InvalidGrantError('Invalid or revoked refresh token.');
    }
    if (new Date(record.expiresAt) <= new Date()) {
      throw new InvalidGrantError('Refresh token has expired.');
    }

    let scopes = record.scopes || [...SUPPORTED_MCP_SCOPES];
    if (Array.isArray(requestedScopes) && requestedScopes.length > 0) {
      const invalid = requestedScopes.filter((s) => !scopes.includes(s));
      if (invalid.length > 0) {
        throw new InvalidScopeError('Requested scopes exceed original grant.');
      }
      scopes = requestedScopes;
    }

    const targetResource = resource
      ? normalizeResourceUrl(resource.href)
      : record.resource || normalizeResourceUrl(this.resourceServerUrl.href);

    if (record.resource && targetResource !== record.resource) {
      throw new InvalidGrantError('Requested resource does not match refresh token grant.');
    }

    // Rotate refresh token
    await this.stores.refreshTokenStore.findByIdAndUpdate(record._id, { revoked: true });

    return this._issueTokenPair({
      clientId: client.client_id,
      userId: record.userId,
      userEmail: record.userEmail,
      userName: record.userName,
      userPlan: record.userPlan,
      userRole: record.userRole,
      scopes,
      resource: targetResource,
      encryptedBackendToken: record.encryptedBackendToken,
    });
  }

  async _issueTokenPair({
    clientId,
    userId,
    userEmail,
    userName,
    userPlan,
    userRole,
    scopes,
    resource,
    encryptedBackendToken,
  }) {
    const { token: accessToken, expiresIn } = mintMcpAccessToken({
      userId,
      email: userEmail,
      name: userName,
      plan: userPlan,
      role: userRole,
      clientId,
      scopes,
      issuer: this.issuerUrl.href,
      resource,
      encryptedBackendToken,
      secretOverride: this._getSecret(),
    });

    const refreshToken = crypto.randomBytes(40).toString('base64url');
    await this.stores.refreshTokenStore.create({
      tokenHash: sha256Hex(refreshToken),
      clientId,
      userId,
      userEmail,
      userName,
      userPlan,
      userRole,
      scopes,
      resource,
      encryptedBackendToken,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      revoked: false,
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresIn,
      scope: scopes.join(' '),
      refresh_token: refreshToken,
    };
  }

  async verifyAccessToken(token) {
    return await verifyMcpAccessToken(token, {
      secretOverride: this._getSecret(),
      expectedIssuer: this.issuerUrl.href,
      revokedTokenStore: this.stores.revokedTokenStore,
    });
  }

  async revokeToken(client, request) {
    const { token } = request;
    if (!token) {
      throw new InvalidRequestError('Token is required for revocation.');
    }

    const refreshRecord = await this.stores.refreshTokenStore.findOne({ tokenHash: sha256Hex(token) });
    if (refreshRecord && refreshRecord.clientId === client.client_id) {
      await this.stores.refreshTokenStore.findByIdAndUpdate(refreshRecord._id, { revoked: true });
      return;
    }

    // Attempt to decode JWT access token and record its JTI as revoked
    try {
      const decoded = jwt.verify(token, this._getSecret(), { issuer: this.issuerUrl.href });
      if (decoded && decoded.jti && decoded.client_id === client.client_id) {
        const expMs = typeof decoded.exp === 'number' ? decoded.exp * 1000 : Date.now() + 3600 * 1000;
        const existing = await this.stores.revokedTokenStore.findOne({ jti: decoded.jti });
        if (!existing) {
          await this.stores.revokedTokenStore.create({
            jti: decoded.jti,
            expiresAt: new Date(expMs),
          });
        }
      }
    } catch {
      // RFC 7009: invalid/expired tokens should succeed silently on revocation
    }
  }
}

/**
 * Resolve public base/issuer URLs for the MCP server from env variables.
 */
export function resolveMcpUrls() {
  const port = process.env.PORT || 5000;
  const baseRaw =
    process.env.MCP_PUBLIC_URL ||
    process.env.MCP_ISSUER_URL ||
    `http://localhost:${port}`;
  const issuerUrl = new URL(baseRaw.replace(/\/+$/, ''));
  const resourcePath = process.env.MCP_ENDPOINT_PATH || '/mcp';
  const resourceServerUrl = new URL(
    resourcePath.startsWith('/') ? resourcePath : `/${resourcePath}`,
    issuerUrl
  );
  const resourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(resourceServerUrl);
  return { issuerUrl, resourceServerUrl, resourceMetadataUrl };
}

/**
 * Create the Express router mounting OAuth 2.1 endpoints (.well-known, /register, /authorize, /token, /revoke).
 * @param {{
 *   provider: SeyalOAuthProvider,
 *   issuerUrl: URL,
 *   resourceServerUrl: URL,
 *   disableRateLimit?: boolean,
 * }} options
 */
export function createMcpOAuthRouter({ provider, issuerUrl, resourceServerUrl, disableRateLimit = false }) {
  const router = express.Router();
  const rateLimitOpts = disableRateLimit || process.env.MCP_DISABLE_RATE_LIMIT === 'true'
    ? false
    : { validate: { xForwardedForHeader: false, trustProxy: false } };

  router.use(
    mcpAuthRouter({
      provider,
      issuerUrl,
      baseUrl: issuerUrl,
      resourceServerUrl,
      resourceName: 'Seyal Pro Productivity Platform',
      scopesSupported: SUPPORTED_MCP_SCOPES,
      authorizationOptions: { rateLimit: rateLimitOpts },
      clientRegistrationOptions: { rateLimit: rateLimitOpts },
      tokenOptions: { rateLimit: rateLimitOpts },
      revocationOptions: { rateLimit: rateLimitOpts },
    })
  );

  // Fallback root Protected Resource Metadata endpoint for clients querying without path suffix
  router.get('/.well-known/oauth-protected-resource', cors(), (_req, res) => {
    res.status(200).json({
      resource: resourceServerUrl.href,
      authorization_servers: [issuerUrl.href],
      scopes_supported: SUPPORTED_MCP_SCOPES,
      resource_name: 'Seyal Pro Productivity Platform',
    });
  });

  return router;
}
