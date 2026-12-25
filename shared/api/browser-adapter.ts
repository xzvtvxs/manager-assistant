import axios, { AxiosError, AxiosHeaders, CanceledError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";

/** Сжатые данные приложения. Сервер на Vercel получает их с каждым запросом и ничего не хранит. */
export const DATA_KEY = "vip-assistant-data";

export interface BrowserResponse {
  status: number;
  body: unknown;
  /** Новые данные. Есть только после запросов, которые могли их изменить. */
  snapshot?: string;
}

async function send(config: InternalAxiosRequestConfig, method: string) {
  const form = new FormData();
  form.set("method", method);
  form.set("path", axios.getUri(config));
  const snapshot = localStorage.getItem(DATA_KEY);
  if (snapshot) form.set("snapshot", snapshot);
  if (config.data != null) {
    // Response сам подбирает заголовок и для JSON, и для файлов.
    const body = new Response(config.data as BodyInit);
    const isForm = config.data instanceof FormData;
    form.set("contentType", isForm ? body.headers.get("content-type")! : "application/json");
    form.set("body", await body.blob());
  }

  let response: Response;
  try {
    response = await fetch("/api/browser", { method: "POST", body: form, signal: config.signal as AbortSignal | undefined });
  } catch (error) {
    if (config.signal?.aborted) throw new CanceledError();
    throw new AxiosError((error as Error).message, AxiosError.ERR_NETWORK, config);
  }

  const envelope = response.ok ? ((await response.json()) as BrowserResponse) : null;
  if (envelope?.snapshot) {
    try {
      localStorage.setItem(DATA_KEY, envelope.snapshot);
    } catch {
      const message = "В браузере закончилось место, изменение не сохранено.";
      envelope.status = 507;
      envelope.body = { error: { code: "storage_full", message } };
    }
  }
  const result = {
    data: envelope ? envelope.body : await response.json().catch(() => null),
    status: envelope?.status ?? response.status,
    statusText: "",
    headers: new AxiosHeaders(),
    config,
  };
  if (result.status >= 400) throw new AxiosError("Ошибка сервера", AxiosError.ERR_BAD_RESPONSE, config, null, result);
  return result;
}

/** Отправляет обычные запросы приложения вместе с данными из localStorage. */
export const browserAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? "get").toUpperCase();
  if (method === "GET") return send(config, method);
  // Изменения идут по одному, в том числе между вкладками: иначе последнее затёрло бы остальные.
  return await navigator.locks.request(DATA_KEY, () => send(config, method));
};
