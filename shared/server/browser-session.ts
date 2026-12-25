import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient } from "./generated/prisma/client";

/** Запрос, данные которого пришли из браузера. */
export interface BrowserSession {
  db: PrismaClient;
  /** Фоновая работа, которую нужно дождаться: после ответа база удаляется. */
  background: Promise<void>[];
}

export const browserSession = new AsyncLocalStorage<BrowserSession>();
