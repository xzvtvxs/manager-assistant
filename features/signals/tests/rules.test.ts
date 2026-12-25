import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { normalizeData } from "@/features/data-import/server/normalize-data";
import { profileSignals, type SignalPlayer } from "@/features/signals/rules";

const AS_OF = "2026-11-18";
const quiet: SignalPlayer = {
  status: "VIP",
  deposits30dUsd: 1000,
  deposits30dCount: 5,
  depositsPrev30dUsd: 1000,
  depositsPrev30dCount: 5,
  pendingWithdrawalUsd: 0,
  failedDeposits7d: 0,
  birthday: "1990-06-01",
};
const rules = (changes: Partial<SignalPlayer>, asOf = AS_OF) =>
  profileSignals({ ...quiet, ...changes }, asOf).map(({ rule }) => rule);

test("образцы дают числа из PLAN.md", () => {
  const { players, asOf } = normalizeData(readFileSync("public/dialogs.json"), readFileSync("public/players.csv"));
  const counts: Record<string, number> = {};
  for (const player of players) {
    for (const { rule } of profileSignals(player as SignalPlayer, asOf)) counts[rule] = (counts[rule] ?? 0) + 1;
  }
  expect(counts).toEqual({
    frequent_small_deposits: 6,
    pending_withdrawal: 4,
    failed_deposits: 3,
    deposit_drop: 11,
    pre_vip_growth: 2,
    birthday: 2,
  });
});

test("пороги включают граничное значение", () => {
  expect(rules({})).toEqual([]);
  expect(rules({ failedDeposits7d: 2 })).toEqual([]);
  expect(rules({ failedDeposits7d: 3 })).toEqual(["failed_deposits"]);
  expect(rules({ pendingWithdrawalUsd: 0.5 })).toEqual(["pending_withdrawal"]);
  expect(rules({ deposits30dUsd: 500 })).toEqual(["deposit_drop"]);
  expect(rules({ deposits30dUsd: 501 })).toEqual([]);
  expect(rules({ deposits30dUsd: 0, depositsPrev30dUsd: 999 })).toEqual([]);
  expect(rules({ deposits30dCount: 10 })).toEqual(["frequent_small_deposits"]);
  expect(rules({ deposits30dCount: 9, depositsPrev30dCount: 4 })).toEqual([]);
  expect(rules({ status: "pre-VIP", deposits30dUsd: 2000 })).toEqual(["pre_vip_growth"]);
  expect(rules({ status: "VIP", deposits30dUsd: 2000 })).toEqual([]);
});

test("неизвестные значения не считаются нулём", () => {
  const unknown = Object.fromEntries(Object.keys(quiet).map((key) => [key, null])) as unknown as SignalPlayer;
  expect(profileSignals(unknown, AS_OF)).toEqual([]);
  expect(rules({ deposits30dUsd: null })).toEqual([]);
});

test.each([
  ["2026-11-18", "1990-11-18", true],
  ["2026-11-18", "1990-11-21", true],
  ["2026-11-18", "1990-11-22", false],
  ["2026-11-18", "1990-11-17", false],
  ["2026-12-30", "1990-01-02", true],
  ["2026-02-27", "1992-02-29", true],
  ["2028-02-26", "1992-02-29", true],
])("сегодня %s, день рождения %s: сигнал %s", (asOf, birthday, expected) => {
  expect(rules({ birthday }, asOf)).toEqual(expected ? ["birthday"] : []);
});

test("отпечаток меняется вместе с данными правила", () => {
  const fingerprint = (pendingWithdrawalUsd: number, failedDeposits7d = 0) =>
    profileSignals({ ...quiet, pendingWithdrawalUsd, failedDeposits7d }, AS_OF)[0].fingerprint;
  expect(fingerprint(100)).not.toBe(fingerprint(200));
  expect(fingerprint(100, 1)).toBe(fingerprint(100, 2));
});
