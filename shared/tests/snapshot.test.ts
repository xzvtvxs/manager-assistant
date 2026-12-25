import { afterEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/browser/route";
import type { BrowserResponse } from "@/shared/api/browser-adapter";
import { readFileSync } from "node:fs";

vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => {} }));
afterEach(() => vi.restoreAllMocks());

async function call(method: string, path: string, snapshot?: string, body?: object | FormData) {
  const form = new FormData();
  form.set("method", method);
  form.set("path", path);
  if (snapshot) form.set("snapshot", snapshot);
  if (body) {
    const packed = new Response(body instanceof FormData ? body : JSON.stringify(body));
    form.set("contentType", body instanceof FormData ? packed.headers.get("content-type")! : "application/json");
    form.set("body", await packed.blob());
  }
  const response = await POST(new Request("http://localhost/api/browser", { method: "POST", body: form }));
  return { http: response.status, ...((await response.json()) as BrowserResponse) };
}

async function importSamples() {
  const files = new FormData();
  files.set("dialogs", new File([readFileSync("public/dialogs.json")], "dialogs.json"));
  files.set("players", new File([readFileSync("public/players.csv")], "players.csv"));
  return call("POST", "/api/import", undefined, files);
}

test("данные живут только в снимке: импорт, изменение и чтение идут разными запросами", async () => {
  const imported = await importSamples();
  expect(imported.body).toMatchObject({ players: 50, dialogs: 40, messages: 166 });

  const note = await call("POST", "/api/notes", imported.snapshot, { playerId: "P1001", author: null, text: "Проверка" });
  expect(note.status).toBe(201);
  expect(JSON.stringify((await call("GET", "/api/players/P1001", note.snapshot)).body)).toContain("Проверка");
  expect(JSON.stringify((await call("GET", "/api/players/P1001", imported.snapshot)).body)).not.toContain("Проверка");

  expect((await call("GET", "/api/mailings/audience", note.snapshot)).status).toBe(200);
  // Без снимка сервер ничего не помнит.
  expect((await call("GET", "/api/health")).body).toMatchObject({ counts: { players: 0 } });
  expect((await call("GET", "/api/health", note.snapshot)).snapshot).toBeUndefined();
});

test("ошибка обработчика и неизвестный адрес доходят до приложения", async () => {
  expect((await call("POST", "/api/notes", undefined, { playerId: "" })).status).toBe(400);
  expect((await call("GET", "/api/unknown")).http).toBe(404);
  expect((await call("constructor", "/api/health")).http).toBe(404);
});

test("испорченный снимок отклоняется", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await call("GET", "/api/health", "испорчено")).http).toBe(422);
});
