import { NextRequest } from "next/server";
import type { BrowserResponse } from "@/shared/api/browser-adapter";
import { AppError } from "@/shared/server/errors";
import { errorResponse } from "@/shared/server/http";
import { withSnapshot } from "@/shared/server/snapshot";
import * as aliases from "../aliases/route";
import * as analysis from "../analysis/route";
import * as analysisDialogId from "../analysis/[dialogId]/route";
import * as analysisDialogIdReplies from "../analysis/[dialogId]/replies/route";
import * as contacts from "../contacts/route";
import * as handoffs from "../handoffs/route";
import * as handoffsHandoffId from "../handoffs/[handoffId]/route";
import * as health from "../health/route";
import * as importFiles from "../import/route";
import * as mailings from "../mailings/route";
import * as mailingsMailingId from "../mailings/[mailingId]/route";
import * as mailingsMailingIdSend from "../mailings/[mailingId]/send/route";
import * as mailingsAudience from "../mailings/audience/route";
import * as messages from "../messages/route";
import * as messagesMessageId from "../messages/[messageId]/route";
import * as notes from "../notes/route";
import * as notesNoteId from "../notes/[noteId]/route";
import * as playersPlayerId from "../players/[playerId]/route";
import * as playersPlayerIdAlias from "../players/[playerId]/alias/route";
import * as playersPlayerIdHistory from "../players/[playerId]/history/route";
import * as queue from "../queue/route";
import * as reminders from "../reminders/route";
import * as remindersReminderId from "../reminders/[reminderId]/route";
import * as repliesReplyIdRefine from "../replies/[replyId]/refine/route";
import * as repliesReplyIdRegenerate from "../replies/[replyId]/regenerate/route";
import * as repliesReplyIdUse from "../replies/[replyId]/use/route";
import * as reviewsNoteId from "../reviews/[noteId]/route";
import * as signals from "../signals/route";
import * as stats from "../stats/route";
import * as stepsStepId from "../steps/[stepId]/route";
import * as team from "../team/route";
import * as translations from "../translations/route";

/** Предел в секундах: сюда приходит и анализ. */
export const maxDuration = 300;

/** Все адреса API. Точный адрес стоит раньше адреса с параметром. */
const ROUTES: Record<string, object> = {
  "aliases": aliases,
  "analysis": analysis,
  "analysis/[dialogId]": analysisDialogId,
  "analysis/[dialogId]/replies": analysisDialogIdReplies,
  "contacts": contacts,
  "handoffs": handoffs,
  "handoffs/[handoffId]": handoffsHandoffId,
  "health": health,
  "import": importFiles,
  "mailings": mailings,
  "mailings/audience": mailingsAudience,
  "mailings/[mailingId]": mailingsMailingId,
  "mailings/[mailingId]/send": mailingsMailingIdSend,
  "messages": messages,
  "messages/[messageId]": messagesMessageId,
  "notes": notes,
  "notes/[noteId]": notesNoteId,
  "players/[playerId]": playersPlayerId,
  "players/[playerId]/alias": playersPlayerIdAlias,
  "players/[playerId]/history": playersPlayerIdHistory,
  "queue": queue,
  "reminders": reminders,
  "reminders/[reminderId]": remindersReminderId,
  "replies/[replyId]/refine": repliesReplyIdRefine,
  "replies/[replyId]/regenerate": repliesReplyIdRegenerate,
  "replies/[replyId]/use": repliesReplyIdUse,
  "reviews/[noteId]": reviewsNoteId,
  "signals": signals,
  "stats": stats,
  "steps/[stepId]": stepsStepId,
  "team": team,
  "translations": translations,
};

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

function findHandler(path: string, method: string) {
  const parts = path.replace(/^\/api\//, "").split("/");
  for (const [pattern, handlers] of Object.entries(ROUTES)) {
    const names = pattern.split("/");
    const isMatch = names.length === parts.length && names.every((name, i) => name.startsWith("[") || name === parts[i]);
    if (!isMatch) continue;
    const handler = (handlers as Record<string, Handler | undefined>)[method];
    if (!/^(GET|POST|PUT|PATCH|DELETE)$/.test(method) || !handler) continue;
    const params = names.flatMap((name, i) => (name.startsWith("[") ? [[name.slice(1, -1), decodeURIComponent(parts[i])]] : []));
    return { handler, params: Object.fromEntries(params) as Record<string, string> };
  }
  throw new AppError("not_found", "Адрес не найден.", 404);
}

/** Принимает обычный запрос приложения вместе с данными из браузера и возвращает ответ и новые данные. */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const text = (name: string) => {
      const value = form.get(name);
      return typeof value === "string" ? value : null;
    };
    const method = text("method") ?? "GET";
    const url = new URL(text("path") ?? "/", request.url);
    const { handler, params } = findHandler(url.pathname, method);
    const contentType = text("contentType");
    const inner = new NextRequest(url, {
      method,
      headers: contentType ? { "Content-Type": contentType } : {},
      body: method === "GET" ? null : form.get("body"),
    });

    const { result, snapshot } = await withSnapshot(text("snapshot"), async () => {
      const response = await handler(inner, { params: Promise.resolve(params) });
      const body = await response.text();
      return { status: response.status, body: body ? (JSON.parse(body) as unknown) : null };
    });
    const answer: BrowserResponse = method === "GET" ? result : { ...result, snapshot };
    return Response.json(answer);
  } catch (error) {
    return errorResponse(error);
  }
}
