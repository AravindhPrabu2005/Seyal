import mongoose from 'mongoose';
import { CollectionStore } from '../../storage/dataStore.js';

const mcpOAuthClientSchema = new mongoose.Schema(
  {
    client_id: { type: String, required: true, unique: true, index: true },
    client_secret: { type: String, default: undefined },
    client_secret_expires_at: { type: Number, default: undefined },
    client_id_issued_at: { type: Number, default: undefined },
    redirect_uris: { type: [String], required: true },
    grant_types: { type: [String], default: ['authorization_code', 'refresh_token'] },
    response_types: { type: [String], default: ['code'] },
    token_endpoint_auth_method: { type: String, default: 'none' },
    client_name: { type: String, default: 'MCP Client' },
    scope: { type: String, default: undefined },
    client_uri: { type: String, default: undefined },
  },
  { timestamps: true }
);

const mcpOAuthCodeSchema = new mongoose.Schema(
  {
    codeHash: { type: String, required: true, unique: true, index: true },
    clientId: { type: String, required: true },
    userId: { type: String, required: true },
    userEmail: { type: String, default: '' },
    userName: { type: String, default: '' },
    userPlan: { type: String, default: 'individual' },
    userRole: { type: String, default: 'user' },
    redirectUri: { type: String, required: true },
    codeChallenge: { type: String, required: true },
    scopes: { type: [String], default: [] },
    resource: { type: String, default: null },
    encryptedBackendToken: { type: String, default: null },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    used: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const mcpOAuthRefreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    clientId: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, default: '' },
    userName: { type: String, default: '' },
    userPlan: { type: String, default: 'individual' },
    userRole: { type: String, default: 'user' },
    scopes: { type: [String], default: [] },
    resource: { type: String, default: null },
    encryptedBackendToken: { type: String, default: null },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const mcpRevokedTokenSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);

const McpOAuthClient =
  mongoose.models.McpOAuthClient || mongoose.model('McpOAuthClient', mcpOAuthClientSchema);
const McpOAuthCode =
  mongoose.models.McpOAuthCode || mongoose.model('McpOAuthCode', mcpOAuthCodeSchema);
const McpOAuthRefreshToken =
  mongoose.models.McpOAuthRefreshToken || mongoose.model('McpOAuthRefreshToken', mcpOAuthRefreshTokenSchema);
const McpRevokedToken =
  mongoose.models.McpRevokedToken || mongoose.model('McpRevokedToken', mcpRevokedTokenSchema);

export const oauthClientStore = new CollectionStore('mcpOAuthClients', McpOAuthClient);
export const oauthCodeStore = new CollectionStore('mcpOAuthCodes', McpOAuthCode);
export const oauthRefreshTokenStore = new CollectionStore('mcpOAuthRefreshTokens', McpOAuthRefreshToken);
export const oauthRevokedTokenStore = new CollectionStore('mcpRevokedTokens', McpRevokedToken);

/**
 * Create an isolated in-memory OAuth store bundle (used in automated tests).
 */
export function createInMemoryOAuthStores() {
  const makeMapStore = () => {
    const items = new Map();
    let seq = 1;
    return {
      async findOne(query) {
        for (const val of items.values()) {
          if (Object.entries(query).every(([k, v]) => val[k] === v)) {
            return { ...val };
          }
        }
        return null;
      },
      async findById(id) {
        const v = items.get(String(id));
        return v ? { ...v } : null;
      },
      async create(doc) {
        const _id = `mem_${seq++}`;
        const saved = { _id, ...doc, createdAt: new Date(), updatedAt: new Date() };
        items.set(_id, saved);
        return { ...saved };
      },
      async findByIdAndUpdate(id, updates) {
        const existing = items.get(String(id));
        if (!existing) return null;
        const updated = { ...existing, ...updates, updatedAt: new Date() };
        items.set(String(id), updated);
        return { ...updated };
      },
      async findByIdAndDelete(id) {
        const existing = items.get(String(id));
        if (!existing) return null;
        items.delete(String(id));
        return { ...existing };
      },
      async deleteMany(query) {
        let deletedCount = 0;
        for (const [k, val] of items.entries()) {
          if (Object.entries(query).every(([qk, qv]) => val[qk] === qv)) {
            items.delete(k);
            deletedCount++;
          }
        }
        return { deletedCount };
      },
    };
  };

  return {
    clientStore: makeMapStore(),
    codeStore: makeMapStore(),
    refreshTokenStore: makeMapStore(),
    revokedTokenStore: makeMapStore(),
  };
}
