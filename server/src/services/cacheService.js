import { Redis } from '@upstash/redis';

// Dual-Tier Serverless Caching Layer:
// Tier 1: Upstash Redis (Stateless HTTP/REST - Ideal for AWS Lambda, Zero TCP connection leaks)
// Tier 2: In-Memory LRU Warm Cache (Fallback for local dev, offline, or transient network hiccups)

let redisClient = null;
let isRedisAvailable = false;

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

if (UPSTASH_URL && UPSTASH_TOKEN) {
  try {
    redisClient = new Redis({
      url: UPSTASH_URL,
      token: UPSTASH_TOKEN,
    });
    isRedisAvailable = true;
    console.log('[Seyal Cache] Upstash Serverless Redis initialized successfully.');
  } catch (err) {
    console.warn('[Seyal Cache] Failed to initialize Upstash Redis. Falling back to memory cache:', err.message);
    redisClient = null;
    isRedisAvailable = false;
  }
} else {
  console.log('[Seyal Cache] Running with In-Memory LRU Serverless Cache (Zero external credentials required).');
}

// In-Memory LRU Warm Cache Store
const MAX_MEMORY_ENTRIES = 1200;
const memoryStore = new Map(); // key -> { value, expiresAt }

const cleanMemoryCache = () => {
  const now = Date.now();
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.expiresAt <= now) {
      memoryStore.delete(key);
    }
  }
  // If still above threshold, evict oldest 20%
  if (memoryStore.size > MAX_MEMORY_ENTRIES) {
    const keysToDelete = Array.from(memoryStore.keys()).slice(0, Math.floor(MAX_MEMORY_ENTRIES * 0.2));
    for (const k of keysToDelete) {
      memoryStore.delete(k);
    }
  }
};

/**
 * Retrieve cached JSON value
 * @param {string} key
 * @returns {Promise<any|null>}
 */
export const getCache = async (key) => {
  if (!key) return null;

  // 1. Check in-memory warm cache first (<1ms)
  const mem = memoryStore.get(key);
  if (mem) {
    if (mem.expiresAt > Date.now()) {
      return mem.value;
    }
    memoryStore.delete(key);
  }

  // 2. Check Upstash Redis (if configured)
  if (isRedisAvailable && redisClient) {
    try {
      const data = await redisClient.get(key);
      if (data !== null && data !== undefined) {
        // Cache back into memory for immediate subsequent lookups
        memoryStore.set(key, { value: data, expiresAt: Date.now() + 30000 });
        return data;
      }
    } catch (err) {
      console.warn(`[Seyal Cache] Redis get error on key "${key}":`, err.message);
    }
  }

  return null;
};

/**
 * Set cached value with TTL
 * @param {string} key
 * @param {any} value
 * @param {number} ttlSeconds Default: 60 seconds
 */
export const setCache = async (key, value, ttlSeconds = 60) => {
  if (!key || value === undefined) return;

  const expiresAt = Date.now() + ttlSeconds * 1000;

  // 1. Set in memory cache
  if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    cleanMemoryCache();
  }
  memoryStore.set(key, { value, expiresAt });

  // 2. Set in Upstash Redis (if configured)
  if (isRedisAvailable && redisClient) {
    try {
      await redisClient.set(key, value, { ex: ttlSeconds });
    } catch (err) {
      console.warn(`[Seyal Cache] Redis set error on key "${key}":`, err.message);
    }
  }
};

/**
 * Delete a specific key from cache
 * @param {string} key
 */
export const deleteCache = async (key) => {
  if (!key) return;
  memoryStore.delete(key);

  if (isRedisAvailable && redisClient) {
    try {
      await redisClient.del(key);
    } catch (err) {
      console.warn(`[Seyal Cache] Redis del error on key "${key}":`, err.message);
    }
  }
};

/**
 * Invalidate all keys matching a wildcard pattern prefix
 * @param {string} prefix e.g. "user:123" or "team:456"
 */
export const invalidatePattern = async (prefix) => {
  if (!prefix) return;

  // Clear memory cache entries matching prefix
  for (const k of memoryStore.keys()) {
    if (k.includes(prefix)) {
      memoryStore.delete(k);
    }
  }

  // Clear from Redis (if configured)
  if (isRedisAvailable && redisClient) {
    try {
      // In Upstash REST, scan or pattern search
      const keys = await redisClient.keys(`*${prefix}*`);
      if (keys && keys.length > 0) {
        await Promise.all(keys.map((k) => redisClient.del(k)));
      }
    } catch (err) {
      // Silently ignore if pattern del is not available in free tier
    }
  }
};

/**
 * Invalidate all cached data for a specific user
 * @param {string} userId
 */
export const invalidateUserCache = async (userId) => {
  if (!userId) return;
  await invalidatePattern(`user:${userId}`);
  await invalidatePattern(`auth:me:${userId}`);
  await invalidatePattern(`analytics:${userId}`);
};

/**
 * Invalidate all cached data for a team
 * @param {string} teamId
 */
export const invalidateTeamCache = async (teamId) => {
  if (!teamId) return;
  await invalidatePattern(`team:${teamId}`);
  await invalidatePattern(`team_tasks:${teamId}`);
  await invalidatePattern(`team_analytics:${teamId}`);
};

/**
 * Invalidate all cached data for an organization
 * @param {string} orgId
 */
export const invalidateOrgCache = async (orgId) => {
  if (!orgId) return;
  await invalidatePattern(`org:${orgId}`);
};

/**
 * Express Middleware for Caching GET Endpoints
 * @param {number} ttlSeconds Time to live in seconds
 * @param {function} keyGenerator Optional custom cache key generator (req) => string
 */
export const cacheRoute = (ttlSeconds = 30, keyGenerator = null) => {
  return async (req, res, next) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const userId = req.userId || 'anon';
    const cacheKey = keyGenerator
      ? keyGenerator(req)
      : `route:${req.baseUrl || ''}${req.path}:user:${userId}:${JSON.stringify(req.query || {})}`;

    try {
      const cachedData = await getCache(cacheKey);
      if (cachedData !== null) {
        res.setHeader('X-Cache', 'HIT');
        res.setHeader('Cache-Control', `private, max-age=${ttlSeconds}`);
        return res.json(cachedData);
      }
    } catch (e) {
      // On cache check error, fail-open and proceed to database
    }

    // Intercept response to write into cache on successful finish
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      res.setHeader('X-Cache', 'MISS');
      res.setHeader('Cache-Control', `private, max-age=${ttlSeconds}`);

      // Cache 200 responses that are non-empty
      if (res.statusCode >= 200 && res.statusCode < 300 && body) {
        setCache(cacheKey, body, ttlSeconds).catch(() => {});
      }

      return originalJson(body);
    };

    next();
  };
};

export default {
  getCache,
  setCache,
  deleteCache,
  invalidatePattern,
  invalidateUserCache,
  invalidateTeamCache,
  invalidateOrgCache,
  cacheRoute,
};
