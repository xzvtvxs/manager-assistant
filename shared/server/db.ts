import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { BROWSER_STORAGE } from "@/shared/api/browser-storage-flag";
import { browserSession } from "./browser-session";
import { readEnv } from "./env";
import { AppError } from "./errors";
import { PrismaClient } from "./generated/prisma/client";

export function createDb(url: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

// В режиме разработки модули перезагружаются, а соединение должно остаться одно.
const globalStore = globalThis as typeof globalThis & { vipAssistantDb?: PrismaClient };

export function getDb(): PrismaClient {
  const session = browserSession.getStore();
  if (session) return session.db;
  if (BROWSER_STORAGE) {
    throw new AppError("browser_storage", "Данные хранятся в браузере. Откройте приложение в браузере.", 503);
  }
  globalStore.vipAssistantDb ??= createDb(readEnv().DATABASE_URL);
  return globalStore.vipAssistantDb;
}
