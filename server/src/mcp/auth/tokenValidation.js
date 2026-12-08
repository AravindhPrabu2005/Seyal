import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { InvalidTokenError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import { AuthenticationError } from '../utils/errors.js';
import { oauthRevokedTokenStore } from './store.js';

// Runtime-generated ephemeral fallback secret for non-production environments when env vars are unset.
// Never uses a static hardcoded secret string in source code.
let ephemeralDevSecret = null;

/**
 * Resolve the OAuth signing/encryption secret for MCP tokens.
 * In production, MCP_OAUTH_SECRET (or JWT_SECRET) MUST be configured via environment variables.
 * @returns {string}
 */
export function getMcpOAuthSecret() {
  const configured = process.env.MCP_OAUTH_SECRET || process.env.JWT_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('MCP_OAUTH_SECRET (or JWT_SECRET) environment variable must be configured in production.');
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

/**
 * Resolve the Seyal backend JWT secret if shared with the backend service.
 * Returns null if not configured (standalone mode will use encrypted backend tokens instead).
 * @returns {string|null}
 */
export function getSharedSeyalJwtSecret() {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.trim()) {
    return configured.trim();
  }
  return null;
}

/**
 * SHA-256 hex digest for hashing opaque codes, refresh tokens, and CSRF tokens.
 * @param {string} value
 * @returns {string}
 */
export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/**
 * Derive a 32-byte AES-256 key from the MCP OAuth secret.
 * @param {string} [secretOverride]
 * @returns {Buffer}
 */
function deriveAesKey(secretOverride) {
  const secret = secretOverride || getMcpOAuthSecret();
  return crypto.createHash('sha256').update(`seyal-mcp-aes-v1:${secret}`).digest();
}

/**
 * Encrypt sensitive backend session tokens at rest / in sealed server claims using AES-256-GCM.
 * Never returned to ChatGPT.
 * @param {string} plaintext
 * @param {string} [secretOverride]
 * @returns {string}
 */
export function encryptSecretValue(plaintext, secretOverride) {
  if (!plaintext) return '';
  const key = deriveAesKey(secretOverride);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

/**
 * Decrypt an AES-256-GCM sealed value.
 * @param {string} sealed
 * @param {string} [secretOverride]
 * @returns {string|null}
 */
export function decryptSecretValue(sealed, secretOverride) {
  if (!sealed || typeof sealed !== 'string') return null;
  try {
    const parts = sealed.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const key = deriveAesKey(secretOverride);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Sign a short-lived CSRF token for the OAuth /authorize login form.
 * @param {string} clientId
 * @param {string} codeChallenge
 * @param {string} [secretOverride]
 */
export function createAuthorizeCsrfToken(clientId, codeChallenge, secretOverride) {
  const secret = secretOverride || getMcpOAuthSecret();
  return jwt.sign(
    {
      token_use: 'mcp_authorize_csrf',
      clientId,
      challengeHash: sha256Hex(codeChallenge),
      nonce: crypto.randomBytes(12).toString('hex'),
    },
    secret,
    { expiresIn: '15m' }
  );
}

/**
 * Verify the OAuth /authorize form CSRF token.
 * @param {string} token
 * @param {string} clientId
 * @param {string} codeChallenge
 * @param {string} [secretOverride]
 */
export function verifyAuthorizeCsrfToken(token, clientId, codeChallenge, secretOverride) {
  if (!token || typeof token !== 'string') return false;
  try {
    const secret = secretOverride || getMcpOAuthSecret();
    const decoded = jwt.verify(token, secret);
    return (
      decoded.token_use === 'mcp_authorize_csrf' &&
      decoded.clientId === clientId &&
      decoded.challengeHash === sha256Hex(codeChallenge)
    );
  } catch {
    return false;
  }
}

/**
 * Mint an OAuth 2.1 MCP access token (JWT) bound to a specific Seyal user and OAuth client.
 * @param {{
 *   userId: string,
 *   email: string,
 *   name?: string,
 *   plan?: string,
 *   role?: string,
 *   clientId: string,
 *   scopes: string[],
 *   issuer: string,
 *   resource?: string,
 *   encryptedBackendToken?: string|null,
 *   expiresInSeconds?: number,
 *   secretOverride?: string,
 * }} params
 */
export function mintMcpAccessToken(params) {
  const secret = params.secretOverride || getMcpOAuthSecret();
  const expiresInSeconds = params.expiresInSeconds || Number(process.env.MCP_ACCESS_TOKEN_TTL_SECONDS) || 3600;
  const jti = crypto.randomUUID();
  const payload = {
    token_use: 'mcp_access',
    jti,
    sub: String(params.userId),
    email: params.email || '',
    name: params.name || '',
    plan: params.plan || 'individual',
    role: params.role || 'user',
    client_id: params.clientId,
    scope: (params.scopes || []).join(' '),
    ...(params.resource ? { aud: params.resource } : {}),
    ...(params.encryptedBackendToken ? { sbt: params.encryptedBackendToken } : {}),
  };

  const token = jwt.sign(payload, secret, {
    expiresIn: expiresInSeconds,
    issuer: params.issuer,
  });

  return { token, jti, expiresIn: expiresInSeconds };
}

/**
 * Mint a short-lived (60s) internal Seyal backend JWT for calling existing /api/* routes
 * on behalf of the authenticated Seyal user.
 * @param {string} userId
 * @returns {string|null}
 */
export function mintInternalSeyalJwt(userId) {
  const seyalSecret = getSharedSeyalJwtSecret();
  if (!seyalSecret || !userId) return null;
  return jwt.sign({ id: String(userId), mcp: true }, seyalSecret, { expiresIn: '60s' });
}

/**
 * Verify an incoming MCP Bearer access token and return SDK-compatible AuthInfo.
 * Checks signature, expiration, token_use, issuer (if configured), and revocation list.
 * @param {string} token
 * @param {{
 *   secretOverride?: string,
 *   expectedIssuer?: string,
 *   revokedTokenStore?: typeof oauthRevokedTokenStore,
 * }} [options]
 * @returns {Promise<import('@modelcontextprotocol/sdk/server/auth/types.js').AuthInfo>}
 */
export async function verifyMcpAccessToken(token, options = {}) {
  if (!token || typeof token !== 'string') {
    throw new InvalidTokenError('Missing MCP access token.');
  }

  const secret = options.secretOverride || getMcpOAuthSecret();
  let decoded;
  try {
    const verifyOpts = {};
    if (options.expectedIssuer) {
      verifyOpts.issuer = options.expectedIssuer;
    }
    decoded = jwt.verify(token, secret, verifyOpts);
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      throw new InvalidTokenError('MCP access token has expired.');
    }
    throw new InvalidTokenError('Invalid MCP access token.');
  }

  if (!decoded || typeof decoded !== 'object' || decoded.token_use !== 'mcp_access' || !decoded.sub) {
    throw new InvalidTokenError('Token is not a valid Seyal MCP access token.');
  }

  const revokedStore = options.revokedTokenStore || oauthRevokedTokenStore;
  if (decoded.jti && revokedStore) {
    const revoked = await revokedStore.findOne({ jti: decoded.jti });
    if (revoked) {
      throw new InvalidTokenError('MCP access token has been revoked.');
    }
  }

  const scopes = typeof decoded.scope === 'string' && decoded.scope.trim()
    ? decoded.scope.trim().split(/\s+/)
    : [];

  return {
    token,
    clientId: String(decoded.client_id || ''),
    scopes,
    expiresAt: typeof decoded.exp === 'number' ? decoded.exp : undefined,
    resource: typeof decoded.aud === 'string' ? new URL(decoded.aud) : undefined,
    extra: {
      jti: decoded.jti,
      userId: String(decoded.sub),
      email: decoded.email || '',
      name: decoded.name || '',
      plan: decoded.plan || 'individual',
      role: decoded.role || 'user',
      encryptedBackendToken: decoded.sbt || null,
    },
  };
}

/**
 * Extract the authenticated Seyal user context from an MCP tool handler's `extra` object.
 * Never trusts user IDs supplied by tool parameters.
 * @param {any} extra
 * @param {string} [requiredScope]
 */
export function extractAuthenticatedUser(extra, requiredScope = undefined) {
  const authInfo = extra?.authInfo;
  if (!authInfo || !authInfo.extra || !authInfo.extra.userId) {
    throw new AuthenticationError('Authenticated Seyal user context is missing.');
  }

  if (typeof authInfo.expiresAt === 'number' && authInfo.expiresAt < Math.floor(Date.now() / 1000)) {
    throw new AuthenticationError('MCP access token has expired.');
  }

  if (requiredScope && Array.isArray(authInfo.scopes) && authInfo.scopes.length > 0) {
    if (!authInfo.scopes.includes(requiredScope)) {
      throw new AuthenticationError(`Missing required OAuth scope: ${requiredScope}`);
    }
  }

  return {
    userId: String(authInfo.extra.userId),
    email: String(authInfo.extra.email || ''),
    name: String(authInfo.extra.name || ''),
    plan: String(authInfo.extra.plan || 'individual'),
    role: String(authInfo.extra.role || 'user'),
    scopes: Array.isArray(authInfo.scopes) ? authInfo.scopes : [],
    encryptedBackendToken: authInfo.extra.encryptedBackendToken || null,
  };
}
