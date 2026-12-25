import { api } from "@/shared/api/client";
import type { HandoffStatus, StepStatus } from "@/shared/server/generated/prisma/enums";
import type { NewHandoff, SignalCheckInput } from "./schemas";

export const updateStep = ({ id, status }: { id: number; status: StepStatus }) =>
  api.patch(`/steps/${id}`, { status });

export const markReplyUsed = ({ id, text }: { id: number; text: string }) => api.post(`/replies/${id}/use`, { text });

export const createHandoff = (input: NewHandoff) => api.post("/handoffs", input);

export const updateHandoff = ({ id, status }: { id: number; status: HandoffStatus }) =>
  api.patch(`/handoffs/${id}`, { status });

export const checkSignal = (input: SignalCheckInput) => api.put("/signals", input);
