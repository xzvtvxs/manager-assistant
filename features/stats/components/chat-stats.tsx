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
  not_analyzed: "AI ещё не разбирал эти чаты.",
};
const STATE_ORDER: ChatState[] = ["needs_reply", "needs_follow_up", "no_action", "not_analyzed"];

export function ChatStats({ stats }: { stats: Stats }) {
  const { chats, players, messages, states, criticalChats, medianResponseMinutes, days, channels, situations } = stats;
  const analyzed = chats - states.not_analyzed;
  const ofAnalyzed = `из ${analyzed} разобранных`;

  return (
    <div className={styles.dashboard}>
      <dl className={styles.tiles}>
        <StatTile title="Чаты" hint="Чаты, в которых есть хотя бы одно сообщение." value={chats}>
          Игроков: {players}
        </StatTile>
        <StatTile title="Сообщения" hint="Все сообщения игроков и менеджеров." value={messages.player + messages.manager}>
          От игроков {messages.player}, от менеджеров {messages.manager}
        </StatTile>
        <StatTile
          title="Нужен ответ"
          hint="По оценке AI, игрок ждёт ответа. Учитывается последний успешный анализ чата."
          value={analyzed > 0 ? states.needs_reply : "—"}
        >
          {ofAnalyzed}
        </StatTile>
        <StatTile
          title="Критичные чаты"
          hint="Есть открытая просьба остановиться или признаки проблемной игры. Сигналы профиля здесь не учитываются, поэтому в очереди число может отличаться."
          value={analyzed > 0 ? criticalChats : "—"}
        >
          {ofAnalyzed}
        </StatTile>
        <StatTile
          title="Время ответа"
          hint="Медиана: половина ответов быстрее, половина медленнее. Считается от первого сообщения игрока без ответа до ответа менеджера, включая ночь и выходные. Чаты, где ответа ещё нет, не учитываются."
          value={medianResponseMinutes === null ? "—" : formatDuration(medianResponseMinutes)}
        >
          медиана
        </StatTile>
      </dl>

      <Card as="section" size="large" className={cn(styles.card, styles.wide)} aria-labelledby="activity-title">
        <h2 id="activity-title">
          <Hint text="Сколько сообщений написали игроки и менеджеры. Наведите на столбец, чтобы увидеть числа за день.">
            Сообщения по дням
          </Hint>
        </h2>
        <ActivityChart days={days} />
      </Card>

      <Card as="section" size="large" className={styles.card} aria-labelledby="states-title">
        <h2 id="states-title">
          <Hint text="Оценка AI по последнему успешному анализу чата.">Что нужно сделать</Hint>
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
          <Hint text="Где идёт переписка: мессенджеры и почта.">Каналы</Hint>
        </h2>
        <BarTable
          columns={["Канал", "Чатов"]}
          rows={channels.map(({ channel, chats: value }) => ({ key: channel, title: channel, value }))}
        />
      </Card>

      <Card as="section" size="large" className={cn(styles.card, styles.wide)} aria-labelledby="situations-title">
        <h2 id="situations-title">
          <Hint text="Ситуации, которые AI нашёл в переписке. В одном чате их может быть несколько.">Темы обращений</Hint>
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
