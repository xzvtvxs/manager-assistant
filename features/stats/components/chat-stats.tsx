import { REPLY_STATUS_TITLES, SITUATION_TITLES } from "@/features/analysis/criteria";
import { REPLY_STATUS_HINTS, situationHint } from "@/features/analysis/hints";
import { cn } from "@/shared/lib/cn";
import { formatDuration } from "@/shared/lib/format-duration";
import { Card } from "@/shared/ui/card";
import { Hint } from "@/shared/ui/hint";
import type { ChatState, ChatStats as Stats } from "../types";
import { ActivityChart } from "./activity-chart";
import { BarTable } from "./bar-table";
import { StatTile } from "./stat-tile";
import styles from "./stats.module.css";

const STATE_TITLES: Record<ChatState, string> = { ...REPLY_STATUS_TITLES, not_analyzed: "Нет анализа" };
const STATE_HINTS: Record<ChatState, string> = {
  ...REPLY_STATUS_HINTS,
  not_analyzed: "AI ещё не читал эти чаты.",
};
const STATE_ORDER: ChatState[] = ["needs_reply", "needs_follow_up", "no_action", "not_analyzed"];

export function ChatStats({ stats }: { stats: Stats }) {
  const { chats, players, messages, states, criticalChats, medianResponseMinutes, days, channels, situations } = stats;
  const analyzed = chats - states.not_analyzed;
  const ofAnalyzed = `из ${analyzed} разобранных`;

  return (
    <div className={styles.dashboard} data-tour="stats">
      <dl className={styles.tiles}>
        <StatTile title="Чаты" hint="Сколько всего чатов, где есть хотя бы одно сообщение." value={chats}>
          Игроков: {players}
        </StatTile>
        <StatTile title="Сообщения" hint="Сколько всего сообщений написали игроки и менеджеры." value={messages.player + messages.manager}>
          От игроков {messages.player}, от менеджеров {messages.manager}
        </StatTile>
        <StatTile
          title="Нужен ответ"
          hint="В скольких чатах игрок ждёт ответа, по мнению AI. Новые сообщения игроков учтём после следующего анализа."
          value={analyzed > 0 ? states.needs_reply : "—"}
        >
          {ofAnalyzed}
        </StatTile>
        <StatTile
          title="Критичные чаты"
          hint="Чаты, где игрок просит остановиться, передумал после такой просьбы или, похоже, теряет контроль над игрой. Здесь учитывается только переписка, а в очереди — ещё и профиль, поэтому числа могут отличаться."
          value={analyzed > 0 ? criticalChats : "—"}
        >
          {ofAnalyzed}
        </StatTile>
        <StatTile
          title="Время ответа"
          hint="Сколько игрок обычно ждёт ответа: половина ответов приходит быстрее, половина — медленнее. Ночь и выходные тоже считаются. Вопросы, на которые ещё не ответили, сюда не входят."
          value={medianResponseMinutes === null ? "—" : formatDuration(medianResponseMinutes)}
        >
          медиана
        </StatTile>
      </dl>

      <Card as="section" size="large" className={cn(styles.card, styles.wide)} aria-labelledby="activity-title">
        <h2 id="activity-title">
          <Hint text="Сколько сообщений игроки и менеджеры писали каждый день. Наведите на столбец, чтобы увидеть точные числа.">
            Сообщения по дням
          </Hint>
        </h2>
        <ActivityChart days={days} />
      </Card>

      <Card as="section" size="large" className={styles.card} aria-labelledby="states-title">
        <h2 id="states-title">
          <Hint text="Сколько чатов ждут ответа, а какие можно не трогать, по мнению AI. Новые сообщения игроков учтём после следующего анализа.">Что нужно сделать</Hint>
        </h2>
        <BarTable
          columns={["Состояние", "Чатов"]}
          rows={STATE_ORDER.filter((state) => state !== "not_analyzed" || states[state] > 0).map((state) => ({
            key: state,
            title: STATE_TITLES[state],
            hint: STATE_HINTS[state],
            value: states[state],
          }))}
        />
      </Card>

      <Card as="section" size="large" className={styles.card} aria-labelledby="channels-title">
        <h2 id="channels-title">
          <Hint text="В каких мессенджерах и почте вы переписываетесь с игроками.">Каналы</Hint>
        </h2>
        <BarTable
          columns={["Канал", "Чатов"]}
          rows={channels.map(({ channel, chats: value }) => ({ key: channel, title: channel, value }))}
        />
      </Card>

      <Card as="section" size="large" className={cn(styles.card, styles.wide)} aria-labelledby="situations-title">
        <h2 id="situations-title">
          <Hint text="О чём пишут игроки. В одном чате может быть несколько тем, поэтому сумма бывает больше числа чатов.">Темы обращений</Hint>
        </h2>
        {situations.length > 0 ? (
          <>
            <ul className={styles.legend}>
              <li>
                <span className={styles.swatch} /> Открыты
              </li>
              <li>
                <span className={cn(styles.swatch, styles.swatchMuted)} /> Решены
              </li>
            </ul>
            <BarTable
              columns={["Тема", "Открыто", "Всего"]}
              rows={situations.map(({ type, open, total }) => ({
                key: type,
                title: SITUATION_TITLES[type],
                hint: situationHint(type),
                value: open,
                total,
              }))}
            />
          </>
        ) : (
          <p className={styles.muted}>
            {analyzed > 0 ? "В разобранных чатах тем не найдено." : "Темы появятся после анализа чатов."}
          </p>
        )}
      </Card>
    </div>
  );
}
