import { Badge } from "@/shared/ui/badge";
import { LEVEL_TITLES, type PriorityLevel } from "../criteria";

/** null — оценить срочность пока нельзя. */
export function LevelBadge({ level }: { level: PriorityLevel | null }) {
  if (level === null) return <Badge>Без оценки</Badge>;
  return <Badge tone={level === "low" ? "neutral" : level}>{LEVEL_TITLES[level]}</Badge>;
}
