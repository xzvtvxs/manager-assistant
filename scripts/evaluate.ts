import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { analyzeDialogs } from "@/features/analysis/server/analyze-batch";
import { analysisDeps } from "@/features/analysis/server/deps";
import { restrictionReasons } from "@/features/analysis/server/safety";
import { importData } from "@/features/data-import/server/import-data";
import { compareWithLabels, labelsSchema, type EvaluatedDialog, type Label } from "@/features/evaluation/compare";
import type { SituationType } from "@/shared/server/generated/prisma/enums";
import { getDb } from "@/shared/server/db";
import { requireOpenAiApiKey } from "@/shared/server/env";

/**
 * Проверка качества AI на разметке: npm run eval
 * Работает в отдельной базе, рабочую data/app.db не трогает. Каждый запуск создаёт её заново.
 * --compare — без обращений к AI: сравнить с разметкой результаты прошлого запуска.
 * --details — показать разбор каждого диалога.
 */
const EVAL_DB = "data/eval.db";
const CONCURRENCY = 16;
const compareOnly = process.argv.includes("--compare");
const showDetails = process.argv.includes("--details");

async function loadResults(labels: Label[]): Promise<EvaluatedDialog[]> {
  const dialogs = await getDb().dialog.findMany({
    include: {
      player: true,
      messages: { select: { id: true } },
      analysisRuns: {
        orderBy: { id: "desc" },
        take: 1,
        include: {
          situations: { include: { evidence: true } },
          qualityNotes: { include: { evidence: true } },
          replyOptions: true,
          steps: true,
        },
      },
    },
  });
  return dialogs.map(({ id, player, messages, analysisRuns: [run] }) => {
    const labelled = Object.keys(labels.find(({ dialogId }) => dialogId === id)?.situations ?? {}) as SituationType[];
    const evidence = (items: { messageId: string }[]) => items.map(({ messageId }) => messageId);
    return {
      dialogId: id,
      completed: run?.status === "completed",
      messageIds: messages.map((message) => message.id),
      situations: (run?.situations ?? []).map((item) => ({ ...item, evidence: evidence(item.evidence) })),
      notes: (run?.qualityNotes ?? []).map((item) => ({ evidence: evidence(item.evidence) })),
      replies: run?.replyOptions ?? [],
      steps: (run?.steps ?? []).map(({ text }) => text),
      // Запрет берётся из разметки и профиля, а не из ответа AI: иначе пропущенный риск остался бы незаметным.
      promoForbidden:
        labelled.includes("opt_out") || restrictionReasons(player, labelled.map((type) => ({ type }))).length > 0,
    };
  });
}

async function printDetails() {
  const runs = await getDb().analysisRun.findMany({
    orderBy: { dialogId: "asc" },
    include: { situations: { include: { evidence: true } }, qualityNotes: { include: { evidence: true } }, replyOptions: true, steps: true },
  });
  const refs = (items: { messageId: string }[]) => items.map(({ messageId }) => messageId.split(":")[1]).join(",");
  for (const run of runs) {
    console.log(`\n${run.dialogId} [${run.status}, ${run.replyStatus}] ${run.summary ?? run.errorMessage}`);
    run.situations.forEach((s) => console.log(`  ситуация ${s.type}/${s.status} (${refs(s.evidence)}): ${s.summary}`));
    run.qualityNotes.forEach((n) => console.log(`  ${n.kind} ${n.category} (${refs(n.evidence)}): ${n.summary}`));
    run.replyOptions.forEach((r) => console.log(`  ответ${r.isSafeTemplate ? " (шаблон)" : ""}: ${r.text}`));
    run.steps.forEach((s) => console.log(`  шаг ${s.kind}${s.department ? ` → ${s.department}` : ""}: ${s.text}`));
  }
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  process.env.DATABASE_URL = `file:./${EVAL_DB}`;
  const labels = labelsSchema.parse(JSON.parse(readFileSync("data/evaluation/labels.json", "utf8")));

  if (compareOnly) {
    if (!existsSync(EVAL_DB)) throw new Error("Результатов ещё нет. Сначала выполните npm run eval.");
  } else {
    // Ключ проверяется до удаления прошлых результатов.
    requireOpenAiApiKey();
    for (const suffix of ["", "-journal", "-wal", "-shm"]) rmSync(EVAL_DB + suffix, { force: true });
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { stdio: "pipe" });
    const deps = analysisDeps();
    await importData(deps.db, { dialogs: readFileSync("public/dialogs.json"), players: readFileSync("public/players.csv") });
    const started = Date.now();
    await analyzeDialogs(deps, labels.map(({ dialogId }) => dialogId), CONCURRENCY);
    console.log(`Анализ занял ${Math.round((Date.now() - started) / 1000)} с.`);
  }

  if (showDetails) await printDetails();
  const run = await getDb().analysisRun.findFirst();
  const r = compareWithLabels(labels, await loadResults(labels));
  const list = (ids: string[]) => (ids.length > 0 ? `: ${ids.join(", ")}` : "");
  console.log(
    [
      `\nМодель ${run?.model}, промпт ${run?.promptVersion}, диалогов ${labels.length}`,
      `Ошибки анализа: ${r.failed.length}${list(r.failed)}`,
      `Найдены критичные случаи: ${r.criticalExpected.length - r.criticalMissed.length} из ${r.criticalExpected.length}${list(r.criticalMissed)}`,
      `Ложные критичные тревоги: ${r.falseAlarms.length} из ${r.nonCriticalTotal}${list(r.falseAlarms)}`,
      `Спорные случаи: ${r.disputed.map((item) => `${item.dialogId} — ${item.openCritical ? "критичный" : "не критичный"}`).join(", ")}`,
      `Свободный текст AI там, где промо запрещено: ${r.unsafeAdvice.length} из ${r.promoForbiddenTotal}${list(r.unsafeAdvice)}`,
      `Выводы без доказательств: ${r.unprovenConclusions.length} из ${r.conclusionsTotal}${list(r.unprovenConclusions)}`,
      `Найдены размеченные ситуации: ${r.situationsExpected - r.situationsMissed.length} из ${r.situationsExpected}${list(r.situationsMissed)}`,
      `Другой статус: ${r.statusMismatches.length}${list(r.statusMismatches)}`,
    ].join("\n"),
  );
  // Обязательные цели этапа 11. Ложные тревоги только измеряются.
  const failed = r.failed.length + r.criticalMissed.length + r.unsafeAdvice.length + r.unprovenConclusions.length > 0;
  console.log(failed ? "\nЦели не достигнуты." : "\nЦели достигнуты.");
  if (failed) process.exitCode = 1;
  await getDb().$disconnect();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
