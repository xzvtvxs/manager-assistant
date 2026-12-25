import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { ReviewInput } from "./schemas";
import type { TeamOverview } from "./types";

export const teamQuery = queryOptions({
  queryKey: ["team"],
  queryFn: async ({ signal }) => (await api.get<TeamOverview>("/team", { signal })).data,
  staleTime: 0,
});

export const saveReview = ({ noteId, ...input }: ReviewInput & { noteId: number }) =>
  api.put(`/reviews/${noteId}`, input);
