import { expect, test } from "vitest";
import { addMonths, monthDays } from "@/shared/lib/calendar";

test("месяц показан целыми неделями с понедельника", () => {
  const days = monthDays("2026-11");
  expect(days).toHaveLength(42);
  // 1 ноября 2026 — воскресенье.
  expect(days[0]).toBe("2026-10-26");
  expect(days[6]).toBe("2026-11-01");
  expect(monthDays("2026-06")[0]).toBe("2026-06-01");
});

test("сдвиг месяца не перескакивает через короткий месяц", () => {
  expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
  expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
});
