import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { ChatStats } from "./types";

/** manager: null — все чаты. */
export const statsQuery = (manager: string | null) =>
  queryOptions({
    queryKey: ["stats", manager],
    queryFn: async ({ signal }) =>
      (await api.get<ChatStats>("/stats", { params: manager ? { manager } : {}, signal })).data,
    staleTime: 0,
  });
