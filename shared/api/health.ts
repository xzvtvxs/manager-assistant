import { queryOptions } from "@tanstack/react-query";
import { api } from "./client";
import type { HealthResponse } from "./types";

export const healthQuery = queryOptions({
  queryKey: ["health"],
  queryFn: async ({ signal }) => (await api.get<HealthResponse>("/health", { signal })).data,
});
