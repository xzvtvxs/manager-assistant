import { useState } from "react";
import { playerName, useAliases } from "@/features/aliases/api";
import { PlayerName } from "@/features/aliases/components/player-name";
import { RESTRICTION_TITLES } from "@/features/analysis/criteria";
import type { MailingChannel } from "@/shared/server/generated/prisma/enums";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { Hint } from "@/shared/ui/hint";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Select, toOptions } from "@/shared/ui/select";
import { CHANNEL_TITLES, CHANNELS } from "../labels";
import type { AudiencePlayer } from "../types";
import styles from "./mailing.module.css";

type Recipients = Record<string, MailingChannel>;

/** none — канал игрока неизвестен. */
type ChannelFilter = MailingChannel | "none";

const FILTER_TITLES: Record<ChannelFilter, string> = { ...CHANNEL_TITLES, none: "Канал не указан" };

const CHANNEL_OPTIONS = toOptions(CHANNEL_TITLES);

type ProfileField = "brand" | "language" | "status";

const PROFILE_FIELDS: { field: ProfileField; title: string }[] = [
  { field: "brand", title: "Бренд" },
  { field: "language", title: "Язык" },
  { field: "status", title: "Статус" },
];

interface Props {
  players: AudiencePlayer[];
  manager: string | null;
  recipients: Recipients;
  disabled: boolean;
  onChange: (recipients: Recipients) => void;
}

/** Фильтры меняют только показанный список. Выбранные игроки остаются выбранными. */
export function RecipientPicker({ players, manager, recipients, disabled, onChange }: Props) {
  const [channels, setChannels] = useState<ChannelFilter[]>([]);
  const [profile, setProfile] = useState<Record<ProfileField, string>>({ brand: "", language: "", status: "" });
  const [onlyNeedsContact, setOnlyNeedsContact] = useState(false);

  const aliases = useAliases();

  const channelOf = ({ playerId, channel }: AudiencePlayer) => recipients[playerId] ?? channel;
  const isSelected = ({ playerId }: AudiencePlayer) => Object.hasOwn(recipients, playerId);

  const own = players.filter(({ managers }) => !manager || managers.includes(manager));
  const forbidden = own.filter(({ isForbidden }) => isForbidden);
  const available = own.filter(
    (player) =>
      !player.isForbidden &&
      (!onlyNeedsContact || player.needsContact) &&
      PROFILE_FIELDS.every(({ field }) => !profile[field] || player[field] === profile[field]),
  );
  const shown = available.filter(
    (player) => channels.length === 0 || channels.includes(channelOf(player) ?? "none"),
  );
  const selectable = shown.filter((player) => channelOf(player) !== null);
  const selectedCount = Object.keys(recipients).length;
  const hiddenCount = selectedCount - shown.filter(isSelected).length;

  const withoutPlayers = (list: AudiencePlayer[]) => {
    const removed = new Set(list.map(({ playerId }) => playerId));
    return Object.fromEntries(Object.entries(recipients).filter(([playerId]) => !removed.has(playerId)));
  };

  return (
    <div className={styles.picker}>
      <SegmentedControl
        label="Каналы"
        options={([...CHANNELS, "none"] as ChannelFilter[]).map((channel) => ({
          value: channel,
          label: `${FILTER_TITLES[channel]} · ${available.filter((player) => (channelOf(player) ?? "none") === channel).length}`,
          hint:
            channel === "none"
              ? "Игроки без переписки. Чтобы добавить такого игрока, выберите ему канал в списке."
              : "Показать игроков этого канала. Можно выбрать несколько каналов.",
        }))}
        selected={channels}
        onToggle={(channel) =>
          setChannels(channels.includes(channel) ? channels.filter((item) => item !== channel) : [...channels, channel])
        }
      />
      <div className={styles.filters}>
        {PROFILE_FIELDS.map(({ field, title }) => (
          <Select
            key={field}
            label={title}
            options={[
              { value: "", label: "Все" },
              ...[...new Set(players.flatMap((player) => player[field] ?? []))]
                .sort()
                .map((option) => ({ value: option, label: option })),
            ]}
            value={profile[field]}
            onChange={(option) => setProfile({ ...profile, [field]: option })}
          />
        ))}
        <Checkbox checked={onlyNeedsContact} hint="Игроки, с которыми на этой неделе не было ни контакта, ни попытки." onChange={setOnlyNeedsContact}>
          Нет контакта на этой неделе
        </Checkbox>
      </div>

      <div className={styles.actions}>
        <Button
          disabled={disabled || selectable.every(isSelected)}
          onClick={() =>
            onChange({
              ...recipients,
              ...Object.fromEntries(selectable.map((player) => [player.playerId, channelOf(player)!])),
            })
          }
        >
          Выбрать показанных · {selectable.length}
        </Button>
        <Button disabled={disabled || !shown.some(isSelected)} onClick={() => onChange(withoutPlayers(shown))}>
          Снять с показанных
        </Button>
        <span role="status">
          Выбрано: <strong>{selectedCount}</strong>
          {hiddenCount > 0 && `, из них не видно из-за фильтров: ${hiddenCount}`}
        </span>
      </div>

      {shown.length > 0 ? (
        <ul className={styles.players} aria-label="Получатели">
          {shown.map((player) => (
            <li key={player.playerId}>
              <Checkbox
                checked={isSelected(player)}
                disabled={disabled || channelOf(player) === null}
                onChange={(isChecked) =>
                  onChange(
                    isChecked ? { ...recipients, [player.playerId]: channelOf(player)! } : withoutPlayers([player]),
                  )
                }
              >
                <strong><PlayerName playerId={player.playerId} /></strong>
              </Checkbox>
              <span className={styles.muted}>
                {[player.brand, player.language, player.status].filter(Boolean).join(" · ")}
              </span>
              <Warnings player={player} />
              <Select
                className={styles.channel}
                label={`Канал для ${playerName(aliases, player.playerId)}`}
                hideLabel
                options={CHANNEL_OPTIONS}
                value={channelOf(player)}
                placeholder="Выберите канал"
                disabled={disabled}
                onChange={(channel) => onChange({ ...recipients, [player.playerId]: channel })}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>По этим фильтрам игроков нет.</p>
      )}
      {forbidden.length > 0 && (
        <p className={styles.muted}>
          <Hint text="Игрок сам закрыл себе доступ к услугам. Добавить его в рассылку нельзя.">
            Не получат, самоисключение:
          </Hint>{" "}
          {forbidden.map(({ playerId }) => playerName(aliases, playerId)).join(", ")}
        </p>
      )}
    </div>
  );
}

/** Рассылку не запрещает: решение остаётся за менеджером. */
function Warnings({ player: { restrictions, hasOptedOut } }: { player: AudiencePlayer }) {
  const warnings = [
    ...restrictions.map((reason) => RESTRICTION_TITLES[reason]),
    ...(hasOptedOut ? ["просил не присылать рассылки"] : []),
  ];
  if (warnings.length === 0) return null;
  return (
    <Hint text={`Обратите внимание: ${warnings.join("; ")}. Рассылку это не запрещает.`}>
      <Badge tone="medium">Проверьте</Badge>
    </Hint>
  );
}
