import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, expect, test, vi } from "vitest";
import { toApiError } from "@/shared/api/client";
import { DEFAULT_DATABASE_URL } from "@/shared/server/database-url";
import { readEnv, requireOpenAiApiKey } from "@/shared/server/env";
import { AppError } from "@/shared/server/errors";
import { errorResponse } from "@/shared/server/http";
import { useUiStore } from "@/shared/store/ui-store";

afterEach(() => vi.restoreAllMocks());

function axiosError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("fail", undefined, config, undefined, {
    status,
    data,
    statusText: "",
    headers: {},
    config,
  });
}

test("пустые переменные окружения считаются незаданными", () => {
  const env = readEnv({ OPENAI_API_KEY: " ", DATABASE_URL: "", OPENAI_MODEL: "" });
  expect(env).toEqual({ OPENAI_MODEL: "gpt-6.2-sol", OPENAI_API_KEY: undefined, DATABASE_URL: DEFAULT_DATABASE_URL });
  expect(() => requireOpenAiApiKey(env)).toThrow(AppError);
});

test("ответ API не раскрывает подробности неожиданной ошибки", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const response = errorResponse(new Error("секретная подробность"));
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("секретная подробность");

  const known = errorResponse(new AppError("not_found", "Диалог не найден", 404));
  expect(known.status).toBe(404);
  expect(await known.json()).toEqual({ error: { code: "not_found", message: "Диалог не найден" } });
});

test("клиент приводит ошибки к одному виду", () => {
  expect(toApiError(axiosError(404, { error: { code: "not_found", message: "Нет" } }))).toMatchObject({
    code: "not_found",
    message: "Нет",
    status: 404,
  });
  expect(toApiError(axiosError(502, "<html>"))).toMatchObject({ code: "unexpected", status: 502 });
  expect(toApiError(new AxiosError("offline"))).toMatchObject({ code: "network" });
});

test("черновики ответов хранятся отдельно для каждого диалога", () => {
  const { setReplyDraft, clearReplyDraft } = useUiStore.getState();
  setReplyDraft("D1", "Первый");
  setReplyDraft("D2", "Второй");
  clearReplyDraft("D1");
  expect(useUiStore.getState().replyDrafts).toEqual({ D2: "Второй" });
});
