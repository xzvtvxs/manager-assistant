import { Badge } from "@/shared/ui/badge";
import { LEVEL_TITLES, type PriorityLevel } from "../criteria";
import { LEVEL_HINTS } from "../hints";

/** null — оценить срочность пока нельзя. */
export function LevelBadge({ level }: { level: PriorityLevel | null }) {
  if (level === null) return <Badge hint="Срочность пока неизвестна: переписка ещё не разобрана, а сигналов в профиле нет.">Без оценки</Badge>;
  return (
    <Badge tone={level === "low" ? "neutral" : level} hint={LEVEL_HINTS[level]}>
      {LEVEL_TITLES[level]}
    </Badge>
  );
}
