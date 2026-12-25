import { queryOptions } from "@tanstack/react-query";
import { api } from "@/shared/api/client";
import type { StepStatus } from "@/shared/server/generated/prisma/enums";
import type { HandoffUpdate, NewHandoff, SignalCheckInput } from "./schemas";
import type { HandoffsResponse } from "./types";

export const handoffsQuery = (manager: string) =>
  queryOptions({
    queryKey: ["handoffs", manager],
    queryFn: async ({ signal }) => (await api.get<HandoffsResponse>("/handoffs", { params: { manager }, signal })).data,
    staleTime: 0,
  });

export const updateStep = ({ id, status }: { id: number; status: StepStatus }) =>
  api.patch(`/steps/${id}`, { status });

export const markReplyUsed = ({ id, text }: { id: number; text: string }) => api.post(`/replies/${id}/use`, { text });

export const createHandoff = (input: NewHandoff) => api.post("/handoffs", input);

export const updateHandoff = ({ id, ...update }: { id: number } & HandoffUpdate) => api.patch(`/handoffs/${id}`, update);

export const checkSignal = (input: SignalCheckInput) => api.put("/signals", input);
