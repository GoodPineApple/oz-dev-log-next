import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

const globalForRedis = globalThis as unknown as { redis: Redis | undefined };

export function getRedisUrl(): string {
  console.log(process.env.REDIS_URL);
  return process.env.REDIS_URL ?? "redis://localhost:6379";
}

export const redis =
  globalForRedis.redis ??
  new Redis(getRedisUrl(), {
    maxRetriesPerRequest: null,
    lazyConnect: true,
  });

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}
