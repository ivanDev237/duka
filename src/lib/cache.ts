import Redis from "ioredis";
import { logger } from "./logger";

let redisClient: Redis | null | undefined;

/**
 * Redis est optionnel : sans REDIS_URL ou si le serveur est indisponible,
 * toutes les opérations retombent sur un comportement sans cache.
 */
function getRedis(): Redis | null {
  if (redisClient !== undefined) {
    return redisClient;
  }
  const url = process.env.REDIS_URL;
  if (!url) {
    redisClient = null;
    return null;
  }
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 1500,
    commandTimeout: 1500,
    retryStrategy: () => null,
  });
  client.on("error", (error) => {
    logger.warn("redis.error", { error: error.message });
  });
  redisClient = client;
  return client;
}

async function readyClient(): Promise<Redis | null> {
  const client = getRedis();
  if (!client) {
    return null;
  }
  try {
    if (client.status === "wait") {
      await client.connect();
    }
    return client.status === "ready" ? client : null;
  } catch (error) {
    logger.warn("redis.connect_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = await readyClient();
  if (!client) {
    return null;
  }
  try {
    const value = await client.get(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  const client = await readyClient();
  if (!client) {
    return;
  }
  try {
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // Le cache ne doit jamais faire échouer une requête métier.
  }
}

export async function cached<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const hit = await cacheGet<T>(key);
  if (hit !== null) {
    return hit;
  }
  const value = await loader();
  await cacheSet(key, value, ttlSeconds);
  return value;
}

export async function invalidateCache(keys: string[]): Promise<void> {
  if (keys.length === 0) {
    return;
  }
  const client = await readyClient();
  if (!client) {
    return;
  }
  try {
    await client.del(...keys);
  } catch {
    // ignore
  }
}

export function dashboardCacheKey(tenantId: string): string {
  return `tenant:${tenantId}:dashboard`;
}

export async function closeRedis(): Promise<void> {
  const client = redisClient;
  redisClient = undefined;
  if (!client) {
    return;
  }
  try {
    if (client.status === "ready") {
      await client.quit();
    } else {
      client.disconnect();
    }
  } catch {
    client.disconnect();
  }
}

export async function pingRedis(): Promise<"ok" | "error" | "disabled"> {
  if (!process.env.REDIS_URL) {
    return "disabled";
  }
  const client = await readyClient();
  if (!client) {
    return "error";
  }
  try {
    await client.ping();
    return "ok";
  } catch {
    return "error";
  }
}
