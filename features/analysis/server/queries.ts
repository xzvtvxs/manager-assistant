import "server-only";
import type { AnalysisRun, Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import type { AnalysisState, DialogAnalysisStatus } from "../types";

export function analysisState(
  inputFingerprint: string,
  run: Pick<AnalysisRun, "status" | "inputFingerprint"> | undefined,
): AnalysisState {
  if (!run) return "not_analyzed";
  if (run.status === "completed" && run.inputFingerprint !== inputFingerprint) return "stale";
  return run.status;
}

/** После отключения питания или перезапуска запись осталась бы «в работе» навсегда. */
export async function closeInterruptedRuns(db: PrismaClient): Promise<void> {
  await db.analysisRun.updateMany({
    where: { status: "running", startedAt: { lt: new Date(performance.timeOrigin) } },
    data: { status: "error", errorMessage: "Анализ был прерван. Повторите его.", finishedAt: new Date() },
  });
}

/** ID последнего успешного анализа каждого диалога. */
export async function latestCompletedRunIds(db: PrismaClient | Prisma.TransactionClient): Promise<number[]> {
  const latest = await db.analysisRun.groupBy({ by: ["dialogId"], where: { status: "completed" }, _max: { id: true } });
  return latest.flatMap(({ _max }) => _max.id ?? []);
}

/** Состояние по последнему запуску. Диалоги без сообщений не анализируются. */
export async function getAnalysisStatuses(db: PrismaClient): Promise<DialogAnalysisStatus[]> {
  await closeInterruptedRuns(db);
  const dialogs = await db.dialog.findMany({
    where: { messages: { some: {} } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      inputFingerprint: true,
      analysisRuns: {
        orderBy: { id: "desc" },
        take: 1,
        select: { status: true, inputFingerprint: true, errorMessage: true },
      },
    },
  });
  return dialogs.map(({ id, inputFingerprint, analysisRuns: [run] }) => ({
    dialogId: id,
    state: analysisState(inputFingerprint, run),
    errorMessage: run?.errorMessage ?? null,
  }));
}
