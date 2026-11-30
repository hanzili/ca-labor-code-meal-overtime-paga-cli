import {
  CA_2026_COMPUTER_PRO_ANNUAL_CENTS,
  CA_2026_COMPUTER_PRO_MONTHLY_CENTS,
  CA_2026_COMPUTER_PRO_WEEKLY_CENTS,
  CA_2026_EXEMPT_ANNUAL_CENTS,
  CA_2026_EXEMPT_MONTHLY_CENTS,
  CA_2026_EXEMPT_WEEKLY_CENTS,
  CA_MIN_WAGE_TIERS,
  PAGA_TIER_CONFIG,
  formatCents,
  formatMinutesAsClock,
  formatMinutesAsHours,
  roundDivInt,
} from "./engine.mjs";

const DISCLAIMER_MD =
  "> *Disclaimer: Educational and payroll audit workpaper utility only — not California employment law, litigation defense, DLSE hearing, or CPA advice. Verify industry-specific IWC Wage Orders, Alternative Workweek Schedules (AWS), meal-period waivers, local municipal minimum-wage ordinances, and AB 2288 / SB 92 PAGA cure procedures with qualified California employment counsel. Interactive browser-local workbench: [CaliforniaWageSheet](https://cawage.hanzilla.co) · [tools.hanzilla.co](https://tools.hanzilla.co).*";

function minutesToHoursFixed2(minutes) {
  const h = roundDivInt(minutes * 100, 60);
  const whole = Math.floor(h / 100);
  const frac = Math.abs(h % 100);
  return `${whole}.${String(frac).padStart(2, "0")}`;
}

function escapeCsv(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

/** Format row-level audit CSV matching CaliforniaWageSheet exportFreeSummaryCsv */
export function formatAuditCsv(result) {
  const headers = [
    "Employee",
    "Role",
    "Date",
    "Workweek",
    "7th Day",
    "Clock In",
    "Clock Out",
    "Worked Hrs",
    "Straight Hrs",
    "OT 1.5x Hrs",
    "DT 2.0x Hrs",
    "Base Rate",
    "Workweek RROP",
    "Meal 1 Status",
    "Meal 2 Status",
    "Rest Status",
    "Unpaid Meal Premium",
    "Unpaid Rest Premium",
    "Ferra Delta",
    "Min Wage Backpay",
  ];

  const rows = result.shifts.map((s) => [
    s.employee,
    s.role,
    s.date,
    s.workweekKey,
    s.isSeventhConsecutiveDay ? "YES" : "NO",
    s.clockIn,
    s.clockOut,
    minutesToHoursFixed2(s.workedMinutes),
    minutesToHoursFixed2(s.straightTimeMinutes),
    minutesToHoursFixed2(s.totalOtMinutes),
    minutesToHoursFixed2(s.totalDtMinutes),
    formatCents(s.baseRateCents),
    formatCents(s.workweekRropCents),
    s.meal1Reason,
    s.meal2Reason,
    s.restReason,
    formatCents(s.unpaidMealPremiumCents),
    formatCents(s.unpaidRestPremiumCents),
    formatCents(s.ferraUnderpaymentDeltaCents),
    formatCents(s.minWageBackpayCents),
  ]);

  return [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) => r.map(escapeCsv).join(",")),
  ].join("\n");
}

function renderHeaderBlock(title, result) {
  const a = result.assumptions;
  const workweekStartLabel = a.workweekStartDay === 1 ? "Monday" : "Sunday";
  const scheduleLabel = a.isAws4x10
    ? "AWS 4x10 (Lab. Code §511: >10h OT, >12h DT)"
    : "Standard Lab. Code §510 (>8h OT, >12h DT, >40h ST, 7th-Day)";
  return [
    `# ${title} — ${a.entityName}`,
    "",
    `- **Audit Period:** ${a.auditPeriodLabel}`,
    `- **Minimum Wage Floor:** ${result.minWageLabel} (**${formatCents(result.applicableMinWageCents)}/hr**) | **Workweek Start:** ${workweekStartLabel}`,
    `- **Overtime Schedule:** ${scheduleLabel}`,
  ].join("\n");
}

/** Subcommand: `overtime` — Lab. Code §510 Daily/Weekly/Anti-Pyramiding & 7th-Day Ledger */
export function formatOvertimeMarkdown(result) {
  const t = result.totals;
  const lines = [
    renderHeaderBlock("California Lab. Code §510 Overtime & Double-Time Audit", result),
    `- **Summary:** ${t.shiftCount} shifts across ${t.employeeCount} employee(s) | Worked **${formatMinutesAsHours(t.totalWorkedMinutes)}** (ST **${formatMinutesAsHours(t.totalStraightMinutes)}**, OT 1.5x **${formatMinutesAsHours(t.totalOtMinutes)}**, DT 2.0x **${formatMinutesAsHours(t.totalDtMinutes)}**, 7th-Day Shifts: **${t.seventhDayShiftCount}**)`,
    "",
    "| Employee | Date (Day) | Shift | Worked | ST (1.0x) | Daily OT | Wkly OT | 7th OT | Daily DT | 7th DT | Flags |",
    "| --- | --- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  ];

  for (const s of result.shifts) {
    const flags = s.violationCodes.length > 0 ? s.violationCodes.join(", ") : "OK";
    lines.push(
      `| ${s.employee} | ${s.date} (${s.dayOfWeekLabel}) | ${s.clockIn}–${s.clockOut} | ${formatMinutesAsHours(s.workedMinutes)} | ${formatMinutesAsHours(s.straightTimeMinutes)} | ${formatMinutesAsHours(s.dailyOtMinutes)} | ${formatMinutesAsHours(s.weeklyOtMinutes)} | ${formatMinutesAsHours(s.seventhDayOtMinutes)} | ${formatMinutesAsHours(s.dailyDtMinutes)} | ${formatMinutesAsHours(s.seventhDayDtMinutes)} | ${flags} |`
    );
  }

  lines.push("", DISCLAIMER_MD);
  return lines.join("\n");
}

/** Subcommand: `rrop` — Ferra v. Loews & Alvarado v. Dart Container Regular Rate of Pay */
export function formatRropMarkdown(result) {
  const t = result.totals;
  const lines = [
    renderHeaderBlock("Ferra v. Loews & Alvarado v. Dart Regular Rate of Pay (RROP)", result),
    `- **Total Gross Wages & Bonuses:** **${formatCents(t.totalGrossWagesAndBonusesCents)}** | **OT/DT Premiums:** **${formatCents(t.totalOtAndDtPremiumCents)}** (Alvarado Flat-Sum OT/DT Share: **${formatCents(t.alvaradoFlatSumExtraOtCents)}**) | **Ferra Break Premium Underpayment Delta:** **${formatCents(t.totalFerraUnderpaymentDeltaCents)}**`,
    "",
    "| Employee | Workweek | Days (7th) | Worked / ST / OT / DT | Wtd Base | Flat Bonus (+Incr) | Prod Bonus (+Incr) | Blended RROP | OT/DT Prem | Alvarado OT/DT | Gross Earned |",
    "| --- | :---: | :---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const w of result.workweeks) {
    const hoursStr = `${formatMinutesAsHours(w.totalWorkedMinutes)} / ${formatMinutesAsHours(w.straightTimeMinutes)} / ${formatMinutesAsHours(w.totalOtMinutes)} / ${formatMinutesAsHours(w.totalDtMinutes)}`;
    const alvTotal =
      w.alvaradoFlatSumOtPremiumCents + w.alvaradoFlatSumDtPremiumCents;
    lines.push(
      `| ${w.employee} | ${w.workweekKey} | ${w.daysWorked}${w.hasSeventhDay ? " (7th)" : ""} | ${hoursStr} | ${formatCents(w.weightedBaseRateCents)} | ${formatCents(w.flatSumBonusCents)} (+${formatCents(w.flatSumHourlyIncrementCents)}/h) | ${formatCents(w.productionBonusCents)} (+${formatCents(w.productionHourlyIncrementCents)}/h) | **${formatCents(w.blendedRropCents)}** | ${formatCents(w.totalOtAndDtPremiumCents)} | ${formatCents(alvTotal)} | **${formatCents(w.totalGrossEarnedCents)}** |`
    );
  }

  lines.push("", DISCLAIMER_MD);
  return lines.join("\n");
}

/** Subcommand: `breaks` — Lab. Code §226.7 & §512 Exact-Minute Donohue & UPS Cap Audit */
export function formatBreaksMarkdown(result) {
  const t = result.totals;
  const lines = [
    renderHeaderBlock("Lab. Code §226.7 & §512 Meal & Rest Break Audit (Donohue / UPS Cap)", result),
    `- **Violations:** **${t.mealViolationCount}** meal shift violation(s), **${t.restViolationCount}** rest shift violation(s) | **Owed:** Meal ${formatCents(t.totalMealPremiumsOwedCents)} + Rest ${formatCents(t.totalRestPremiumsOwedCents)} | **Unpaid:** **${formatCents(t.totalUnpaidBreakPremiumsCents)}** (**Ferra RROP Delta:** **${formatCents(t.totalFerraUnderpaymentDeltaCents)}**)`,
    "",
    "| Employee | Date | Worked | Elapsed→M1 | Meal 1 Audit | Meal 2 Audit | Rest Audit | RROP | Unpaid Meal | Unpaid Rest | Ferra Delta |",
    "| --- | :---: | ---: | :---: | --- | --- | --- | ---: | ---: | ---: | ---: |",
  ];

  for (const s of result.shifts) {
    const elapsedM1 =
      s.minutesBeforeMeal1 !== null
        ? formatMinutesAsClock(s.minutesBeforeMeal1)
        : "—";
    lines.push(
      `| ${s.employee} | ${s.date} | ${formatMinutesAsHours(s.workedMinutes)} | ${elapsedM1} | ${s.meal1Reason} | ${s.meal2Reason} | ${s.restReason} | ${formatCents(s.workweekRropCents)} | ${formatCents(s.unpaidMealPremiumCents)} | ${formatCents(s.unpaidRestPremiumCents)} | ${formatCents(s.ferraUnderpaymentDeltaCents)} |`
    );
  }

  lines.push("", DISCLAIMER_MD);
  return lines.join("\n");
}

/** Subcommand: `paga` — §203 Waiting-Time, §226(e) Wage Statement, §1194.2 & 2024 AB 2288 / SB 92 PAGA */
export function formatPagaMarkdown(result) {
  const a = result.assumptions;
  const t = result.totals;
  const tierCfg = PAGA_TIER_CONFIG[a.pagaTier] || PAGA_TIER_CONFIG.default_100;
  const epp = a.pagaAggrievedEmployees * a.pagaPayPeriods;

  const lines = [
    renderHeaderBlock("2024 AB 2288 / SB 92 PAGA Reform & Statutory Penalty Exposure", result),
    `- **PAGA Scope:** ${a.pagaAggrievedEmployees} aggrieved employee(s) × ${a.pagaPayPeriods} pay period(s) = **${epp.toLocaleString("en-US")}** employee-pay-periods`,
    `- **Statutory Tier:** ${tierCfg.label} (${tierCfg.citation})`,
    `- **Effective Rate/Period:** **${formatCents(result.pagaEffectiveRatePerPeriodCents)}**${a.pagaIsWeeklyPayroll ? " *(50% AB 2288 weekly payroll equity adjustment applied)*" : ""}`,
    "",
    "## 1. AB 2288 / SB 92 Civil Penalty Bands (65% LWDA / 35% Employees)",
    "",
    "| PAGA Scenario | Cap % | Reduction | Total Civil Penalty | LWDA Share (65%) | Employee Share (35%) | Savings vs. Uncapped |",
    "| --- | :---: | :---: | ---: | ---: | ---: | ---: |",
  ];

  for (const b of result.pagaBands) {
    lines.push(
      `| ${b.label} | ${b.capPct}% | ${b.reductionPct}% | **${formatCents(b.totalPenaltyCents)}** | ${formatCents(b.lwdaShare65Cents)} | ${formatCents(b.employeeShare35Cents)} | ${formatCents(b.savingsVsUncappedCents)} |`
    );
  }

  lines.push(
    "",
    "## 2. Employee-Level §203 Waiting-Time (Naranjo), §226(e) & §1194.2 Exposure",
    "",
    "| Employee | Role | Violations | Avg RROP | §203 Days | §203 Penalty | §226(e) Penalty | Unpaid Breaks | Min Wage + §1194.2 | Total Direct Exposure |",
    "| --- | --- | :---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: |"
  );

  for (const e of result.employeePenalties) {
    lines.push(
      `| ${e.employee} | ${e.role} | ${e.totalViolations} | ${formatCents(e.rropCents)} | ${e.separatedUnpaidDays} | ${formatCents(e.section203PenaltyCents)} | ${formatCents(e.section226PenaltyCents)} | ${formatCents(e.unpaidBreakPremiumsCents)} | ${formatCents(e.minWageBackpayCents + e.liquidatedDamagesCents)} | **${formatCents(e.totalEmployeeExposureCents)}** |`
    );
  }

  lines.push(
    "",
    `- **Direct Statutory Subtotal:** **${formatCents(t.totalDirectWageAndStatutoryExposureCents)}** | **Combined Worst-Case (Direct + Uncapped PAGA):** **${formatCents(t.combinedWorstCaseExposureCents)}** | **Combined Cured (Direct + 15% Pre-Notice PAGA Cap):** **${formatCents(t.combinedPreNoticeCuredExposureCents)}** (saves **${formatCents(t.pagaMaxCureSavingsCents)}**)`,
    "",
    DISCLAIMER_MD
  );
  return lines.join("\n");
}

/** Subcommand: `minwage` — 2026 CA Minimum Wage Tiers & Exempt Salary Threshold Audit */
export function formatMinWageMarkdown(result = null) {
  const lines = [
    "# 2026 California Minimum Wage Floors & Exempt Salary Thresholds",
    "",
    "## 1. 2026 California Statutory & Local Minimum Wage Tiers",
    "",
    "| Jurisdiction Key | Tier Label | 2026 Floor | Statutory Citation |",
    "| --- | --- | ---: | --- |",
  ];

  for (const [key, cfg] of Object.entries(CA_MIN_WAGE_TIERS)) {
    lines.push(
      `| \`${key}\` | ${cfg.label} | **${formatCents(cfg.rateCents)}/hr** | ${cfg.citation} |`
    );
  }

  lines.push(
    "",
    "## 2. 2026 California Exempt Salary Thresholds (Lab. Code §515 & §515.5)",
    "",
    "| Exemption Category | Annual Minimum | Monthly Minimum | Weekly Minimum | Basis |",
    "| --- | ---: | ---: | ---: | --- |",
    `| White-Collar Exempt (Exec / Admin / Prof) | **${formatCents(CA_2026_EXEMPT_ANNUAL_CENTS)}** | ${formatCents(CA_2026_EXEMPT_MONTHLY_CENTS)} | ${formatCents(CA_2026_EXEMPT_WEEKLY_CENTS)} | 2 × $16.90/hr × 2,080h (Lab. Code §515) |`,
    `| Computer Software Professional | **${formatCents(CA_2026_COMPUTER_PRO_ANNUAL_CENTS)}** | ${formatCents(CA_2026_COMPUTER_PRO_MONTHLY_CENTS)} | ${formatCents(CA_2026_COMPUTER_PRO_WEEKLY_CENTS)} | Lab. Code §515.5 (2026 CPI adjusted) |`
  );

  if (result) {
    const ex = result.exemptAudit;
    const t = result.totals;
    lines.push(
      "",
      `## 3. Active Audit Evaluation — ${result.assumptions.entityName}`,
      "",
      `- **Active Minimum Wage Floor:** ${result.minWageLabel} (**${formatCents(result.applicableMinWageCents)}/hr**)`,
      `- **Minimum Wage Backpay Shortfall:** **${formatCents(t.totalMinWageBackpayCents)}** | **Lab. Code §1194.2 Liquidated Damages (100% Match):** **${formatCents(t.totalLiquidatedDamagesCents)}**`,
      `- **Exempt Salary Audit (${ex.title}):** ${formatCents(ex.annualSalaryCents)}/yr vs. ${formatCents(ex.statutoryMinAnnualCents)}/yr (${ex.standardLabel}) → **${ex.passesSalaryTest ? "PASSES" : `FAILS (short by ${formatCents(ex.annualShortfallCents)}/yr)`}**`
    );
  }

  lines.push("", DISCLAIMER_MD);
  return lines.join("\n");
}

/** Subcommand: `audit` (default) — Complete Executive + Detailed Audit Report */
export function formatFullAuditMarkdown(result) {
  const t = result.totals;
  const ex = result.exemptAudit;
  const lines = [
    renderHeaderBlock("California Labor Code Wage, Break & PAGA Audit Report", result),
    "",
    "## 1. Executive Exposure Summary",
    "",
    "| Exposure Category | Statutory Citation | Scope / Count | Amount (USD) |",
    "| --- | --- | --- | ---: |",
    `| Unpaid Meal & Rest Break Premiums (at Ferra RROP) | Lab. Code §226.7, §512; *Ferra v. Loews* | ${t.mealViolationCount} meal / ${t.restViolationCount} rest shift violations | **${formatCents(t.totalUnpaidBreakPremiumsCents)}** |`,
    `| ↳ Portion Attributable to *Ferra* RROP Uplift Delta | *Ferra v. Loews Hollywood Hotel* (2021) | RROP vs. base hourly rate gap | ${formatCents(t.totalFerraUnderpaymentDeltaCents)} |`,
    `| Minimum Wage Shortfall Backpay | Lab. Code §1182.12 / AB 1228 / SB 525 | ${result.minWageLabel} | ${formatCents(t.totalMinWageBackpayCents)} |`,
    `| Minimum Wage Liquidated Damages (100% Match) | Lab. Code §1194.2 | Statutory 1x match on shortfall | ${formatCents(t.totalLiquidatedDamagesCents)} |`,
    `| Waiting-Time Penalties (up to 30 Calendar Days) | Lab. Code §203; *Naranjo v. Spectrum* | ${result.employeePenalties.filter((e) => e.section203PenaltyCents > 0).length} separated employee(s) | ${formatCents(t.totalSection203Cents)} |`,
    `| Itemized Wage Statement Penalties ($50 / $100, $4k cap) | Lab. Code §226(e) | ${result.employeePenalties.filter((e) => e.section226PenaltyCents > 0).length} affected employee(s) | ${formatCents(t.totalSection226Cents)} |`,
    `| **Direct Wage & Statutory Exposure Subtotal** | Excludes PAGA Civil Penalties | ${t.employeeCount} employee(s), ${t.shiftCount} shift(s) | **${formatCents(t.totalDirectWageAndStatutoryExposureCents)}** |`,
    `| **AB 2288 PAGA — Uncapped Baseline (100%)** | Lab. Code §2699(f) | ${result.assumptions.pagaAggrievedEmployees} emps × ${result.assumptions.pagaPayPeriods} PP | **${formatCents(t.pagaUncappedCents)}** |`,
    `| **AB 2288 PAGA — Post-Notice 60-Day Cure (30% Cap)** | Lab. Code §2699(h) | 70% reduction | ${formatCents(t.pagaPostNotice30Cents)} |`,
    `| **AB 2288 PAGA — Pre-Notice Compliance (15% Cap)** | Lab. Code §2699(g) | 85% reduction (saves ${formatCents(t.pagaMaxCureSavingsCents)}) | **${formatCents(t.pagaPreNotice15Cents)}** |`,
    `| **Combined Worst-Case Exposure (Direct + Uncapped PAGA)** | Upper Litigation Ceiling | No cure / no reasonable steps | **${formatCents(t.combinedWorstCaseExposureCents)}** |`,
    `| **Combined Cured Exposure (Direct + 15% Pre-Notice Cap)** | Proactive Compliance Floor | With documented reasonable steps | **${formatCents(t.combinedPreNoticeCuredExposureCents)}** |`,
    "",
    "## 2. Workweek RROP, §510 Overtime & Alvarado Flat-Sum Math",
    "",
    `- **Hours:** Worked **${formatMinutesAsHours(t.totalWorkedMinutes)}** = Straight **${formatMinutesAsHours(t.totalStraightMinutes)}** + OT 1.5x **${formatMinutesAsHours(t.totalOtMinutes)}** + DT 2.0x **${formatMinutesAsHours(t.totalDtMinutes)}** (7th-Day Shifts: **${t.seventhDayShiftCount}**)`,
    `- **Gross Wages & Bonuses:** **${formatCents(t.totalGrossWagesAndBonusesCents)}** (OT/DT Premiums: **${formatCents(t.totalOtAndDtPremiumCents)}**, Alvarado Flat-Sum OT/DT Share: **${formatCents(t.alvaradoFlatSumExtraOtCents)}**)`,
    "",
    "| Employee | Workweek | Days | Worked (ST/OT/DT) | Wtd Base | Flat Bonus | Prod Bonus | Blended RROP | Unpaid Breaks | Gross Earned |",
    "| --- | :---: | :---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const w of result.workweeks) {
    lines.push(
      `| ${w.employee} | ${w.workweekKey} | ${w.daysWorked}${w.hasSeventhDay ? " (7th)" : ""} | ${formatMinutesAsHours(w.totalWorkedMinutes)} (${formatMinutesAsHours(w.straightTimeMinutes)}/${formatMinutesAsHours(w.totalOtMinutes)}/${formatMinutesAsHours(w.totalDtMinutes)}) | ${formatCents(w.weightedBaseRateCents)} | ${formatCents(w.flatSumBonusCents)} | ${formatCents(w.productionBonusCents)} | **${formatCents(w.blendedRropCents)}** | ${formatCents(w.unpaidMealPremiumCents + w.unpaidRestPremiumCents)} | **${formatCents(w.totalGrossEarnedCents)}** |`
    );
  }

  lines.push(
    "",
    "## 3. 2024 PAGA Reform (AB 2288 / SB 92) 65% LWDA / 35% Employee Split",
    "",
    "| Scenario | Cap % | Total Civil Penalty | LWDA Share (65%) | Employee Share (35%) | Savings vs. Uncapped |",
    "| --- | :---: | ---: | ---: | ---: | ---: |"
  );

  for (const b of result.pagaBands) {
    lines.push(
      `| ${b.label} | ${b.capPct}% | **${formatCents(b.totalPenaltyCents)}** | ${formatCents(b.lwdaShare65Cents)} | ${formatCents(b.employeeShare35Cents)} | ${formatCents(b.savingsVsUncappedCents)} |`
    );
  }

  lines.push(
    "",
    "## 4. Employee-Level Direct Exposure & 2026 Exempt Salary Check",
    "",
    "| Employee | Role | Violations | §203 Waiting-Time | §226(e) Wage Stmt | Unpaid Breaks | Min Wage + §1194.2 | Total Direct |",
    "| --- | --- | :---: | ---: | ---: | ---: | ---: | ---: |"
  );

  for (const e of result.employeePenalties) {
    lines.push(
      `| ${e.employee} | ${e.role} | ${e.totalViolations} | ${formatCents(e.section203PenaltyCents)} | ${formatCents(e.section226PenaltyCents)} | ${formatCents(e.unpaidBreakPremiumsCents)} | ${formatCents(e.minWageBackpayCents + e.liquidatedDamagesCents)} | **${formatCents(e.totalEmployeeExposureCents)}** |`
    );
  }

  lines.push(
    "",
    `- **2026 Exempt Salary Threshold (${ex.title}):** ${formatCents(ex.annualSalaryCents)}/yr vs. ${formatCents(ex.statutoryMinAnnualCents)}/yr (${ex.standardLabel}) → **${ex.passesSalaryTest ? "PASSES" : `FAILS (short by ${formatCents(ex.annualShortfallCents)}/yr)`}**`,
    "",
    DISCLAIMER_MD
  );

  return lines.join("\n");
}

/** Subcommand: `presets` — List built-in scenarios */
export function formatPresetsMarkdown(presets) {
  const lines = [
    "# Built-in California Labor Code Audit Presets",
    "",
    "| Alias | Full Preset ID | Shifts | Scenario Summary |",
    "| --- | --- | :---: | --- |",
  ];
  for (const p of presets) {
    lines.push(
      `| \`${p.alias}\` | \`${p.id}\` | ${p.shifts.length} | **${p.name}** — ${p.summary} |`
    );
  }
  lines.push(
    "",
    "Run any preset with: `ca-wage-audit --preset <alias>` (or emit fixtures with `ca-wage-audit sample <alias> [--csv]`)."
  );
  return lines.join("\n");
}
