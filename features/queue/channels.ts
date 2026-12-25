import { CHANNEL_TITLES, CHANNELS } from "@/features/mailings/labels";
import type { QueueItem } from "./types";

/** Игроки, с которыми переписки ещё нет. */
export const NO_CHANNEL = "none";

type ChannelItem = { dialogs: Pick<QueueItem["dialogs"][number], "channel">[] };

const TITLES: Record<string, string> = { ...CHANNEL_TITLES, [NO_CHANNEL]: "Без переписки" };

const channelTitle = (channel: string) => TITLES[channel] ?? channel;

/** Каналы всех чатов игрока. В файле канал — произвольная строка, поэтому регистр и пробелы не важны. */
function channelsOf({ dialogs }: ChannelItem): string[] {
  if (dialogs.length === 0) return [NO_CHANNEL];
  return [...new Set(dialogs.map(({ channel }) => channel.trim().toLowerCase()))];
}

/** Названия каналов, в которых есть чаты с игроком. Пусто, если переписки нет. */
export const channelTitles = (item: ChannelItem) =>
  channelsOf(item)
    .filter((channel) => channel !== NO_CHANNEL)
    .map(channelTitle);

/** Ничего не выбрано — подходят все. Игрок с чатами в двух каналах подходит под оба. */
export const matchesChannels = (item: ChannelItem, selected: string[]) =>
  selected.length === 0 || channelsOf(item).some((channel) => selected.includes(channel));

/** Варианты фильтра с числом игроков. Выбранный остаётся, даже если игроков в нём уже нет: иначе его не снять. */
export function channelOptions(items: ChannelItem[], selected: string[]) {
  const counts = new Map<string, number>();
  for (const channel of items.flatMap(channelsOf)) counts.set(channel, (counts.get(channel) ?? 0) + 1);
  const known: string[] = [...CHANNELS, NO_CHANNEL];
  const extra = [...counts.keys()].filter((channel) => !known.includes(channel)).sort();
  return [...CHANNELS, ...extra, NO_CHANNEL]
    .filter((channel) => counts.has(channel) || selected.includes(channel))
    .map((channel) => ({ value: channel, label: `${channelTitle(channel)} · ${counts.get(channel) ?? 0}` }));
}
