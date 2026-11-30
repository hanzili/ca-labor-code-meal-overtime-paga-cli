import { parseDollarsToCents } from "./engine.mjs";

/** RFC-4180-safe single CSV line splitter */
export function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseBoolFlag(raw) {
  const clean = String(raw ?? "").trim().toLowerCase();
  return ["true", "1", "yes", "y"].includes(clean);
}

/**
 * Parse California timecard CSV (Gusto, ADP, Toast, 7shifts, Paycom, Deputy, or custom export)
 * Mirrors CaliforniaWageSheet CsvImportModule.parseTimecardCsv with optional waiver/paid-premium columns.
 */
export function parseTimecardCsv(text) {
  const lines = String(text ?? "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const rawHeaders = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, "")
  );

  const findCol = (aliases) => {
    for (const a of aliases) {
      const idx = rawHeaders.indexOf(a);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const cId = findCol(["id", "shift_id", "shiftid"]);
  const cEmp = findCol(["employee", "employeename", "name", "worker"]);
  const cRole = findCol(["role", "title", "department", "job"]);
  const cDate = findCol(["date", "shiftdate", "workdate"]);
  const cIn = findCol(["clock_in", "clockin", "in", "start", "starttime"]);
  const cM1Out = findCol(["meal_out", "mealout", "meal1_out", "meal1out", "lunchout"]);
  const cM1In = findCol(["meal_in", "mealin", "meal1_in", "meal1in", "lunchin"]);
  const cM2Out = findCol(["meal2_out", "meal2out"]);
  const cM2In = findCol(["meal2_in", "meal2in"]);
  const cOut = findCol(["clock_out", "clockout", "out", "end", "endtime"]);
  const cRate = findCol(["base_rate", "baserate", "rate", "hourlyrate", "payrate"]);
  const cFlatBonus = findCol([
    "flat_bonus",
    "flatbonus",
    "flatsumbonus",
    "flat_sum_bonus",
    "attendancebonus",
  ]);
  const cProdBonus = findCol([
    "bonus",
    "prod_bonus",
    "prodbonus",
    "commission",
    "productionbonus",
    "production_bonus",
  ]);
  const cMeal1Waived = findCol(["meal1_waived", "meal1waived", "meal_waived"]);
  const cMeal2Waived = findCol(["meal2_waived", "meal2waived"]);
  const cRest = findCol(["rest_breaks", "restbreaks", "resttaken", "rest"]);
  const cPaidMeal = findCol([
    "paid_meal_premium",
    "paidmealpremium",
    "meal_premium_paid",
  ]);
  const cPaidRest = findCol([
    "paid_rest_premium",
    "paidrestpremium",
    "rest_premium_paid",
  ]);
  const cSep = findCol([
    "separated_days",
    "separateddays",
    "waitingdays",
    "days203",
  ]);

  const shifts = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const get = (idx) => (idx >= 0 && idx < cols.length ? cols[idx] : "");

    const employee = get(cEmp) || `Employee #${i}`;
    const date = get(cDate) || "2026-03-02";
    const clockIn = get(cIn) || "08:00";
    const clockOut = get(cOut) || "16:30";
    const rateCents = parseDollarsToCents(get(cRate)) || 2000;
    const flatBonusCents = parseDollarsToCents(get(cFlatBonus));
    const prodBonusCents = parseDollarsToCents(get(cProdBonus));
    const restVal = get(cRest);
    const restBreaksTaken =
      restVal !== "" ? Math.max(0, Math.trunc(Number(restVal) || 0)) : 2;
    const sepDays = Math.max(
      0,
      Math.min(30, Math.trunc(Number(get(cSep) || 0)))
    );

    shifts.push({
      id: get(cId) || `csv-${i}`,
      employee,
      role: get(cRole) || "Non-Exempt Staff",
      date,
      clockIn,
      meal1Out: get(cM1Out),
      meal1In: get(cM1In),
      meal2Out: get(cM2Out),
      meal2In: get(cM2In),
      clockOut,
      baseRateCents: rateCents,
      flatSumBonusCents: flatBonusCents,
      productionBonusCents: prodBonusCents,
      meal1Waived: parseBoolFlag(get(cMeal1Waived)),
      meal2Waived: parseBoolFlag(get(cMeal2Waived)),
      restBreaksTaken,
      paidMealPremiumCents: parseDollarsToCents(get(cPaidMeal)),
      paidRestPremiumCents: parseDollarsToCents(get(cPaidRest)),
      separatedUnpaidDays: sepDays,
    });
  }
  return shifts;
}

function escapeCsvField(v) {
  const str = String(v ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function centsToPlainDollars(cents) {
  const c = Math.max(0, Math.trunc(cents || 0));
  return (c / 100).toFixed(2);
}

/** Serialize shifts into a clean re-importable timecard CSV */
export function formatShiftsAsInputCsv(shifts) {
  const headers = [
    "id",
    "employee",
    "role",
    "date",
    "clock_in",
    "meal1_out",
    "meal1_in",
    "meal2_out",
    "meal2_in",
    "clock_out",
    "base_rate",
    "flat_bonus",
    "bonus",
    "meal1_waived",
    "meal2_waived",
    "rest_breaks",
    "paid_meal_premium",
    "paid_rest_premium",
    "separated_days",
  ];
  const rows = (shifts || []).map((s) =>
    [
      s.id,
      s.employee,
      s.role,
      s.date,
      s.clockIn,
      s.meal1Out,
      s.meal1In,
      s.meal2Out,
      s.meal2In,
      s.clockOut,
      centsToPlainDollars(s.baseRateCents),
      centsToPlainDollars(s.flatSumBonusCents),
      centsToPlainDollars(s.productionBonusCents),
      s.meal1Waived ? "true" : "false",
      s.meal2Waived ? "true" : "false",
      s.restBreaksTaken,
      centsToPlainDollars(s.paidMealPremiumCents),
      centsToPlainDollars(s.paidRestPremiumCents),
      s.separatedUnpaidDays,
    ].map(escapeCsvField)
  );
  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}
