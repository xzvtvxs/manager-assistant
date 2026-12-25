import type { MailingRecipientView } from "./types";

const cell = (value: string) => `"${value.replaceAll('"', '""')}"`;

/** Файл для сервиса рассылок. Метка порядка байтов нужна Excel, чтобы прочитать кириллицу. */
export function toCsv(recipients: Pick<MailingRecipientView, "playerId" | "channel" | "text">[]): string {
  const rows = recipients.map(({ playerId, channel, text }) => [playerId, channel, text ?? ""]);
  return `\uFEFF${[["player_id", "channel", "text"], ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
