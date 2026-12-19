import Redis from "ioredis";
import { logger } from "./logger";

let client: Redis | null | undefined;

/** Connexion Redis réservée à la limitation de débit (tolérante aux pannes). */
export async function getRedisClientForLimit(): Promise<Redis | null> {
  if (client !== undefined) {
    return client;
  }
  const url = process.env.REDIS_URL;
  if (!url) {
    client = null;
    return null;
  }

  const instance = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 1500,
    commandTimeout: 1500,
    retryStrategy: () => null,
  });
  instance.on("error", (error) => {
    logger.warn("redis.rate_limit_error", { error: error.message });
  });

  try {
    await instance.connect();
    client = instance;
  } catch (error) {
    logger.warn("redis.rate_limit_connect_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    client = null;
  }

  return client;
}
