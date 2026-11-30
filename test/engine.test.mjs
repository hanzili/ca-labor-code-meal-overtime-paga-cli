import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  CA_2026_COMPUTER_PRO_ANNUAL_CENTS,
  CA_2026_EXEMPT_ANNUAL_CENTS,
  CA_MIN_WAGE_TIERS,
  computeCaliforniaWageAudit,
  computePagaReformBands,
  computeSection203PenaltyCents,
  computeSection226PenaltyCents,
  diffMinutesWrap,
  evaluateExemptSalaryThreshold,
  formatCents,
  formatMinutesAsClock,
  formatMinutesAsHours,
  getWorkweekKey,
  parseDollarsToCents,
  parseTimeToMinutes,
  requiredRestBreaksForMinutes,
  resolveMinWageJurisdiction,
  resolvePagaTier,
  roundDivInt,
} from "../src/engine.mjs";
import { formatShiftsAsInputCsv, parseTimecardCsv } from "../src/csv.mjs";
import { WAGE_PRESETS, getPresetById } from "../src/presets.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, "../bin/cli.mjs");
const SAMPLES_DIR = path.resolve(__dirname, "../samples");

function runCli(args, inputText = undefined) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    encoding: "utf8",
    input: inputText,
  });
}

function makeBaseAssumptions(overrides = {}) {
  return {
    entityName: "Test California Employer LLC",
    auditPeriodLabel: "Mar 2026",
    workweekStartDay: 0,
    minWageJurisdiction: "ca_statewide_2026",
    isAws4x10: false,
    wageStatementPayPeriods: 10,
    pagaAggrievedEmployees: 50,
    pagaPayPeriods: 26,
    pagaIsWeeklyPayroll: false,
    pagaTier: "default_100",
    exemptSampleTitle: "Operations Manager",
    exemptAnnualSalaryCents: 7_030_400,
    exemptIsComputerPro: false,
    ...overrides,
  };
}

function makeShift(overrides = {}) {
  return {
    id: "s-1",
    employee: "Alex Rivera",
    role: "Associate",
    date: "2026-03-02",
    clockIn: "08:00",
    meal1Out: "12:00",
    meal1In: "12:30",
    meal2Out: "",
    meal2In: "",
    clockOut: "16:30",
    baseRateCents: 2000,
    flatSumBonusCents: 0,
    productionBonusCents: 0,
    meal1Waived: false,
    meal2Waived: false,
    restBreaksTaken: 2,
    paidMealPremiumCents: 0,
    paidRestPremiumCents: 0,
    separatedUnpaidDays: 0,
    ...overrides,
  };
}

describe("1. Integer Math, Time Parsing & Alias Primitives", () => {
  it("1. roundDivInt performs exact half-up integer division without float drift", () => {
    assert.equal(roundDivInt(5, 2), 3);
    assert.equal(roundDivInt(4, 2), 2);
    assert.equal(roundDivInt(10000, 3), 3333);
    assert.equal(roundDivInt(20000, 3), 6667);
    assert.equal(roundDivInt(-5, 2), -3);
    assert.equal(roundDivInt(100, 0), 0);
  });

  it("2. parseTimeToMinutes handles standard 24h times and rejects invalid strings", () => {
    assert.equal(parseTimeToMinutes("08:00"), 480);
    assert.equal(parseTimeToMinutes("13:18"), 798);
    assert.equal(parseTimeToMinutes("24:00"), 1440);
    assert.equal(parseTimeToMinutes("24:01"), null);
    assert.equal(parseTimeToMinutes(""), null);
    assert.equal(parseTimeToMinutes("25:00"), null);
  });

  it("3. diffMinutesWrap handles daytime and overnight shifts crossing midnight", () => {
    assert.equal(diffMinutesWrap(480, 990), 510);
    assert.equal(diffMinutesWrap(1320, 390), 510);
  });

  it("4. getWorkweekKey aligns Sunday-start and Monday-start California workweeks", () => {
    assert.equal(getWorkweekKey("2026-03-04", 0), "2026-03-01");
    assert.equal(getWorkweekKey("2026-03-01", 0), "2026-03-01");
    assert.equal(getWorkweekKey("2026-03-01", 1), "2026-02-23");
  });

  it("5. formatting helpers format cents, hours, and elapsed clocks deterministically", () => {
    assert.equal(formatCents(1690), "$16.90");
    assert.equal(formatCents(7030400), "$70,304.00");
    assert.equal(formatCents(-2550), "-$25.50");
    assert.equal(formatMinutesAsHours(510), "8.50h");
    assert.equal(formatMinutesAsClock(318), "5:18");
  });

  it("6. parseDollarsToCents and tier/jurisdiction alias resolvers normalize inputs safely", () => {
    assert.equal(parseDollarsToCents("$1,234.56"), 123456);
    assert.equal(parseDollarsToCents("22.50"), 2250);
    assert.equal(parseDollarsToCents("-10"), 0);
    assert.equal(resolveMinWageJurisdiction("ab1228"), "ca_ab1228_fast_food");
    assert.equal(resolveMinWageJurisdiction("sf"), "ca_san_francisco");
    assert.equal(resolveMinWageJurisdiction("weho"), "ca_west_hollywood");
    assert.equal(resolveMinWageJurisdiction("invalid-city"), null);
    assert.equal(resolvePagaTier("50"), "isolated_50");
    assert.equal(resolvePagaTier("malicious"), "malicious_200");
  });
});

describe("2. Lab. Code §510 Overtime, Double-Time, Anti-Pyramiding & 7th-Day Engine", () => {
  it("7. standard 8-hour shift has 0 OT, 0 DT, and 0 violations", () => {
    const res = computeCaliforniaWageAudit([makeShift()], makeBaseAssumptions());
    assert.equal(res.shifts[0].workedMinutes, 480);
    assert.equal(res.shifts[0].straightTimeMinutes, 480);
    assert.equal(res.shifts[0].totalOtMinutes, 0);
    assert.equal(res.shifts[0].totalDtMinutes, 0);
    assert.equal(res.workweeks[0].totalGrossEarnedCents, 16000);
  });

  it("8. 13-hour shift allocates 8h ST, 4h Daily OT (1.5x), and 1h Daily DT (2.0x)", () => {
    const sh = makeShift({
      clockIn: "07:00",
      meal1Out: "11:30",
      meal1In: "12:00",
      meal2Out: "16:30",
      meal2In: "17:00",
      clockOut: "21:00",
      restBreaksTaken: 3,
      baseRateCents: 2000,
    });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.shifts[0].workedMinutes, 780);
    assert.equal(res.shifts[0].straightTimeMinutes, 480);
    assert.equal(res.shifts[0].dailyOtMinutes, 240);
    assert.equal(res.shifts[0].dailyDtMinutes, 60);
    assert.equal(res.workweeks[0].totalGrossEarnedCents, 32000);
  });

  it("9. anti-pyramiding on five 10-hour days (50h total) yields 40h ST + 10h Daily OT (0 Weekly OT)", () => {
    const dates = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06"];
    const shifts = dates.map((d, i) =>
      makeShift({
        id: `d-${i}`,
        date: d,
        clockIn: "07:00",
        meal1Out: "11:30",
        meal1In: "12:00",
        clockOut: "17:30",
      })
    );
    const res = computeCaliforniaWageAudit(shifts, makeBaseAssumptions());
    assert.equal(res.totals.totalWorkedMinutes, 3000);
    assert.equal(res.totals.totalStraightMinutes, 2400);
    assert.equal(res.totals.totalOtMinutes, 600);
    assert.equal(res.shifts.every((s) => s.weeklyOtMinutes === 0), true);
  });

  it("10. anti-pyramiding on six 10-hour days (60h total) yields 40h ST + 20h OT (8h Weekly OT on Day 6)", () => {
    const dates = [
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
    ];
    const shifts = dates.map((d, i) =>
      makeShift({
        id: `d-${i}`,
        date: d,
        clockIn: "07:00",
        meal1Out: "11:30",
        meal1In: "12:00",
        clockOut: "17:30",
      })
    );
    const res = computeCaliforniaWageAudit(shifts, makeBaseAssumptions());
    assert.equal(res.totals.totalStraightMinutes, 2400);
    assert.equal(res.totals.totalOtMinutes, 1200);
    assert.equal(res.shifts[5].weeklyOtMinutes, 480);
    assert.equal(res.shifts[5].dailyOtMinutes, 120);
  });

  it("11. 7th consecutive workday in same workweek gives 1.5x first 8h and 2.0x over 8h", () => {
    const dates = [
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
    ];
    const shifts = dates.map((d, i) =>
      makeShift({
        id: `d-${i}`,
        date: d,
        clockIn: "08:00",
        meal1Out: "12:00",
        meal1In: "12:30",
        clockOut: i === 6 ? "18:30" : "13:30",
      })
    );
    const res = computeCaliforniaWageAudit(shifts, makeBaseAssumptions());
    const day7 = res.shifts[6];
    assert.equal(day7.isSeventhConsecutiveDay, true);
    assert.equal(day7.seventhDayOtMinutes, 480);
    assert.equal(day7.seventhDayDtMinutes, 120);
    assert.equal(day7.straightTimeMinutes, 0);
  });

  it("12. working 7 calendar days spanning two workweeks does NOT trigger 7th-day OT (Mendoza)", () => {
    const dates = [
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
      "2026-03-08",
      "2026-03-09",
      "2026-03-10",
    ];
    const shifts = dates.map((d, i) => makeShift({ id: `m-${i}`, date: d }));
    const res = computeCaliforniaWageAudit(shifts, makeBaseAssumptions());
    assert.equal(res.totals.seventhDayShiftCount, 0);
    assert.equal(res.totals.totalOtMinutes, 0);
  });

  it("13. Monday-start workweek triggers 7th-day OT on Sunday when Mon–Sun are all worked", () => {
    const dates = [
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
      "2026-03-07",
      "2026-03-08",
    ];
    const shifts = dates.map((d, i) => makeShift({ id: `mon-${i}`, date: d }));
    const res = computeCaliforniaWageAudit(
      shifts,
      makeBaseAssumptions({ workweekStartDay: 1 })
    );
    assert.equal(res.totals.seventhDayShiftCount, 1);
    assert.equal(res.shifts[6].isSeventhConsecutiveDay, true);
    assert.equal(res.shifts[6].seventhDayOtMinutes, 480);
  });

  it("14. AWS 4x10 schedule allows 10 straight-time hours/day and OT 10-12h", () => {
    const sh = makeShift({
      clockIn: "07:00",
      meal1Out: "11:30",
      meal1In: "12:00",
      meal2Out: "16:30",
      meal2In: "17:00",
      clockOut: "19:30",
      restBreaksTaken: 3,
    });
    const res = computeCaliforniaWageAudit(
      [sh],
      makeBaseAssumptions({ isAws4x10: true })
    );
    assert.equal(res.shifts[0].straightTimeMinutes, 600);
    assert.equal(res.shifts[0].dailyOtMinutes, 90);
    assert.equal(res.shifts[0].dailyDtMinutes, 0);
  });

  it("15. overnight shift crossing midnight calculates exact duration and daily OT", () => {
    const sh = makeShift({
      clockIn: "22:00",
      meal1Out: "02:30",
      meal1In: "03:00",
      clockOut: "07:30",
    });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.shifts[0].workedMinutes, 540);
    assert.equal(res.shifts[0].minutesBeforeMeal1, 270);
    assert.equal(res.shifts[0].meal1Violation, false);
    assert.equal(res.shifts[0].dailyOtMinutes, 60);
  });

  it("16. split shifts on the same workday aggregate toward daily 8h threshold", () => {
    const morning = makeShift({
      id: "sp-1",
      date: "2026-03-02",
      clockIn: "07:00",
      meal1Out: "",
      meal1In: "",
      clockOut: "12:00",
      restBreaksTaken: 1,
    });
    const evening = makeShift({
      id: "sp-2",
      date: "2026-03-02",
      clockIn: "16:00",
      meal1Out: "",
      meal1In: "",
      clockOut: "21:00",
      restBreaksTaken: 1,
    });
    const res = computeCaliforniaWageAudit([morning, evening], makeBaseAssumptions());
    assert.equal(res.shifts[0].straightTimeMinutes, 300);
    assert.equal(res.shifts[1].straightTimeMinutes, 180);
    assert.equal(res.shifts[1].dailyOtMinutes, 120);
  });
});

describe("3. Ferra v. Loews & Alvarado v. Dart Container RROP Engine", () => {
  it("17. Alvarado flat-sum bonus divides by NON-OVERTIME hours worked and pays 1.5x on OT", () => {
    const shifts = [
      makeShift({ id: "a1", date: "2026-03-02", flatSumBonusCents: 16000 }),
      makeShift({ id: "a2", date: "2026-03-03" }),
      makeShift({ id: "a3", date: "2026-03-04" }),
      makeShift({
        id: "a4",
        date: "2026-03-05",
        clockIn: "08:00",
        meal1Out: "12:00",
        meal1In: "12:30",
        meal2Out: "17:00",
        meal2In: "17:30",
        clockOut: "20:30",
        restBreaksTaken: 3,
      }),
    ];
    const res = computeCaliforniaWageAudit(shifts, makeBaseAssumptions());
    const ww = res.workweeks[0];
    assert.equal(ww.straightTimeMinutes, 1920);
    assert.equal(ww.flatSumHourlyIncrementCents, 500);
    assert.equal(ww.alvaradoFlatSumOtPremiumCents, 2625);
    assert.equal(ww.blendedRropCents, 2500);
  });

  it("18. production/commission bonus divides by TOTAL hours worked and pays 0.5x OT / 1.0x DT", () => {
    const sh = makeShift({
      clockIn: "07:00",
      meal1Out: "11:30",
      meal1In: "12:00",
      clockOut: "17:30",
      baseRateCents: 2000,
      productionBonusCents: 10000,
    });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    const ww = res.workweeks[0];
    assert.equal(ww.productionHourlyIncrementCents, 1000);
    assert.equal(ww.productionBonusOtPremiumCents, 1000);
    assert.equal(ww.blendedRropCents, 3000);
  });

  it("19. dual-rate weighted-average RROP blends two hourly rates accurately", () => {
    const s1 = makeShift({ id: "r1", date: "2026-03-02", baseRateCents: 2000 });
    const s2 = makeShift({ id: "r2", date: "2026-03-03", baseRateCents: 2800 });
    const res = computeCaliforniaWageAudit([s1, s2], makeBaseAssumptions());
    assert.equal(res.workweeks[0].weightedBaseRateCents, 2400);
    assert.equal(res.workweeks[0].blendedRropCents, 2400);
  });

  it("20. Ferra v. Loews isolates exact base-rate underpayment delta when employer paid base rate", () => {
    const sh = makeShift({
      meal1Out: "13:15",
      meal1In: "13:45",
      baseRateCents: 2000,
      flatSumBonusCents: 8000,
      paidMealPremiumCents: 2000,
    });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.shifts[0].workweekRropCents, 3000);
    assert.equal(res.shifts[0].mealPremiumOwedCents, 3000);
    assert.equal(res.shifts[0].unpaidMealPremiumCents, 1000);
    assert.equal(res.shifts[0].ferraUnderpaymentDeltaCents, 1000);
    assert.ok(res.shifts[0].violationCodes.includes("FERRA-DELTA"));
  });

  it("21. 61-hour 7-day crunch week reconciles exact $32.00 RROP, $2,336.00 work wages & $64.00 capped break premiums", () => {
    // Mon 8h, Tue 8h, Wed 8h, Thu 13h (missed both meals + 1 rest), Fri 8h, Sat 6h, Sun 10h
    const shifts = [
      makeShift({ id: "c1", date: "2026-03-02", baseRateCents: 2800, productionBonusCents: 24400 }),
      makeShift({ id: "c2", date: "2026-03-03", baseRateCents: 2800 }),
      makeShift({ id: "c3", date: "2026-03-04", baseRateCents: 2800 }),
      makeShift({
        id: "c4",
        date: "2026-03-05",
        clockIn: "07:00",
        meal1Out: "",
        meal1In: "",
        meal2Out: "",
        meal2In: "",
        clockOut: "20:00", // 13h worked, missed 1st & 2nd meal
        restBreaksTaken: 2, // needs 3
        baseRateCents: 2800,
        paidMealPremiumCents: 2800,
        paidRestPremiumCents: 2800,
      }),
      makeShift({ id: "c5", date: "2026-03-06", baseRateCents: 2800 }),
      makeShift({
        id: "c6",
        date: "2026-03-07",
        clockIn: "08:00",
        meal1Out: "12:00",
        meal1In: "12:30",
        clockOut: "14:30", // 6h worked
        baseRateCents: 2800,
        restBreaksTaken: 1,
      }),
      makeShift({
        id: "c7",
        date: "2026-03-08",
        clockIn: "07:00",
        meal1Out: "11:30",
        meal1In: "12:00",
        clockOut: "17:30", // 10h worked on 7th consecutive day (Mon-start workweek)
        baseRateCents: 2800,
        restBreaksTaken: 2,
      }),
    ];
    const res = computeCaliforniaWageAudit(
      shifts,
      makeBaseAssumptions({ workweekStartDay: 1 })
    );
    const ww = res.workweeks[0];
    assert.equal(ww.totalWorkedMinutes, 3660); // 61.0h
    assert.equal(ww.straightTimeMinutes, 2400); // 40.0h
    assert.equal(ww.totalOtMinutes, 1080); // 18.0h
    assert.equal(ww.totalDtMinutes, 180); // 3.0h
    assert.equal(ww.blendedRropCents, 3200); // $32.00/hr
    assert.equal(ww.totalGrossEarnedCents, 233600); // $2,336.00
    assert.equal(ww.mealPremiumOwedCents + ww.restPremiumOwedCents, 6400); // $64.00 (UPS 2h cap)
    assert.equal(ww.ferraUnderpaymentDeltaCents, 800); // $8.00 Ferra delta ($32 - $28) × 2
  });

  it("22. Alvarado flat-sum bonus on 61h week (40h ST, 18h OT, 3h DT) lifts gross wages to $2,489.30 (+$153.30)", () => {
    const shifts = [
      makeShift({ id: "f1", date: "2026-03-02", baseRateCents: 2800, flatSumBonusCents: 24400 }),
      makeShift({ id: "f2", date: "2026-03-03", baseRateCents: 2800 }),
      makeShift({ id: "f3", date: "2026-03-04", baseRateCents: 2800 }),
      makeShift({
        id: "f4",
        date: "2026-03-05",
        clockIn: "07:00",
        meal1Out: "11:30",
        meal1In: "12:00",
        meal2Out: "16:30",
        meal2In: "17:00",
        clockOut: "21:00", // 13h worked
        restBreaksTaken: 3,
        baseRateCents: 2800,
      }),
      makeShift({ id: "f5", date: "2026-03-06", baseRateCents: 2800 }),
      makeShift({
        id: "f6",
        date: "2026-03-07",
        clockIn: "08:00",
        meal1Out: "12:00",
        meal1In: "12:30",
        clockOut: "14:30", // 6h worked
        baseRateCents: 2800,
        restBreaksTaken: 1,
      }),
      makeShift({
        id: "f7",
        date: "2026-03-08",
        clockIn: "07:00",
        meal1Out: "11:30",
        meal1In: "12:00",
        clockOut: "17:30", // 10h worked
        baseRateCents: 2800,
        restBreaksTaken: 2,
      }),
    ];
    const res = computeCaliforniaWageAudit(
      shifts,
      makeBaseAssumptions({ workweekStartDay: 1 })
    );
    const ww = res.workweeks[0];
    assert.equal(ww.flatSumHourlyIncrementCents, 610); // $244 / 40h = $6.10/hr
    assert.equal(ww.alvaradoFlatSumOtPremiumCents, 16470); // 18h * 1.5 * $6.10
    assert.equal(ww.alvaradoFlatSumDtPremiumCents, 3660); // 3h * 2.0 * $6.10
    assert.equal(ww.totalGrossEarnedCents, 248930); // $2,489.30 exact!
  });
});

describe("4. Lab. Code §226.7 & §512 Meal & Rest Break Audit Engine", () => {
  it("23. 1st meal starting at exact 5:00 (300 min) is compliant; 5:01 (301 min) is a Donohue violation", () => {
    const okShift = makeShift({ id: "ok", clockIn: "08:00", meal1Out: "13:00", meal1In: "13:30", clockOut: "16:30" });
    const lateShift = makeShift({ id: "late", date: "2026-03-03", clockIn: "08:00", meal1Out: "13:01", meal1In: "13:31", clockOut: "16:30" });
    const res = computeCaliforniaWageAudit([okShift, lateShift], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal1Violation, false);
    assert.equal(res.shifts[1].meal1Violation, true);
    assert.match(res.shifts[1].meal1Reason, /Late 1st meal/);
  });

  it("24. short 29-minute meal triggers violation (zero Donohue rounding)", () => {
    const sh = makeShift({ meal1Out: "12:00", meal1In: "12:29" });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal1DurationMinutes, 29);
    assert.equal(res.shifts[0].meal1Violation, true);
    assert.match(res.shifts[0].meal1Reason, /Short 1st meal/);
  });

  it("25. 1st meal waiver is valid <=6.0h and INVALID at 6:01 (361 min)", () => {
    const valid = makeShift({ id: "w1", clockIn: "08:00", meal1Out: "", meal1In: "", clockOut: "14:00", meal1Waived: true, restBreaksTaken: 1 });
    const invalid = makeShift({ id: "w2", date: "2026-03-03", clockIn: "08:00", meal1Out: "", meal1In: "", clockOut: "14:01", meal1Waived: true, restBreaksTaken: 2 });
    const res = computeCaliforniaWageAudit([valid, invalid], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal1Violation, false);
    assert.equal(res.shifts[1].meal1Violation, true);
    assert.match(res.shifts[1].meal1Reason, /Invalid 1st meal waiver/);
  });

  it("26. 2nd meal waiver is valid <=12.0h when 1st taken, INVALID at 12:01", () => {
    const valid = makeShift({ id: "m2-ok", clockIn: "07:00", meal1Out: "11:30", meal1In: "12:00", clockOut: "19:30", meal2Waived: true, restBreaksTaken: 3 });
    const invalid = makeShift({ id: "m2-bad", date: "2026-03-03", clockIn: "07:00", meal1Out: "11:30", meal1In: "12:00", clockOut: "19:31", meal2Waived: true, restBreaksTaken: 3 });
    const res = computeCaliforniaWageAudit([valid, invalid], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal2Violation, false);
    assert.equal(res.shifts[1].meal2Violation, true);
    assert.match(res.shifts[1].meal2Reason, /Invalid 2nd meal waiver/);
  });

  it("27. 2nd meal waiver is INVALID if 1st meal was not taken", () => {
    const sh = makeShift({ clockIn: "07:00", meal1Out: "", meal1In: "", clockOut: "18:00", meal2Waived: true, restBreaksTaken: 3 });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal1Violation, true);
    assert.equal(res.shifts[0].meal2Violation, true);
    assert.match(res.shifts[0].meal2Reason, /1st meal was not taken/);
  });

  it("28. late 2nd meal (after 10:00 worked) and short 2nd meal (<30m) trigger violations", () => {
    const late2 = makeShift({
      id: "l2",
      clockIn: "07:00",
      meal1Out: "11:30",
      meal1In: "12:00",
      meal2Out: "17:31", // 10:01 worked before 2nd meal
      meal2In: "18:01",
      clockOut: "19:30",
      restBreaksTaken: 3,
    });
    const short2 = makeShift({
      id: "s2",
      date: "2026-03-03",
      clockIn: "07:00",
      meal1Out: "11:30",
      meal1In: "12:00",
      meal2Out: "17:00",
      meal2In: "17:25", // 25m short
      clockOut: "19:30",
      restBreaksTaken: 3,
    });
    const res = computeCaliforniaWageAudit([late2, short2], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal2Violation, true);
    assert.match(res.shifts[0].meal2Reason, /Late 2nd meal/);
    assert.equal(res.shifts[1].meal2Violation, true);
    assert.match(res.shifts[1].meal2Reason, /Short 2nd meal/);
  });

  it("29. requiredRestBreaksForMinutes matches California 3.5h / 6h / 10h / 14h thresholds", () => {
    assert.equal(requiredRestBreaksForMinutes(209), 0);
    assert.equal(requiredRestBreaksForMinutes(210), 1);
    assert.equal(requiredRestBreaksForMinutes(360), 1);
    assert.equal(requiredRestBreaksForMinutes(361), 2);
    assert.equal(requiredRestBreaksForMinutes(600), 2);
    assert.equal(requiredRestBreaksForMinutes(601), 3);
    assert.equal(requiredRestBreaksForMinutes(841), 4);
  });

  it("30. UPS v. Superior Court caps premiums at max 1 meal + 1 rest per workday", () => {
    const sh = makeShift({
      clockIn: "07:00",
      meal1Out: "12:15",
      meal1In: "12:45",
      meal2Out: "",
      meal2In: "",
      clockOut: "19:00",
      restBreaksTaken: 1,
      baseRateCents: 2500,
    });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.shifts[0].meal1Violation, true);
    assert.equal(res.shifts[0].meal2Violation, true);
    assert.equal(res.shifts[0].restViolation, true);
    assert.equal(res.shifts[0].mealPremiumOwedCents, 2500);
    assert.equal(res.shifts[0].restPremiumOwedCents, 2500);
    assert.equal(res.totals.totalUnpaidBreakPremiumsCents, 5000);
  });
});

describe("5. §203 Waiting-Time, §226(e) Wage Statement & 2024 PAGA Reform (AB 2288 / SB 92)", () => {
  it("31. §203 waiting-time penalty caps strictly at 30 calendar days", () => {
    assert.equal(computeSection203PenaltyCents(20000, 15), 300000);
    assert.equal(computeSection203PenaltyCents(20000, 30), 600000);
    assert.equal(computeSection203PenaltyCents(20000, 45), 600000);
    assert.equal(computeSection203PenaltyCents(20000, 0), 0);
  });

  it("32. §226(e) wage statement penalty calculates $50 initial + $100 subsequent capped at $4,000", () => {
    assert.equal(computeSection226PenaltyCents(0), 0);
    assert.equal(computeSection226PenaltyCents(1), 5000);
    assert.equal(computeSection226PenaltyCents(2), 15000);
    assert.equal(computeSection226PenaltyCents(26), 255000);
    assert.equal(computeSection226PenaltyCents(40), 395000);
    assert.equal(computeSection226PenaltyCents(41), 400000);
    assert.equal(computeSection226PenaltyCents(52), 400000);
  });

  it("33. Naranjo trigger: unpaid meal premium for separated employee triggers §203 and §226(e)", () => {
    const sh = makeShift({
      meal1Out: "13:15",
      meal1In: "13:45",
      baseRateCents: 2500,
      separatedUnpaidDays: 30,
    });
    const res = computeCaliforniaWageAudit(
      [sh],
      makeBaseAssumptions({ wageStatementPayPeriods: 12 })
    );
    const emp = res.employeePenalties[0];
    assert.equal(emp.dailyWageRateCents, 20000);
    assert.equal(emp.section203PenaltyCents, 600000);
    assert.equal(emp.section226PenaltyCents, 115000);
  });

  it("34. compliant separated employee with $0 unpaid wages owes $0 §203 and $0 §226(e)", () => {
    const sh = makeShift({ separatedUnpaidDays: 30 });
    const res = computeCaliforniaWageAudit([sh], makeBaseAssumptions());
    assert.equal(res.totals.totalSection203Cents, 0);
    assert.equal(res.totals.totalSection226Cents, 0);
  });

  it("35. AB 2288 PAGA default $100 tier computes 100%, 30% post-notice & 15% pre-notice caps + 65/35 split", () => {
    const paga = computePagaReformBands(100, 26, "default_100", false);
    assert.equal(paga.bands[0].totalPenaltyCents, 26_000_000);
    assert.equal(paga.bands[1].totalPenaltyCents, 7_800_000);
    assert.equal(paga.bands[2].totalPenaltyCents, 3_900_000);
    assert.equal(paga.bands[2].savingsVsUncappedCents, 22_100_000);
    assert.equal(paga.bands[2].lwdaShare65Cents, 2_535_000);
    assert.equal(paga.bands[2].employeeShare35Cents, 1_365_000);
    assert.equal(
      paga.bands[2].lwdaShare65Cents + paga.bands[2].employeeShare35Cents,
      paga.bands[2].totalPenaltyCents
    );
  });

  it("36. AB 2288 weekly payroll equity toggle reduces per-period rate by 50%", () => {
    const biweekly = computePagaReformBands(40, 26, "default_100", false);
    const weekly = computePagaReformBands(40, 52, "default_100", true);
    assert.equal(weekly.effectiveRateCents, 5000);
    assert.equal(weekly.bands[0].totalPenaltyCents, biweekly.bands[0].totalPenaltyCents);
  });

  it("37. AB 2288 $50 isolated, $25 technical §226, and $200 malicious tiers scale accurately", () => {
    assert.equal(computePagaReformBands(10, 4, "isolated_50", false).bands[0].totalPenaltyCents, 200_000);
    assert.equal(computePagaReformBands(10, 10, "technical_25", false).bands[0].totalPenaltyCents, 250_000);
    assert.equal(computePagaReformBands(10, 10, "malicious_200", false).bands[0].totalPenaltyCents, 2_000_000);
  });
});

describe("6. 2026 California Minimum Wage, §1194.2 & Exempt Salary Thresholds", () => {
  it("38. all 9 2026 CA statewide, AB 1228, SB 525, and local city floors match statutory rates", () => {
    assert.equal(CA_MIN_WAGE_TIERS.ca_statewide_2026.rateCents, 1690);
    assert.equal(CA_MIN_WAGE_TIERS.ca_ab1228_fast_food.rateCents, 2000);
    assert.equal(CA_MIN_WAGE_TIERS.ca_sb525_healthcare_25.rateCents, 2500);
    assert.equal(CA_MIN_WAGE_TIERS.ca_sb525_healthcare_24.rateCents, 2400);
    assert.equal(CA_MIN_WAGE_TIERS.ca_sb525_healthcare_23.rateCents, 2300);
    assert.equal(CA_MIN_WAGE_TIERS.ca_san_francisco.rateCents, 1918);
    assert.equal(CA_MIN_WAGE_TIERS.ca_los_angeles_city.rateCents, 1787);
    assert.equal(CA_MIN_WAGE_TIERS.ca_san_jose.rateCents, 1845);
    assert.equal(CA_MIN_WAGE_TIERS.ca_west_hollywood.rateCents, 1965);
  });

  it("39. sub-minimum wage shift computes exact backpay, 100% §1194.2 liquidated damages, and floors RROP", () => {
    const sh = makeShift({ baseRateCents: 1800 });
    const res = computeCaliforniaWageAudit(
      [sh],
      makeBaseAssumptions({ minWageJurisdiction: "ca_ab1228_fast_food" })
    );
    assert.equal(res.shifts[0].minWageShortfallPerHourCents, 200);
    assert.equal(res.shifts[0].workweekRropCents, 2000);
    assert.equal(res.totals.totalMinWageBackpayCents, 1600);
    assert.equal(res.totals.totalLiquidatedDamagesCents, 1600);
  });

  it("40. 2026 white-collar exempt salary test passes at $70,304 and fails at $70,303", () => {
    const pass = evaluateExemptSalaryThreshold("Manager", CA_2026_EXEMPT_ANNUAL_CENTS, false);
    const fail = evaluateExemptSalaryThreshold("Manager", CA_2026_EXEMPT_ANNUAL_CENTS - 100, false);
    assert.equal(pass.passesSalaryTest, true);
    assert.equal(pass.annualShortfallCents, 0);
    assert.equal(fail.passesSalaryTest, false);
    assert.equal(fail.annualShortfallCents, 100);
  });

  it("41. 2026 computer software professional exemption tests $118,657.43 threshold", () => {
    const pass = evaluateExemptSalaryThreshold("Staff Eng", CA_2026_COMPUTER_PRO_ANNUAL_CENTS, true);
    const fail = evaluateExemptSalaryThreshold("Junior Eng", 11_000_000, true);
    assert.equal(pass.passesSalaryTest, true);
    assert.equal(fail.passesSalaryTest, false);
    assert.equal(fail.annualShortfallCents, 865743);
  });
});

describe("7. CSV Timecard Importer & Presets Integrity", () => {
  it("42. parseTimecardCsv parses standard columns, dollar signs, quotes, and BOM cleanly", () => {
    const csv = `\uFEFFemployee,date,clock_in,meal_out,meal_in,clock_out,base_rate,flat_bonus,bonus,rest_breaks,separated_days\n"Doe, Jane",2026-03-02,08:00,13:15,13:45,17:00,$22.50,150,100,1,15`;
    const parsed = parseTimecardCsv(csv);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].employee, "Doe, Jane");
    assert.equal(parsed[0].baseRateCents, 2250);
    assert.equal(parsed[0].flatSumBonusCents, 15000);
    assert.equal(parsed[0].productionBonusCents, 10000);
    assert.equal(parsed[0].restBreaksTaken, 1);
    assert.equal(parsed[0].separatedUnpaidDays, 15);
  });

  it("43. formatShiftsAsInputCsv round-trips shifts faithfully through parseTimecardCsv", () => {
    const preset = getPresetById("hospitality");
    const csv = formatShiftsAsInputCsv(preset.shifts);
    const reparsed = parseTimecardCsv(csv);
    assert.equal(reparsed.length, preset.shifts.length);
    const origRes = computeCaliforniaWageAudit(preset.shifts, preset.assumptions);
    const roundRes = computeCaliforniaWageAudit(reparsed, preset.assumptions);
    assert.equal(
      roundRes.totals.totalDirectWageAndStatutoryExposureCents,
      origRes.totals.totalDirectWageAndStatutoryExposureCents
    );
    assert.equal(
      roundRes.totals.totalFerraUnderpaymentDeltaCents,
      origRes.totals.totalFerraUnderpaymentDeltaCents
    );
  });

  it("44. all 4 California presets execute cleanly with deterministic integer-cent totals", () => {
    assert.equal(WAGE_PRESETS.length, 4);
    for (const preset of WAGE_PRESETS) {
      const res = computeCaliforniaWageAudit(preset.shifts, preset.assumptions);
      assert.equal(res.totals.shiftCount, preset.shifts.length);
      assert.ok(res.totals.totalGrossWagesAndBonusesCents > 0);
      assert.equal(Number.isInteger(res.totals.totalDirectWageAndStatutoryExposureCents), true);
      assert.equal(Number.isInteger(res.totals.pagaPreNotice15Cents), true);
    }
  });
});

describe("8. CLI Subcommands, Flags, Stdin/Output & CI Exit-Code-2 Guardrails", () => {
  it("45. --version and --help exit 0 with expected CLI identity", () => {
    const ver = runCli(["--version"]);
    assert.equal(ver.status, 0);
    assert.equal(ver.stdout.trim(), "1.0.0");

    const help = runCli(["--help"]);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /ca-wage-audit v1\.0\.0/);
    assert.match(help.stdout, /--fail-on-ferra-underpayment/);
  });

  it("46. --demo --json returns structured California audit payload with exact hospitality totals", () => {
    const res = runCli(["--demo", "--json"]);
    assert.equal(res.status, 0);
    const data = JSON.parse(res.stdout);
    assert.equal(data.assumptions.entityName, "Pacific Coast Kitchen Group LLC");
    assert.equal(data.totals.shiftCount, 15);
    assert.equal(data.totals.mealViolationCount, 4);
    assert.equal(data.totals.totalFerraUnderpaymentDeltaCents, 4241);
    assert.equal(data.totals.pagaUncappedCents, 10_920_000);
    assert.equal(data.totals.pagaPreNotice15Cents, 1_638_000);
  });

  it("47. subcommands overtime, rrop, breaks, paga, minwage, and presets all execute cleanly", () => {
    for (const args of [
      ["overtime", "--preset", "warehouse"],
      ["rrop", "--preset", "hospitality"],
      ["breaks", "--preset", "healthcare"],
      ["paga", "--preset", "warehouse", "--paga-tier", "malicious_200"],
      ["minwage", "--exempt-salary", "118657.43", "--computer-pro"],
      ["presets"],
    ]) {
      const out = runCli(args);
      assert.equal(out.status, 0, `Command failed: ${args.join(" ")} -> ${out.stderr}`);
      assert.ok(out.stdout.length > 100);
    }
  });

  it("48. sample --csv pipes cleanly into audit -i - --json via stdin", () => {
    const sample = runCli(["sample", "healthcare", "--csv"]);
    assert.equal(sample.status, 0);
    const audited = runCli(
      ["audit", "-i", "-", "--min-wage", "sb525-25", "--json"],
      sample.stdout
    );
    assert.equal(audited.status, 0, audited.stderr);
    const parsed = JSON.parse(audited.stdout);
    assert.equal(parsed.totals.shiftCount, 5);
    assert.equal(parsed.applicableMinWageCents, 2500);
    assert.ok(parsed.totals.totalMinWageBackpayCents > 0);
  });

  it("49. -i sample JSON and CSV files + --csv -o output file write valid CSV", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cawage-cli-"));
    const outFile = path.join(tmpDir, "audit.csv");
    try {
      const csvRun = runCli([
        "audit",
        "-i",
        path.join(SAMPLES_DIR, "timecards-sample.csv"),
        "--min-wage",
        "ab1228",
        "--csv",
        "-o",
        outFile,
      ]);
      assert.equal(csvRun.status, 0, csvRun.stderr);
      const written = fs.readFileSync(outFile, "utf8");
      assert.match(written, /^"Employee","Role","Date"/);
      assert.equal(written.trim().split("\n").length, 16); // header + 15 rows

      const jsonRun = runCli([
        "audit",
        "-i",
        path.join(SAMPLES_DIR, "sf-saas-exempt-audit.json"),
        "--json",
      ]);
      assert.equal(jsonRun.status, 0, jsonRun.stderr);
      const data = JSON.parse(jsonRun.stdout);
      assert.equal(data.applicableMinWageCents, 1918);
      assert.equal(data.exemptAudit.passesSalaryTest, false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("50. CI guardrail --fail-on-meal-violation exits 2 when meal violations exist and 0 when clean", () => {
    const failRun = runCli(["--demo", "--fail-on-meal-violation"]);
    assert.equal(failRun.status, 2);

    const cleanShiftJson = JSON.stringify([makeShift()]);
    const passRun = runCli(
      ["audit", "-i", "-", "--fail-on-meal-violation"],
      cleanShiftJson
    );
    assert.equal(passRun.status, 0);
  });

  it("51. CI guardrail --fail-on-minwage-shortfall exits 2 on sub-minimum wage and 0 when compliant", () => {
    const failRun = runCli(["--preset", "tech", "--fail-on-minwage-shortfall"]);
    assert.equal(failRun.status, 2);

    const passRun = runCli(["--preset", "warehouse", "--fail-on-minwage-shortfall"]);
    assert.equal(passRun.status, 0);
  });

  it("52. CI guardrail --fail-on-ferra-underpayment exits 2 when Ferra RROP delta > 0 and 0 when clean", () => {
    const failRun = runCli(["--demo", "--fail-on-ferra-underpayment"]);
    assert.equal(failRun.status, 2);

    const cleanShiftJson = JSON.stringify([makeShift()]);
    const passRun = runCli(
      ["audit", "-i", "-", "--fail-on-ferra-underpayment"],
      cleanShiftJson
    );
    assert.equal(passRun.status, 0);
  });
});
