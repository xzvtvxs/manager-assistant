import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { readEnv } from "./env";
import { PrismaClient } from "./generated/prisma/client";
import { temporaryDatabaseUrl } from "./temporary-db";

export function createDb(url: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

// В режиме разработки модули перезагружаются, а соединение должно остаться одно.
const globalStore = globalThis as typeof globalThis & { vipAssistantDb?: PrismaClient };

export function getDb(): PrismaClient {
  globalStore.vipAssistantDb ??= createDb(
    process.env.VERCEL && !process.env.DATABASE_URL ? temporaryDatabaseUrl() : readEnv().DATABASE_URL,
  );
  return globalStore.vipAssistantDb;
}
