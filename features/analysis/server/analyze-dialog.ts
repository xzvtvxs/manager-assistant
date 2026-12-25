import "server-only";
import type { PrismaClient } from "@/shared/server/generated/prisma/client";
import { AppError } from "@/shared/server/errors";
import { toLlmError, type GenerateJson } from "@/shared/server/llm";
import { buildInput, INSTRUCTIONS, PROMPT_VERSION } from "../prompts/analyze-dialog";
import { analysisSchema } from "../schemas";
import type { DialogAnalysisStatus } from "../types";
import { applySafetyRules } from "./safety";
import { restoreMessageIds, validateEvidence } from "./validate-evidence";

export interface AnalysisDeps {
  db: PrismaClient;
  generate: GenerateJson;
  model: string;
}

// Общий для всех запросов к одной базе: один диалог не анализируется дважды одновременно.
const globalStore = globalThis as typeof globalThis & { vipAssistantActiveDialogs?: WeakMap<PrismaClient, Set<string>> };
const activeByDb = (globalStore.vipAssistantActiveDialogs ??= new WeakMap());

/** Сбой анализа не бросает исключение: он сохраняется и возвращается как состояние `error`. */
export async function analyzeDialog(deps: AnalysisDeps, dialogId: string): Promise<DialogAnalysisStatus> {
  const activeDialogs = activeByDb.get(deps.db) ?? new Set<string>();
  activeByDb.set(deps.db, activeDialogs);
  if (activeDialogs.has(dialogId)) {
    throw new AppError("analysis_running", "Этот диалог уже анализируется.", 409);
  }
  activeDialogs.add(dialogId);
  try {
    return await runAnalysis(deps, dialogId);
  } finally {
    activeDialogs.delete(dialogId);
  }
}

async function runAnalysis({ db, generate, model }: AnalysisDeps, dialogId: string): Promise<DialogAnalysisStatus> {
  const dialog = await db.dialog.findUnique({
    where: { id: dialogId },
    include: { player: true, messages: { orderBy: [{ sentAt: "asc" }, { position: "asc" }] } },
  });
  if (!dialog) throw new AppError("not_found", "Диалог не найден.", 404);
  if (dialog.messages.length === 0) {
    throw new AppError("dialog_empty", "В диалоге нет сообщений, анализировать нечего.", 422);
  }
  const lastImport = await db.importRun.findFirst({ orderBy: { id: "desc" } });

  const run = await db.analysisRun.create({
    data: { dialogId, model, promptVersion: PROMPT_VERSION, inputFingerprint: dialog.inputFingerprint },
  });

  try {
    const raw = await generate({
      instructions: INSTRUCTIONS,
      input: buildInput(dialog, lastImport?.asOf ?? null),
      schema: analysisSchema,
      schemaName: "dialog_analysis",
    });
    const parsed = analysisSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("analysis_invalid", "Ответ AI не соответствует формату. Повторите анализ.", 502);
    }
    const messageIds = dialog.messages.map(({ id }) => id);
    const output = validateEvidence(restoreMessageIds(parsed.data, messageIds), new Set(messageIds));
    const playerTexts = dialog.messages.filter(({ author }) => author === "player").map(({ text }) => text);
    const { replies, steps } = applySafetyRules(output, dialog.player, playerTexts);
    const evidence = (ids: string[]) => ({ create: [...new Set(ids)].map((messageId) => ({ messageId })) });

    await db.analysisRun.update({
      where: { id: run.id },
      data: {
        status: "completed",
        finishedAt: new Date(),
        summary: output.summary,
        replyStatus: output.reply_status,
        situations: {
          create: output.situations.map(({ type, status, summary, evidence_message_ids }) => ({
            type,
            status,
            summary,
            evidence: evidence(evidence_message_ids),
          })),
        },
        replyOptions: { create: replies.map((reply, position) => ({ ...reply, position })) },
        steps: { create: steps.map((step, position) => ({ ...step, position })) },
        qualityNotes: {
          create: output.quality_notes.map(({ evidence_message_ids, ...note }) => ({
            ...note,
            evidence: evidence(evidence_message_ids),
          })),
        },
      },
    });
    return { dialogId, state: "completed", errorMessage: null };
  } catch (error) {
    if (!(error instanceof AppError)) console.error(`Анализ ${dialogId}:`, error);
    const { message } = toLlmError(error);
    await db.analysisRun.update({
      where: { id: run.id },
      data: { status: "error", errorMessage: message, finishedAt: new Date() },
    });
    return { dialogId, state: "error", errorMessage: message };
  }
}
