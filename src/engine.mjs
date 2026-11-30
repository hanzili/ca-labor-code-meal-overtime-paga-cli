/**
 * 2026 California Labor Code Wage, Break, Ferra/Alvarado RROP & AB 2288 PAGA Audit Engine
 * Exact integer-cent & integer-minute arithmetic (zero floating-point drift, zero runtime dependencies).
 */

export const CA_MIN_WAGE_TIERS = {
  ca_statewide_2026: {
    label: "California Statewide (2026)",
    rateCents: 1690,
    citation: "Lab. Code §1182.12 (Eff. Jan 1, 2026 — $16.90/hr)",
  },
  ca_ab1228_fast_food: {
    label: "AB 1228 Fast Food Council",
    rateCents: 2000,
    citation: "Lab. Code §1475 (National Chains 60+ Locations — $20.00/hr)",
  },
  ca_sb525_healthcare_25: {
    label: "SB 525 Healthcare — Large System / Dialysis",
    rateCents: 2500,
    citation: "Lab. Code §1182.14 (10,000+ FTE / Dialysis — $25.00/hr)",
  },
  ca_sb525_healthcare_24: {
    label: "SB 525 Healthcare — Tier 2 Covered Facility",
    rateCents: 2400,
    citation: "Lab. Code §1182.14 (Mid-Tier Covered Hospitals — $24.00/hr)",
  },
  ca_sb525_healthcare_23: {
    label: "SB 525 Healthcare — Community / Safety-Net Clinic",
    rateCents: 2300,
    citation: "Lab. Code §1182.14 (Safety-Net / Rural Clinic — $23.00/hr)",
  },
  ca_san_francisco: {
    label: "San Francisco Local Min Wage (2026)",
    rateCents: 1918,
    citation: "SF Administrative Code Ch. 12R ($19.18/hr)",
  },
  ca_los_angeles_city: {
    label: "City of Los Angeles Local Min Wage",
    rateCents: 1787,
    citation: "LAMC §187.02 ($17.87/hr)",
  },
  ca_san_jose: {
    label: "City of San Jose Local Min Wage (2026)",
    rateCents: 1845,
    citation: "SJMC Ch. 4.100 ($18.45/hr)",
  },
  ca_west_hollywood: {
    label: "West Hollywood Local Min Wage",
    rateCents: 1965,
    citation: "WHMC Ch. 5.130 ($19.65/hr)",
  },
};

export const MIN_WAGE_ALIASES = {
  statewide: "ca_statewide_2026",
  ca: "ca_statewide_2026",
  "2026": "ca_statewide_2026",
  ab1228: "ca_ab1228_fast_food",
  "fast-food": "ca_ab1228_fast_food",
  fastfood: "ca_ab1228_fast_food",
  "sb525-25": "ca_sb525_healthcare_25",
  sb525: "ca_sb525_healthcare_25",
  healthcare25: "ca_sb525_healthcare_25",
  "sb525-24": "ca_sb525_healthcare_24",
  healthcare24: "ca_sb525_healthcare_24",
  "sb525-23": "ca_sb525_healthcare_23",
  healthcare23: "ca_sb525_healthcare_23",
  sf: "ca_san_francisco",
  "san-francisco": "ca_san_francisco",
  la: "ca_los_angeles_city",
  "los-angeles": "ca_los_angeles_city",
  sj: "ca_san_jose",
  "san-jose": "ca_san_jose",
  weho: "ca_west_hollywood",
  "west-hollywood": "ca_west_hollywood",
};

export const PAGA_TIER_CONFIG = {
  default_100: {
    label: "Standard PAGA Default ($100 / emp / pay period)",
    ratePerPeriodCents: 10000,
    citation: "Lab. Code §2699(f)(2)(A) — Default Statutory Penalty",
  },
  isolated_50: {
    label: "Isolated / Short-Duration ($50 / emp / pay period)",
    ratePerPeriodCents: 5000,
    citation: "Lab. Code §2699(f)(2)(A)(ii) — <=30 Days or 4 Pay Periods",
  },
  technical_25: {
    label: "Wage Statement Technical ($25 / emp / pay period)",
    ratePerPeriodCents: 2500,
    citation: "Lab. Code §2699(f)(2)(A)(i) — §226(a) Easily Determinable",
  },
  malicious_200: {
    label: "Malicious / Prior 5-Yr Finding ($200 / emp / pay period)",
    ratePerPeriodCents: 20000,
    citation: "Lab. Code §2699(f)(2)(B) — Enhanced Repeat / Malicious Tier",
  },
};

export const PAGA_TIER_ALIASES = {
  default: "default_100",
  "100": "default_100",
  isolated: "isolated_50",
  "50": "isolated_50",
  technical: "technical_25",
  "25": "technical_25",
  malicious: "malicious_200",
  repeat: "malicious_200",
  "200": "malicious_200",
};

/** 2026 California White-Collar Exempt Salary Threshold = 2 × $16.90 × 2,080 = $70,304.00/yr */
export const CA_2026_STATEWIDE_MIN_WAGE_CENTS = 1690;
export const CA_2026_EXEMPT_ANNUAL_CENTS = 7_030_400; // $70,304.00
export const CA_2026_EXEMPT_MONTHLY_CENTS = 585_867; // $5,858.67
export const CA_2026_EXEMPT_WEEKLY_CENTS = 135_200; // $1,352.00

/** 2026 Computer Software Professional Exemption (Lab. Code §515.5) */
export const CA_2026_COMPUTER_PRO_ANNUAL_CENTS = 11_865_743; // $118,657.43
export const CA_2026_COMPUTER_PRO_MONTHLY_CENTS = 988_813; // $9,888.13
export const CA_2026_COMPUTER_PRO_WEEKLY_CENTS = 228_187; // $2,281.87

export const DEFAULT_ASSUMPTIONS = {
  entityName: "California Employer Audit Sample",
  auditPeriodLabel: "2026 Payroll Compliance Audit",
  workweekStartDay: 0,
  minWageJurisdiction: "ca_statewide_2026",
  isAws4x10: false,
  wageStatementPayPeriods: 10,
  pagaAggrievedEmployees: 50,
  pagaPayPeriods: 26,
  pagaIsWeeklyPayroll: false,
  pagaTier: "default_100",
  exemptSampleTitle: "Salaried Exempt Role",
  exemptAnnualSalaryCents: CA_2026_EXEMPT_ANNUAL_CENTS,
  exemptIsComputerPro: false,
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Exact integer half-up division (safe for positive and negative values, zero float drift) */
export function roundDivInt(numerator, denominator) {
  if (denominator === 0 || numerator === 0) return 0;
  const neg = (numerator < 0) !== (denominator < 0);
  const absNum = BigInt(Math.abs(Math.trunc(numerator)));
  const absDen = BigInt(Math.abs(Math.trunc(denominator)));
  const q = (absNum * 2n + absDen) / (absDen * 2n);
  const result = Number(q);
  return neg ? -result : result;
}

/** Parse dollar string or number (e.g. "$22.50", "1,250.00") into integer cents */
export function parseDollarsToCents(raw) {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return Math.round(raw * 100);
  }
  const clean = String(raw ?? "").replace(/[$,\s]/g, "");
  if (!clean) return 0;
  const n = Number(clean);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

/** Resolve jurisdiction ID or alias to a canonical CA_MIN_WAGE_TIERS key (or null if invalid) */
export function resolveMinWageJurisdiction(raw) {
  if (!raw) return null;
  const key = String(raw).trim().toLowerCase();
  if (CA_MIN_WAGE_TIERS[key]) return key;
  if (MIN_WAGE_ALIASES[key]) return MIN_WAGE_ALIASES[key];
  const underscored = key.replace(/-/g, "_");
  if (CA_MIN_WAGE_TIERS[underscored]) return underscored;
  return null;
}

/** Resolve PAGA tier ID or alias to a canonical PAGA_TIER_CONFIG key (or null if invalid) */
export function resolvePagaTier(raw) {
  if (!raw) return null;
  const key = String(raw).trim().toLowerCase();
  if (PAGA_TIER_CONFIG[key]) return key;
  if (PAGA_TIER_ALIASES[key]) return PAGA_TIER_ALIASES[key];
  const underscored = key.replace(/-/g, "_");
  if (PAGA_TIER_CONFIG[underscored]) return underscored;
  return null;
}

/** Parse "HH:MM" (24h) into integer minutes since midnight [0..1440], or null if empty/invalid */
export function parseTimeToMinutes(hhmm) {
  const clean = (hhmm || "").trim();
  if (!clean) return null;
  const match = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 24 || m < 0 || m > 59) {
    return null;
  }
  if (h === 24 && m > 0) return null;
  return h * 60 + m;
}

/** Compute elapsed minutes between start and end (wrapping past midnight if end < start) */
export function diffMinutesWrap(startMin, endMin) {
  if (endMin >= startMin) return endMin - startMin;
  return endMin + 1440 - startMin;
}

/** Parse YYYY-MM-DD strictly in UTC to avoid local timezone drift */
function parseUtcDate(dateStr) {
  const m = (dateStr || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return new Date(Date.UTC(2026, 0, 1));
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function formatUtcDate(d) {
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

/** Compute the California workweek start key (YYYY-MM-DD) for a date */
export function getWorkweekKey(dateStr, workweekStartDay) {
  const d = parseUtcDate(dateStr);
  const dow = d.getUTCDay(); // 0=Sun..6=Sat
  const offset = (dow - workweekStartDay + 7) % 7;
  const start = new Date(d.getTime() - offset * 86_400_000);
  return formatUtcDate(start);
}

/** Compute integer offset [0..6] of date inside its workweek */
function getDayIndexInWorkweek(dateStr, workweekStartDay) {
  const d = parseUtcDate(dateStr);
  return (d.getUTCDay() - workweekStartDay + 7) % 7;
}

/** Required California paid 10-min rest breaks (IWC Wage Orders / Brinker Restaurant Corp.) */
export function requiredRestBreaksForMinutes(workedMinutes) {
  if (workedMinutes < 210) return 0; // < 3.5 hours
  if (workedMinutes <= 360) return 1; // 3.5h to 6.0h
  if (workedMinutes <= 600) return 2; // > 6.0h to 10.0h
  if (workedMinutes <= 840) return 3; // > 10.0h to 14.0h
  return 4; // > 14.0h
}

/** Lab. Code §226(e) Wage Statement Penalty: $50 initial + $100 each subsequent, capped at $4,000 */
export function computeSection226PenaltyCents(affectedPayPeriods) {
  const p = Math.max(0, Math.trunc(affectedPayPeriods));
  if (p === 0) return 0;
  const raw = 5000 + (p - 1) * 10000;
  return Math.min(400000, raw);
}

/** Lab. Code §203 Waiting-Time Penalty: Daily Wage Rate × min(30, unpaidCalendarDays) */
export function computeSection203PenaltyCents(dailyWageRateCents, unpaidDays) {
  const days = Math.max(0, Math.min(30, Math.trunc(unpaidDays)));
  if (days === 0 || dailyWageRateCents <= 0) return 0;
  return Math.trunc(dailyWageRateCents) * days;
}

/** Compute 2024 PAGA Reform (AB 2288 / SB 92) Exposure Bands */
export function computePagaReformBands(
  aggrievedEmployees,
  payPeriods,
  tier,
  isWeeklyPayroll
) {
  const emps = Math.max(0, Math.trunc(aggrievedEmployees));
  const periods = Math.max(0, Math.trunc(payPeriods));
  const cfg = PAGA_TIER_CONFIG[tier] || PAGA_TIER_CONFIG.default_100;
  const baseRateCents = cfg.ratePerPeriodCents;
  // AB 2288 Weekly Payroll Equity Adjustment: 50% reduction so 52-period weekly employers match 26-period biweekly employers
  const effectiveRateCents = isWeeklyPayroll
    ? roundDivInt(baseRateCents, 2)
    : baseRateCents;

  const uncappedCents = emps * periods * effectiveRateCents;
  const postNotice30Cents = roundDivInt(uncappedCents * 30, 100);
  const preNotice15Cents = roundDivInt(uncappedCents * 15, 100);

  const makeBand = (
    id,
    label,
    capPct,
    reductionPct,
    statutoryBasis,
    totalPenaltyCents
  ) => {
    const lwdaShare65Cents = roundDivInt(totalPenaltyCents * 65, 100);
    const employeeShare35Cents = totalPenaltyCents - lwdaShare65Cents;
    return {
      id,
      label,
      capPct,
      reductionPct,
      statutoryBasis,
      totalPenaltyCents,
      lwdaShare65Cents,
      employeeShare35Cents,
      savingsVsUncappedCents: uncappedCents - totalPenaltyCents,
    };
  };

  return {
    baseRateCents,
    effectiveRateCents,
    bands: [
      makeBand(
        "uncapped_100",
        "Uncapped Baseline (No Cure / No Reasonable Steps)",
        100,
        0,
        "Lab. Code §2699(f) — 100% Baseline Exposure",
        uncappedCents
      ),
      makeBand(
        "post_notice_30",
        "Post-Notice 60-Day Cure (70% Reduction → 30% Cap)",
        30,
        70,
        "Lab. Code §2699(h) — All Reasonable Steps Within 60 Days of LWDA Notice",
        postNotice30Cents
      ),
      makeBand(
        "pre_notice_15",
        "Pre-Notice Compliance (85% Reduction → 15% Cap)",
        15,
        85,
        "Lab. Code §2699(g) — Periodic Audits, Lawful Policies & Training Prior to Notice",
        preNotice15Cents
      ),
    ],
  };
}

/** 2026 California White-Collar & Computer Professional Exempt Salary Threshold Audit */
export function evaluateExemptSalaryThreshold(
  title,
  annualSalaryCents,
  isComputerPro
) {
  const cleanAnnual = Math.max(0, Math.trunc(annualSalaryCents));
  const statutoryMinAnnualCents = isComputerPro
    ? CA_2026_COMPUTER_PRO_ANNUAL_CENTS
    : CA_2026_EXEMPT_ANNUAL_CENTS;
  const statutoryMinMonthlyCents = isComputerPro
    ? CA_2026_COMPUTER_PRO_MONTHLY_CENTS
    : CA_2026_EXEMPT_MONTHLY_CENTS;
  const statutoryMinWeeklyCents = isComputerPro
    ? CA_2026_COMPUTER_PRO_WEEKLY_CENTS
    : CA_2026_EXEMPT_WEEKLY_CENTS;

  const passesSalaryTest = cleanAnnual >= statutoryMinAnnualCents;
  return {
    title: (title || "").trim() || "Salaried Exempt Role",
    annualSalaryCents: cleanAnnual,
    monthlySalaryCents: roundDivInt(cleanAnnual, 12),
    weeklySalaryCents: roundDivInt(cleanAnnual, 52),
    statutoryMinAnnualCents,
    statutoryMinMonthlyCents,
    statutoryMinWeeklyCents,
    standardLabel: isComputerPro
      ? "Lab. Code §515.5 Computer Software Professional (2026: $118,657.43/yr)"
      : "Lab. Code §515 White-Collar Exempt (2 × $16.90/hr × 2,080h = $70,304.00/yr)",
    passesSalaryTest,
    annualShortfallCents: passesSalaryTest
      ? 0
      : statutoryMinAnnualCents - cleanAnnual,
  };
}

/** Normalize raw assumptions object into a complete AuditAssumptions payload */
export function normalizeAssumptions(raw = {}) {
  const merged = { ...DEFAULT_ASSUMPTIONS, ...(raw || {}) };
  const resolvedJurisdiction =
    resolveMinWageJurisdiction(merged.minWageJurisdiction) ||
    "ca_statewide_2026";
  const resolvedTier = resolvePagaTier(merged.pagaTier) || "default_100";
  const exemptAnnualSalaryCents =
    raw && raw.exemptAnnualSalaryCents !== undefined
      ? Math.max(0, Math.trunc(Number(raw.exemptAnnualSalaryCents) || 0))
      : raw && raw.exemptAnnualSalary !== undefined
      ? parseDollarsToCents(raw.exemptAnnualSalary)
      : merged.exemptAnnualSalaryCents;

  return {
    entityName: String(merged.entityName || DEFAULT_ASSUMPTIONS.entityName),
    auditPeriodLabel: String(
      merged.auditPeriodLabel || DEFAULT_ASSUMPTIONS.auditPeriodLabel
    ),
    workweekStartDay: Number(merged.workweekStartDay) === 1 ? 1 : 0,
    minWageJurisdiction: resolvedJurisdiction,
    isAws4x10: Boolean(merged.isAws4x10),
    wageStatementPayPeriods: Math.max(
      0,
      Math.trunc(Number(merged.wageStatementPayPeriods) || 0)
    ),
    pagaAggrievedEmployees: Math.max(
      0,
      Math.trunc(Number(merged.pagaAggrievedEmployees) || 0)
    ),
    pagaPayPeriods: Math.max(0, Math.trunc(Number(merged.pagaPayPeriods) || 0)),
    pagaIsWeeklyPayroll: Boolean(merged.pagaIsWeeklyPayroll),
    pagaTier: resolvedTier,
    exemptSampleTitle: String(
      merged.exemptSampleTitle || DEFAULT_ASSUMPTIONS.exemptSampleTitle
    ),
    exemptAnnualSalaryCents,
    exemptIsComputerPro: Boolean(merged.exemptIsComputerPro),
  };
}

/** Normalize a JSON shift entry (accepts cents fields or dollar convenience fields) */
export function normalizeShiftInput(raw = {}, idx = 0) {
  const baseRateCents =
    raw.baseRateCents !== undefined
      ? Math.max(0, Math.trunc(Number(raw.baseRateCents) || 0))
      : raw.baseRate !== undefined
      ? parseDollarsToCents(raw.baseRate)
      : 2000;

  const flatSumBonusCents =
    raw.flatSumBonusCents !== undefined
      ? Math.max(0, Math.trunc(Number(raw.flatSumBonusCents) || 0))
      : raw.flatSumBonus !== undefined
      ? parseDollarsToCents(raw.flatSumBonus)
      : 0;

  const productionBonusCents =
    raw.productionBonusCents !== undefined
      ? Math.max(0, Math.trunc(Number(raw.productionBonusCents) || 0))
      : raw.productionBonus !== undefined
      ? parseDollarsToCents(raw.productionBonus)
      : 0;

  const paidMealPremiumCents =
    raw.paidMealPremiumCents !== undefined
      ? Math.max(0, Math.trunc(Number(raw.paidMealPremiumCents) || 0))
      : raw.paidMealPremium !== undefined
      ? parseDollarsToCents(raw.paidMealPremium)
      : 0;

  const paidRestPremiumCents =
    raw.paidRestPremiumCents !== undefined
      ? Math.max(0, Math.trunc(Number(raw.paidRestPremiumCents) || 0))
      : raw.paidRestPremium !== undefined
      ? parseDollarsToCents(raw.paidRestPremium)
      : 0;

  return {
    id: String(raw.id || `sh-${idx + 1}`),
    employee: String(raw.employee || `Employee #${idx + 1}`),
    role: String(raw.role || "Non-Exempt Staff"),
    date: String(raw.date || "2026-03-02"),
    clockIn: String(raw.clockIn || "08:00"),
    meal1Out: String(raw.meal1Out ?? ""),
    meal1In: String(raw.meal1In ?? ""),
    meal2Out: String(raw.meal2Out ?? ""),
    meal2In: String(raw.meal2In ?? ""),
    clockOut: String(raw.clockOut || "16:30"),
    baseRateCents,
    flatSumBonusCents,
    productionBonusCents,
    meal1Waived: Boolean(raw.meal1Waived),
    meal2Waived: Boolean(raw.meal2Waived),
    restBreaksTaken:
      raw.restBreaksTaken !== undefined
        ? Math.max(0, Math.trunc(Number(raw.restBreaksTaken) || 0))
        : 2,
    paidMealPremiumCents,
    paidRestPremiumCents,
    separatedUnpaidDays: Math.max(
      0,
      Math.min(30, Math.trunc(Number(raw.separatedUnpaidDays) || 0))
    ),
  };
}

function parseShiftTimingAndBreaks(shift, workweekStartDay) {
  const workweekKey = getWorkweekKey(shift.date, workweekStartDay);
  const d = parseUtcDate(shift.date);
  const dayOfWeekLabel = DAY_LABELS[d.getUTCDay()];
  const dayIdxInWeek = getDayIndexInWorkweek(shift.date, workweekStartDay);

  const inMin = parseTimeToMinutes(shift.clockIn) ?? 480; // 08:00 fallback
  const outMin = parseTimeToMinutes(shift.clockOut) ?? 990; // 16:30 fallback
  const grossShiftMinutes = diffMinutesWrap(inMin, outMin);

  const m1Out = parseTimeToMinutes(shift.meal1Out);
  const m1In = parseTimeToMinutes(shift.meal1In);
  const hasMeal1 = m1Out !== null && m1In !== null;
  const meal1DurationMinutes = hasMeal1 ? diffMinutesWrap(m1Out, m1In) : 0;
  const minutesBeforeMeal1 = hasMeal1 ? diffMinutesWrap(inMin, m1Out) : null;

  const m2Out = parseTimeToMinutes(shift.meal2Out);
  const m2In = parseTimeToMinutes(shift.meal2In);
  const hasMeal2 = m2Out !== null && m2In !== null;
  const meal2DurationMinutes = hasMeal2 ? diffMinutesWrap(m2Out, m2In) : 0;
  const workedMinutesBeforeMeal2 = hasMeal2
    ? Math.max(0, diffMinutesWrap(inMin, m2Out) - meal1DurationMinutes)
    : null;

  const workedMinutes = Math.max(
    0,
    grossShiftMinutes - meal1DurationMinutes - meal2DurationMinutes
  );

  // 1st Meal Period Compliance (Lab. Code §512(a); Brinker; Donohue v. AMN Services)
  const meal1Required = workedMinutes > 300; // > 5.0 hours
  let meal1Violation = false;
  let meal1Reason = "Not required (<=5.0h shift)";

  if (meal1Required) {
    if (shift.meal1Waived && workedMinutes <= 360) {
      meal1Violation = false;
      meal1Reason = "Validly waived (shift <=6.0h)";
    } else if (!hasMeal1) {
      meal1Violation = true;
      meal1Reason = shift.meal1Waived
        ? "Invalid 1st meal waiver (shift >6.0h) & missed meal"
        : "Missed 1st meal (>5.0h shift)";
    } else if (minutesBeforeMeal1 !== null && minutesBeforeMeal1 > 300) {
      meal1Violation = true;
      meal1Reason = `Late 1st meal (started at ${formatMinutesAsClock(
        minutesBeforeMeal1
      )}, past 5:00 limit)`;
    } else if (meal1DurationMinutes < 30) {
      meal1Violation = true;
      meal1Reason = `Short 1st meal (${meal1DurationMinutes}m < 30m statutory minimum)`;
    } else {
      meal1Violation = false;
      meal1Reason = `Compliant (${meal1DurationMinutes}m @ ${formatMinutesAsClock(
        minutesBeforeMeal1 ?? 0
      )})`;
    }
  }

  // 2nd Meal Period Compliance (Lab. Code §512(a))
  const meal2Required = workedMinutes > 600; // > 10.0 hours
  let meal2Violation = false;
  let meal2Reason = "Not required (<=10.0h shift)";

  if (meal2Required) {
    const canLawfullyWaiveMeal2 =
      shift.meal2Waived && workedMinutes <= 720 && !shift.meal1Waived && hasMeal1;
    if (canLawfullyWaiveMeal2) {
      meal2Violation = false;
      meal2Reason = "Validly waived (<=12.0h & 1st meal taken)";
    } else if (!hasMeal2) {
      meal2Violation = true;
      if (shift.meal2Waived && workedMinutes > 720) {
        meal2Reason = "Invalid 2nd meal waiver (shift >12.0h)";
      } else if (shift.meal2Waived && (shift.meal1Waived || !hasMeal1)) {
        meal2Reason = "Invalid 2nd meal waiver (1st meal was not taken)";
      } else {
        meal2Reason = "Missed 2nd meal (>10.0h shift)";
      }
    } else if (
      workedMinutesBeforeMeal2 !== null &&
      workedMinutesBeforeMeal2 > 600
    ) {
      meal2Violation = true;
      meal2Reason = `Late 2nd meal (started after ${formatMinutesAsClock(
        workedMinutesBeforeMeal2
      )} worked, past 10:00 limit)`;
    } else if (meal2DurationMinutes < 30) {
      meal2Violation = true;
      meal2Reason = `Short 2nd meal (${meal2DurationMinutes}m < 30m minimum)`;
    } else {
      meal2Violation = false;
      meal2Reason = `Compliant (${meal2DurationMinutes}m @ ${formatMinutesAsClock(
        workedMinutesBeforeMeal2 ?? 0
      )})`;
    }
  }

  // Rest Break Compliance (10 min per 4h or major fraction thereof)
  const requiredRestBreaks = requiredRestBreaksForMinutes(workedMinutes);
  const taken = Math.max(0, Math.trunc(shift.restBreaksTaken));
  const restViolation = taken < requiredRestBreaks;
  const restReason =
    requiredRestBreaks === 0
      ? "Not required (<3.5h shift)"
      : restViolation
      ? `Missed ${requiredRestBreaks - taken} of ${requiredRestBreaks} paid 10m rest break(s)`
      : `Compliant (${taken}/${requiredRestBreaks} taken)`;

  return {
    input: shift,
    workweekKey,
    dayIdxInWeek,
    dayOfWeekLabel,
    grossShiftMinutes,
    meal1DurationMinutes,
    meal2DurationMinutes,
    workedMinutes,
    minutesBeforeMeal1,
    workedMinutesBeforeMeal2,
    meal1Required,
    meal1Violation,
    meal1Reason,
    meal2Required,
    meal2Violation,
    meal2Reason,
    requiredRestBreaks,
    restViolation,
    restReason,
  };
}

/** Main 100% Local Integer-Cent California Wage & Hour Audit Engine */
export function computeCaliforniaWageAudit(shiftsInput, assumptionsInput) {
  const assumptions = normalizeAssumptions(assumptionsInput);
  const minWageCfg =
    CA_MIN_WAGE_TIERS[assumptions.minWageJurisdiction] ||
    CA_MIN_WAGE_TIERS.ca_statewide_2026;
  const applicableMinWageCents = minWageCfg.rateCents;

  const normalizedShifts = (shiftsInput || []).map((s, idx) =>
    normalizeShiftInput(s, idx)
  );
  const parsedShifts = normalizedShifts.map((s) =>
    parseShiftTimingAndBreaks(s, assumptions.workweekStartDay)
  );

  // Group shifts by Employee + Workweek
  const groupMap = new Map();
  for (const ps of parsedShifts) {
    const empKey = ps.input.employee.trim() || "Unnamed Employee";
    const key = `${empKey}|||${ps.workweekKey}`;
    const list = groupMap.get(key) || [];
    list.push(ps);
    groupMap.set(key, list);
  }

  const shiftAuditById = new Map();
  const workweeks = [];

  // Process each Employee-Workweek deterministically
  for (const [, groupShifts] of groupMap.entries()) {
    // Chronological sort within workweek
    groupShifts.sort((a, b) => {
      if (a.input.date !== b.input.date) {
        return a.input.date.localeCompare(b.input.date);
      }
      return (a.input.clockIn || "").localeCompare(b.input.clockIn || "");
    });

    // Determine if employee worked ALL 7 days of the workweek (0..6)
    const distinctDayIndices = new Set();
    for (const s of groupShifts) {
      if (s.workedMinutes > 0) {
        distinctDayIndices.add(s.dayIdxInWeek);
      }
    }
    const workedAllSevenDays = distinctDayIndices.size === 7;

    // Track daily cumulative worked minutes per date (handles split shifts on same workday!)
    const dailyCumulativeMin = new Map();
    // Track weekly cumulative straight-time minutes (anti-pyramiding per DLSE §49.2.1!)
    let weeklyStraightCumulativeMin = 0;

    // Daily straight-time cap: 480m (8h) standard Lab. Code §510, or 600m (10h) under AWS 4x10
    const dailyStraightCap = assumptions.isAws4x10 ? 600 : 480;
    const dailyDoubleTimeStart = 720; // >12h always 2.0x Double-Time
    const weeklyStraightCap = 2400; // 40.0 hours

    const allocations = [];

    for (const ps of groupShifts) {
      const date = ps.input.date;
      const isSeventh = workedAllSevenDays && ps.dayIdxInWeek === 6;
      const priorDaily = dailyCumulativeMin.get(date) || 0;
      const shiftMin = ps.workedMinutes;
      dailyCumulativeMin.set(date, priorDaily + shiftMin);

      let straightCand = 0;
      let dailyOt = 0;
      let dailyDt = 0;
      let seventhOt = 0;
      let seventhDt = 0;
      let weeklyOt = 0;

      if (isSeventh) {
        // 7th Consecutive Workday in Workweek (Lab. Code §510(a)):
        // First 8.0h (480m) at 1.5x OT; >8.0h at 2.0x Double-Time
        const segStart = priorDaily;
        const segEnd = priorDaily + shiftMin;
        seventhOt = Math.max(0, Math.min(segEnd, 480) - Math.min(segStart, 480));
        seventhDt = Math.max(0, segEnd - Math.max(segStart, 480));
      } else {
        // Standard Days 1-6:
        // [0..dailyStraightCap] = Straight-time candidate
        // [dailyStraightCap..720] = Daily 1.5x OT
        // [720..inf] = Daily 2.0x Double-Time
        const segStart = priorDaily;
        const segEnd = priorDaily + shiftMin;

        straightCand = Math.max(
          0,
          Math.min(segEnd, dailyStraightCap) - Math.min(segStart, dailyStraightCap)
        );
        dailyOt = Math.max(
          0,
          Math.min(segEnd, dailyDoubleTimeStart) -
            Math.max(segStart, dailyStraightCap)
        );
        dailyDt = Math.max(0, segEnd - Math.max(segStart, dailyDoubleTimeStart));

        // Anti-pyramiding weekly >40h threshold: ONLY straight-time candidate minutes count toward 40h!
        const remainingWeeklyStraight = Math.max(
          0,
          weeklyStraightCap - weeklyStraightCumulativeMin
        );
        const actualStraight = Math.min(straightCand, remainingWeeklyStraight);
        weeklyOt = straightCand - actualStraight;
        straightCand = actualStraight;
        weeklyStraightCumulativeMin += actualStraight;
      }

      const rawRate = Math.max(0, Math.trunc(ps.input.baseRateCents));
      const minWageShortfallPerHourCents = Math.max(
        0,
        applicableMinWageCents - rawRate
      );
      const effectiveBaseRateCents = Math.max(rawRate, applicableMinWageCents);
      const minWageBackpayCents =
        minWageShortfallPerHourCents > 0
          ? roundDivInt(minWageShortfallPerHourCents * shiftMin, 60)
          : 0;

      allocations.push({
        ps,
        isSeventhConsecutiveDay: isSeventh,
        straightTimeMinutes: straightCand,
        dailyOtMinutes: dailyOt,
        weeklyOtMinutes: weeklyOt,
        seventhDayOtMinutes: seventhOt,
        dailyDtMinutes: dailyDt,
        seventhDayDtMinutes: seventhDt,
        effectiveBaseRateCents,
        minWageShortfallPerHourCents,
        minWageBackpayCents,
      });
    }

    // Aggregate Employee-Workweek totals for RROP (*Ferra* & *Alvarado*)
    let totalWorkedMinutes = 0;
    let totalStraightMinutes = 0;
    let totalOtMinutes = 0;
    let totalDtMinutes = 0;
    let baseEarningsAllHoursCents = 0;
    let flatSumBonusCents = 0;
    let productionBonusCents = 0;
    let workweekMinWageBackpayCents = 0;

    for (const a of allocations) {
      const m = a.ps.workedMinutes;
      totalWorkedMinutes += m;
      totalStraightMinutes += a.straightTimeMinutes;
      totalOtMinutes +=
        a.dailyOtMinutes + a.weeklyOtMinutes + a.seventhDayOtMinutes;
      totalDtMinutes += a.dailyDtMinutes + a.seventhDayDtMinutes;

      // Use statutory floor (effectiveBaseRateCents) so OT & RROP are never unlawfully depressed below min wage
      baseEarningsAllHoursCents += roundDivInt(a.effectiveBaseRateCents * m, 60);
      flatSumBonusCents += Math.max(0, Math.trunc(a.ps.input.flatSumBonusCents));
      productionBonusCents += Math.max(
        0,
        Math.trunc(a.ps.input.productionBonusCents)
      );
      workweekMinWageBackpayCents += a.minWageBackpayCents;
    }

    const weightedBaseRateCents =
      totalWorkedMinutes > 0
        ? roundDivInt(baseEarningsAllHoursCents * 60, totalWorkedMinutes)
        : allocations[0]?.effectiveBaseRateCents ?? applicableMinWageCents;

    // Production/percentage/commission/shift-diff bonus -> divided by TOTAL hours worked
    const productionHourlyIncrementCents =
      totalWorkedMinutes > 0 && productionBonusCents > 0
        ? roundDivInt(productionBonusCents * 60, totalWorkedMinutes)
        : 0;

    // Alvarado v. Dart Container (2018) 4 Cal.5th 542:
    // Flat-sum nondiscretionary bonus -> divided by NON-OVERTIME (straight-time) hours actually worked!
    const flatSumDivisorMinutes =
      totalStraightMinutes > 0 ? totalStraightMinutes : totalWorkedMinutes;
    const flatSumHourlyIncrementCents =
      flatSumDivisorMinutes > 0 && flatSumBonusCents > 0
        ? roundDivInt(flatSumBonusCents * 60, flatSumDivisorMinutes)
        : 0;

    // Ferra v. Loews Hollywood Hotel (2021) 11 Cal.5th 858:
    // Regular Rate of Pay (RROP) for §226.7 Meal & Rest Break Premiums includes weighted base + production + flat-sum increments
    const blendedRropCents =
      weightedBaseRateCents +
      productionHourlyIncrementCents +
      flatSumHourlyIncrementCents;

    // Exact Overtime & Double-Time Premiums (integer-cent math)
    // 1. Base hourly earnings already paid 1.0x for all hours; OT adds 0.5x half-time, DT adds 1.0x single-time
    const otBaseHalfTimePremiumCents = roundDivInt(
      weightedBaseRateCents * totalOtMinutes,
      120
    );
    const dtBaseSingleTimePremiumCents = roundDivInt(
      weightedBaseRateCents * totalDtMinutes,
      60
    );

    // 2. Production/commission bonus covers all hours at 1.0x; OT adds 0.5x, DT adds 1.0x
    const productionBonusOtPremiumCents = roundDivInt(
      productionHourlyIncrementCents * totalOtMinutes,
      120
    );
    const productionBonusDtPremiumCents = roundDivInt(
      productionHourlyIncrementCents * totalDtMinutes,
      60
    );

    // 3. Alvarado v. Dart Container: Flat-sum bonus ONLY covers non-overtime hours,
    //    so OT hours receive full 1.5x of flatSumHourlyIncrement, and DT hours receive full 2.0x!
    const alvaradoFlatSumOtPremiumCents = roundDivInt(
      flatSumHourlyIncrementCents * 3 * totalOtMinutes,
      120
    );
    const alvaradoFlatSumDtPremiumCents = roundDivInt(
      flatSumHourlyIncrementCents * 2 * totalDtMinutes,
      60
    );

    const totalOtAndDtPremiumCents =
      otBaseHalfTimePremiumCents +
      dtBaseSingleTimePremiumCents +
      productionBonusOtPremiumCents +
      productionBonusDtPremiumCents +
      alvaradoFlatSumOtPremiumCents +
      alvaradoFlatSumDtPremiumCents;

    const totalGrossEarnedCents =
      baseEarningsAllHoursCents +
      flatSumBonusCents +
      productionBonusCents +
      totalOtAndDtPremiumCents;

    // Enforce UPS v. Superior Court (2011) 196 Cal.App.4th 57:
    // Cap at max 1 Meal Premium (1h RROP) + max 1 Rest Premium (1h RROP) per WORKDAY
    const mealPremiumAwardedDates = new Set();
    const restPremiumAwardedDates = new Set();

    let wwMealPremiumCount = 0;
    let wwRestPremiumCount = 0;
    let wwMealPremiumOwedCents = 0;
    let wwRestPremiumOwedCents = 0;
    let wwUnpaidMealPremiumCents = 0;
    let wwUnpaidRestPremiumCents = 0;
    let wwFerraDeltaCents = 0;

    for (const a of allocations) {
      const ps = a.ps;
      const date = ps.input.date;
      const hasAnyMealBreach = ps.meal1Violation || ps.meal2Violation;

      let mealPremiumOwedCents = 0;
      if (hasAnyMealBreach && !mealPremiumAwardedDates.has(date)) {
        mealPremiumAwardedDates.add(date);
        mealPremiumOwedCents = blendedRropCents;
        wwMealPremiumCount += 1;
        wwMealPremiumOwedCents += mealPremiumOwedCents;
      }

      let restPremiumOwedCents = 0;
      if (ps.restViolation && !restPremiumAwardedDates.has(date)) {
        restPremiumAwardedDates.add(date);
        restPremiumOwedCents = blendedRropCents;
        wwRestPremiumCount += 1;
        wwRestPremiumOwedCents += restPremiumOwedCents;
      }

      const paidMeal = Math.max(0, Math.trunc(ps.input.paidMealPremiumCents));
      const paidRest = Math.max(0, Math.trunc(ps.input.paidRestPremiumCents));
      const unpaidMeal = Math.max(0, mealPremiumOwedCents - paidMeal);
      const unpaidRest = Math.max(0, restPremiumOwedCents - paidRest);

      const ferraPerPremiumUplift = Math.max(
        0,
        blendedRropCents - a.effectiveBaseRateCents
      );
      let ferraDelta = 0;
      if (mealPremiumOwedCents > 0 && ferraPerPremiumUplift > 0) {
        ferraDelta += Math.min(unpaidMeal, ferraPerPremiumUplift);
      }
      if (restPremiumOwedCents > 0 && ferraPerPremiumUplift > 0) {
        ferraDelta += Math.min(unpaidRest, ferraPerPremiumUplift);
      }

      wwUnpaidMealPremiumCents += unpaidMeal;
      wwUnpaidRestPremiumCents += unpaidRest;
      wwFerraDeltaCents += ferraDelta;

      const violationCodes = [];
      if (ps.meal1Violation) violationCodes.push("MEAL-1");
      if (ps.meal2Violation) violationCodes.push("MEAL-2");
      if (ps.restViolation) violationCodes.push("REST");
      if (a.minWageShortfallPerHourCents > 0) violationCodes.push("MIN-WAGE");
      if (a.isSeventhConsecutiveDay) violationCodes.push("7TH-DAY");
      if (ferraDelta > 0 && (paidMeal > 0 || paidRest > 0)) {
        violationCodes.push("FERRA-DELTA");
      }

      const row = {
        id: ps.input.id,
        employee: ps.input.employee,
        role: ps.input.role,
        date: ps.input.date,
        workweekKey: ps.workweekKey,
        dayOfWeekLabel: ps.dayOfWeekLabel,
        isSeventhConsecutiveDay: a.isSeventhConsecutiveDay,
        clockIn: ps.input.clockIn,
        clockOut: ps.input.clockOut,
        meal1Out: ps.input.meal1Out,
        meal1In: ps.input.meal1In,
        meal2Out: ps.input.meal2Out,
        meal2In: ps.input.meal2In,
        grossShiftMinutes: ps.grossShiftMinutes,
        meal1DurationMinutes: ps.meal1DurationMinutes,
        meal2DurationMinutes: ps.meal2DurationMinutes,
        workedMinutes: ps.workedMinutes,
        minutesBeforeMeal1: ps.minutesBeforeMeal1,
        workedMinutesBeforeMeal2: ps.workedMinutesBeforeMeal2,
        straightTimeMinutes: a.straightTimeMinutes,
        dailyOtMinutes: a.dailyOtMinutes,
        weeklyOtMinutes: a.weeklyOtMinutes,
        seventhDayOtMinutes: a.seventhDayOtMinutes,
        dailyDtMinutes: a.dailyDtMinutes,
        seventhDayDtMinutes: a.seventhDayDtMinutes,
        totalOtMinutes:
          a.dailyOtMinutes + a.weeklyOtMinutes + a.seventhDayOtMinutes,
        totalDtMinutes: a.dailyDtMinutes + a.seventhDayDtMinutes,
        baseRateCents: ps.input.baseRateCents,
        applicableMinWageCents,
        minWageShortfallPerHourCents: a.minWageShortfallPerHourCents,
        minWageBackpayCents: a.minWageBackpayCents,
        workweekRropCents: blendedRropCents,
        meal1Required: ps.meal1Required,
        meal1Violation: ps.meal1Violation,
        meal1Reason: ps.meal1Reason,
        meal2Required: ps.meal2Required,
        meal2Violation: ps.meal2Violation,
        meal2Reason: ps.meal2Reason,
        requiredRestBreaks: ps.requiredRestBreaks,
        restBreaksTaken: ps.input.restBreaksTaken,
        restViolation: ps.restViolation,
        restReason: ps.restReason,
        mealPremiumOwedCents,
        restPremiumOwedCents,
        paidMealPremiumCents: paidMeal,
        paidRestPremiumCents: paidRest,
        unpaidMealPremiumCents: unpaidMeal,
        unpaidRestPremiumCents: unpaidRest,
        ferraUnderpaymentDeltaCents: ferraDelta,
        violationCodes,
      };
      shiftAuditById.set(row.id, row);
    }

    workweeks.push({
      employee: groupShifts[0].input.employee,
      role: groupShifts[0].input.role,
      workweekKey: groupShifts[0].workweekKey,
      daysWorked: distinctDayIndices.size,
      hasSeventhDay: workedAllSevenDays,
      totalWorkedMinutes,
      straightTimeMinutes: totalStraightMinutes,
      totalOtMinutes,
      totalDtMinutes,
      weightedBaseRateCents,
      flatSumBonusCents,
      productionBonusCents,
      flatSumHourlyIncrementCents,
      productionHourlyIncrementCents,
      blendedRropCents,
      baseEarningsAllHoursCents,
      otBaseHalfTimePremiumCents,
      dtBaseSingleTimePremiumCents,
      productionBonusOtPremiumCents,
      productionBonusDtPremiumCents,
      alvaradoFlatSumOtPremiumCents,
      alvaradoFlatSumDtPremiumCents,
      totalOtAndDtPremiumCents,
      totalGrossEarnedCents,
      mealPremiumCount: wwMealPremiumCount,
      restPremiumCount: wwRestPremiumCount,
      mealPremiumOwedCents: wwMealPremiumOwedCents,
      restPremiumOwedCents: wwRestPremiumOwedCents,
      unpaidMealPremiumCents: wwUnpaidMealPremiumCents,
      unpaidRestPremiumCents: wwUnpaidRestPremiumCents,
      ferraUnderpaymentDeltaCents: wwFerraDeltaCents,
      minWageBackpayCents: workweekMinWageBackpayCents,
    });
  }

  // Preserve original input order for shift table display
  const shifts = normalizedShifts.map((s) => shiftAuditById.get(s.id));

  workweeks.sort((a, b) => {
    const empCmp = a.employee.localeCompare(b.employee);
    if (empCmp !== 0) return empCmp;
    return a.workweekKey.localeCompare(b.workweekKey);
  });

  // Aggregate Employee-Level Statutory Penalties (§203 Waiting-Time, §226(e) Wage Statement, §1194.2 Liquidated Damages)
  const rawById = new Map(normalizedShifts.map((x) => [x.id, x]));
  const empMap = new Map();

  for (const s of shifts) {
    const raw = rawById.get(s.id);
    const key = s.employee.trim() || "Unnamed Employee";
    const entry = empMap.get(key) || {
      role: s.role,
      shifts: [],
      maxSeparatedDays: 0,
      rropSum: 0,
      rropCount: 0,
    };
    entry.shifts.push(s);
    entry.maxSeparatedDays = Math.max(
      entry.maxSeparatedDays,
      Math.max(0, Math.min(30, Math.trunc(raw?.separatedUnpaidDays ?? 0)))
    );
    entry.rropSum += s.workweekRropCents;
    entry.rropCount += 1;
    empMap.set(key, entry);
  }

  const employeePenalties = [];
  for (const [employee, data] of empMap.entries()) {
    const totalWorkedMin = data.shifts.reduce((acc, s) => acc + s.workedMinutes, 0);
    const totalShifts = data.shifts.length;
    const avgDailyMin =
      totalShifts > 0 ? roundDivInt(totalWorkedMin, totalShifts) : 480;
    const avgDailyHoursTenths = roundDivInt(avgDailyMin * 10, 60);
    const rropCents =
      data.rropCount > 0
        ? roundDivInt(data.rropSum, data.rropCount)
        : applicableMinWageCents;

    const unpaidBreakPremiumsCents = data.shifts.reduce(
      (acc, s) => acc + s.unpaidMealPremiumCents + s.unpaidRestPremiumCents,
      0
    );
    const minWageBackpayCents = data.shifts.reduce(
      (acc, s) => acc + s.minWageBackpayCents,
      0
    );
    const totalViolations = data.shifts.reduce(
      (acc, s) =>
        acc +
        (s.meal1Violation ? 1 : 0) +
        (s.meal2Violation ? 1 : 0) +
        (s.restViolation ? 1 : 0) +
        (s.minWageShortfallPerHourCents > 0 ? 1 : 0),
      0
    );

    const hasUnpaidWagesOrPremiums =
      unpaidBreakPremiumsCents > 0 || minWageBackpayCents > 0;

    // §203 Daily Wage Rate = avg daily hours × RROP
    const dailyWageRateCents = roundDivInt(rropCents * avgDailyMin, 60);
    // Per Naranjo v. Spectrum Security Services (2022) 13 Cal.5th 93, unpaid meal/rest premiums trigger §203 & §226!
    const section203PenaltyCents =
      data.maxSeparatedDays > 0 && hasUnpaidWagesOrPremiums
        ? computeSection203PenaltyCents(dailyWageRateCents, data.maxSeparatedDays)
        : 0;

    const hasWageStatementTrigger = hasUnpaidWagesOrPremiums;
    const affectedPayPeriods = hasWageStatementTrigger
      ? Math.max(1, Math.min(52, Math.trunc(assumptions.wageStatementPayPeriods)))
      : 0;
    const section226PenaltyCents =
      computeSection226PenaltyCents(affectedPayPeriods);

    // Lab. Code §1194.2 Liquidated Damages = 100% match of minimum wage shortfall
    const liquidatedDamagesCents = minWageBackpayCents;

    const totalEmployeeExposureCents =
      unpaidBreakPremiumsCents +
      minWageBackpayCents +
      liquidatedDamagesCents +
      section203PenaltyCents +
      section226PenaltyCents;

    employeePenalties.push({
      employee,
      role: data.role,
      totalShifts,
      totalViolations,
      avgDailyHoursTenths,
      rropCents,
      separatedUnpaidDays: data.maxSeparatedDays,
      dailyWageRateCents,
      section203PenaltyCents,
      hasWageStatementTrigger,
      affectedPayPeriods,
      section226PenaltyCents,
      minWageBackpayCents,
      liquidatedDamagesCents,
      unpaidBreakPremiumsCents,
      totalEmployeeExposureCents,
    });
  }

  employeePenalties.sort(
    (a, b) => b.totalEmployeeExposureCents - a.totalEmployeeExposureCents
  );

  // PAGA Reform (AB 2288 / SB 92) Calculation
  const pagaRes = computePagaReformBands(
    assumptions.pagaAggrievedEmployees,
    assumptions.pagaPayPeriods,
    assumptions.pagaTier,
    assumptions.pagaIsWeeklyPayroll
  );

  // 2026 Exempt Salary Threshold Audit
  const exemptAudit = evaluateExemptSalaryThreshold(
    assumptions.exemptSampleTitle,
    assumptions.exemptAnnualSalaryCents,
    assumptions.exemptIsComputerPro
  );

  // Rollup Totals
  const totalWorkedMinutes = shifts.reduce((acc, s) => acc + s.workedMinutes, 0);
  const totalStraightMinutes = shifts.reduce(
    (acc, s) => acc + s.straightTimeMinutes,
    0
  );
  const totalOtMinutes = shifts.reduce((acc, s) => acc + s.totalOtMinutes, 0);
  const totalDtMinutes = shifts.reduce((acc, s) => acc + s.totalDtMinutes, 0);
  const seventhDayShiftCount = shifts.filter(
    (s) => s.isSeventhConsecutiveDay
  ).length;

  const totalGrossWagesAndBonusesCents = workweeks.reduce(
    (acc, w) => acc + w.totalGrossEarnedCents,
    0
  );
  const totalOtAndDtPremiumCents = workweeks.reduce(
    (acc, w) => acc + w.totalOtAndDtPremiumCents,
    0
  );
  const alvaradoFlatSumExtraOtCents = workweeks.reduce(
    (acc, w) =>
      acc + w.alvaradoFlatSumOtPremiumCents + w.alvaradoFlatSumDtPremiumCents,
    0
  );

  const mealViolationCount = shifts.filter(
    (s) => s.meal1Violation || s.meal2Violation
  ).length;
  const restViolationCount = shifts.filter((s) => s.restViolation).length;
  const totalMealPremiumsOwedCents = shifts.reduce(
    (acc, s) => acc + s.mealPremiumOwedCents,
    0
  );
  const totalRestPremiumsOwedCents = shifts.reduce(
    (acc, s) => acc + s.restPremiumOwedCents,
    0
  );
  const totalUnpaidBreakPremiumsCents = shifts.reduce(
    (acc, s) => acc + s.unpaidMealPremiumCents + s.unpaidRestPremiumCents,
    0
  );
  const totalFerraUnderpaymentDeltaCents = shifts.reduce(
    (acc, s) => acc + s.ferraUnderpaymentDeltaCents,
    0
  );
  const totalMinWageBackpayCents = shifts.reduce(
    (acc, s) => acc + s.minWageBackpayCents,
    0
  );
  const totalLiquidatedDamagesCents = employeePenalties.reduce(
    (acc, e) => acc + e.liquidatedDamagesCents,
    0
  );
  const totalSection203Cents = employeePenalties.reduce(
    (acc, e) => acc + e.section203PenaltyCents,
    0
  );
  const totalSection226Cents = employeePenalties.reduce(
    (acc, e) => acc + e.section226PenaltyCents,
    0
  );

  const totalDirectWageAndStatutoryExposureCents =
    totalUnpaidBreakPremiumsCents +
    totalMinWageBackpayCents +
    totalLiquidatedDamagesCents +
    totalSection203Cents +
    totalSection226Cents;

  const pagaUncappedCents = pagaRes.bands[0].totalPenaltyCents;
  const pagaPostNotice30Cents = pagaRes.bands[1].totalPenaltyCents;
  const pagaPreNotice15Cents = pagaRes.bands[2].totalPenaltyCents;
  const pagaMaxCureSavingsCents = pagaUncappedCents - pagaPreNotice15Cents;

  return {
    assumptions,
    minWageLabel: minWageCfg.label,
    applicableMinWageCents,
    shifts,
    workweeks,
    employeePenalties,
    pagaBaseRatePerPeriodCents: pagaRes.baseRateCents,
    pagaEffectiveRatePerPeriodCents: pagaRes.effectiveRateCents,
    pagaBands: pagaRes.bands,
    exemptAudit,
    totals: {
      employeeCount: empMap.size,
      shiftCount: shifts.length,
      totalWorkedMinutes,
      totalStraightMinutes,
      totalOtMinutes,
      totalDtMinutes,
      seventhDayShiftCount,
      totalGrossWagesAndBonusesCents,
      totalOtAndDtPremiumCents,
      alvaradoFlatSumExtraOtCents,
      mealViolationCount,
      restViolationCount,
      totalMealPremiumsOwedCents,
      totalRestPremiumsOwedCents,
      totalUnpaidBreakPremiumsCents,
      totalFerraUnderpaymentDeltaCents,
      totalMinWageBackpayCents,
      totalLiquidatedDamagesCents,
      totalSection203Cents,
      totalSection226Cents,
      totalDirectWageAndStatutoryExposureCents,
      pagaUncappedCents,
      pagaPostNotice30Cents,
      pagaPreNotice15Cents,
      pagaMaxCureSavingsCents,
      combinedWorstCaseExposureCents:
        totalDirectWageAndStatutoryExposureCents + pagaUncappedCents,
      combinedPreNoticeCuredExposureCents:
        totalDirectWageAndStatutoryExposureCents + pagaPreNotice15Cents,
    },
  };
}

/** Formatting helpers (strictly deterministic, zero float drift) */
export function formatCents(cents) {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const formatted = `${dollars.toLocaleString("en-US")}.${String(rem).padStart(
    2,
    "0"
  )}`;
  return neg ? `-$${formatted}` : `$${formatted}`;
}

export function formatMinutesAsHours(minutes) {
  const h = roundDivInt(minutes * 100, 60);
  const whole = Math.floor(h / 100);
  const frac = Math.abs(h % 100);
  return `${whole}.${String(frac).padStart(2, "0")}h`;
}

export function formatMinutesAsClock(minutes) {
  const m = Math.max(0, Math.trunc(minutes));
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  return `${hrs}:${String(rem).padStart(2, "0")}`;
}
