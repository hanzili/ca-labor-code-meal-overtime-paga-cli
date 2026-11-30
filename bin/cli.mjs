#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  CA_2026_COMPUTER_PRO_ANNUAL_CENTS,
  CA_2026_COMPUTER_PRO_MONTHLY_CENTS,
  CA_2026_COMPUTER_PRO_WEEKLY_CENTS,
  CA_2026_EXEMPT_ANNUAL_CENTS,
  CA_2026_EXEMPT_MONTHLY_CENTS,
  CA_2026_EXEMPT_WEEKLY_CENTS,
  CA_MIN_WAGE_TIERS,
  DEFAULT_ASSUMPTIONS,
  PAGA_TIER_CONFIG,
  computeCaliforniaWageAudit,
  normalizeAssumptions,
  normalizeShiftInput,
  parseDollarsToCents,
  resolveMinWageJurisdiction,
  resolvePagaTier,
} from "../src/engine.mjs";
import { formatShiftsAsInputCsv, parseTimecardCsv } from "../src/csv.mjs";
import { WAGE_PRESETS, getPresetById } from "../src/presets.mjs";
import {
  formatAuditCsv,
  formatBreaksMarkdown,
  formatFullAuditMarkdown,
  formatMinWageMarkdown,
  formatOvertimeMarkdown,
  formatPagaMarkdown,
  formatPresetsMarkdown,
  formatRropMarkdown,
} from "../src/formatters.mjs";

const VERSION = "1.0.0";

function printHelp() {
  console.log(`ca-wage-audit v${VERSION}
Zero-dependency, 100% offline Node.js CLI & ESM library for 2026 California Labor Code
payroll, meal/rest break, Regular Rate of Pay, and AB 2288 PAGA compliance audits:
  • Lab. Code §510 daily (>8h 1.5x, >12h 2.0x), anti-pyramiding weekly (>40h ST),
    7th consecutive workday (8h @ 1.5x, >8h @ 2.0x), and §511 AWS 4x10 schedules
  • Ferra v. Loews & Alvarado v. Dart Container Regular Rate of Pay (flat-sum vs. production bonuses)
  • Lab. Code §226.7 & §512 Donohue exact-minute 1st/2nd meal & rest premiums (UPS 2/day cap)
  • Lab. Code §203 30-day waiting-time (Naranjo), §226(e) $50/$100 ($4,000 cap) & §1194.2 damages
  • 2024 PAGA Reform (AB 2288 / SB 92): $100/$50/$25/$200 tiers, 15%/30% cure caps, 65/35 split
  • 2026 CA minimum wages ($16.90 statewide, $20 AB 1228, $23-$25 SB 525, SF/LA/SJ/WeHo)
    & exempt salary thresholds ($70,304 white-collar / $118,657.43 computer software pro)

USAGE:
  ca-wage-audit --demo [options]
  ca-wage-audit [audit|overtime|rrop|breaks|paga|minwage] --input <file.json|csv|-> [options]
  ca-wage-audit [audit|overtime|rrop|breaks|paga|minwage] --preset <key> [options]
  ca-wage-audit sample [preset] [--csv|--json] [-o <path>]
  ca-wage-audit minwage [--exempt-salary <usd>] [--computer-pro] [--json]
  ca-wage-audit presets [--json]

SUBCOMMANDS:
  audit                  Full California Labor Code payroll, break & PAGA audit report (default)
  overtime               Lab. Code §510 daily/weekly/anti-pyramiding & 7th-day hour allocation
  rrop                   Ferra v. Loews & Alvarado v. Dart workweek Regular Rate of Pay breakdown
  breaks                 Lab. Code §226.7 & §512 exact-minute meal/rest compliance & UPS daily cap
  paga                   2024 AB 2288 / SB 92 PAGA bands (65/35 split) + §203 / §226(e) penalties
  minwage                2026 CA minimum wage table, exempt thresholds ($70,304 / $118,657.43) & check
  sample [preset]        Emit synthetic preset fixture as JSON or CSV (--csv)
  presets                List built-in California payroll audit scenarios

INPUT & OVERRIDE OPTIONS:
  --demo                               Run built-in SoCal Fast-Casual AB 1228 & Ferra audit demo
  --preset <key>                       Select built-in synthetic scenario:
                                         hospitality (ca_restaurant_hospitality) — AB 1228 $20/hr & Ferra
                                         healthcare  (ca_healthcare_sb525)       — SB 525 $25/hr & 12h shifts
                                         warehouse   (ca_warehouse_logistics)    — Peak 7-day & 85-emp PAGA
                                         tech        (ca_tech_exempt_audit)      — SF $19.18 & $70,304 exempt
  -i, --input <file.json|csv|->        Load timecard JSON or CSV file (or "-" for stdin)
  --stdin                              Read timecard JSON or CSV directly from standard input
  --sample [preset]                    Emit sample preset JSON (or CSV with --csv) without auditing
  --min-wage <tier>                    Override 2026 CA minimum wage floor:
                                         statewide ($16.90), ab1228 ($20), sb525-25 ($25), sb525-24 ($24),
                                         sb525-23 ($23), sf ($19.18), la ($17.87), sj ($18.45), weho ($19.65)
  --workweek-start <sun|mon|0|1>       Set California workweek start day (default: sun / 0)
  --aws-4x10 / --no-aws-4x10           Enable/disable Lab. Code §511 Alternative Workweek 4x10
  --paga-employees <count>             Override PAGA aggrieved employee cohort size
  --paga-periods <count>               Override PAGA pay periods in 1-year statute of limitations
  --paga-tier <100|50|25|200>          Override AB 2288 tier (default_100, isolated_50, technical_25, malicious_200)
  --paga-weekly / --paga-biweekly      Enable/disable AB 2288 50% weekly payroll equity adjustment
  --wage-statement-periods <count>     Override affected pay periods for Lab. Code §226(e) ($50/$100)
  --exempt-salary <usd>                Override annual salary (USD) for 2026 exempt threshold check
  --exempt-title <title>               Override job title label for exempt threshold check
  --computer-pro                       Evaluate Lab. Code §515.5 Computer Software Pro ($118,657.43/yr)

OUTPUT OPTIONS:
  --json                               Output complete structured JSON calculation payload
  --csv                                Output row-level shift audit CSV (or input CSV with sample)
  -o, --output <path>                  Write output to file instead of stdout

CI GUARDRAILS (exit code 2 on trigger):
  --fail-on-meal-violation             Exit 2 if any shift has a Lab. Code §512/§226.7 meal violation
  --fail-on-minwage-shortfall          Exit 2 if any shift is paid below the active 2026 CA minimum wage
  --fail-on-ferra-underpayment         Exit 2 if any break premium has a Ferra v. Loews RROP shortfall

GENERAL OPTIONS:
  -h, --help                           Show help
  -v, --version                        Show version

EXAMPLES:
  ca-wage-audit --demo
  ca-wage-audit overtime --preset warehouse
  ca-wage-audit rrop --preset hospitality --json
  ca-wage-audit breaks -i samples/timecards-sample.csv --min-wage ab1228 --fail-on-meal-violation
  ca-wage-audit paga --preset warehouse --paga-tier default_100 --paga-weekly
  ca-wage-audit minwage --exempt-salary 67500
  ca-wage-audit sample hospitality --csv | ca-wage-audit audit -i - --min-wage ab1228 --json

Companion Browser Workbench (100% local): https://cawage.hanzilla.co
Offline B2B Finance Toolkit:              https://tools.hanzilla.co`);
}

function parseFlags(argv) {
  const flags = {};
  const positionals = [];
  const booleanKeys = new Set([
    "help",
    "version",
    "demo",
    "stdin",
    "json",
    "csv",
    "aws-4x10",
    "no-aws-4x10",
    "paga-weekly",
    "paga-biweekly",
    "computer-pro",
    "fail-on-meal-violation",
    "fail-on-minwage-shortfall",
    "fail-on-ferra-underpayment",
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      flags.help = true;
    } else if (token === "-v" || token === "--version") {
      flags.version = true;
    } else if (token === "-o" || token === "--output") {
      flags.output = argv[++i];
    } else if (token === "-i" || token === "--input") {
      flags.input = argv[++i];
    } else if (token === "-") {
      positionals.push("-");
    } else if (token === "--sample") {
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        flags.sample = next;
        i += 1;
      } else {
        flags.sample = true;
      }
    } else if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx !== -1) {
        const key = token.slice(2, eqIdx);
        const rawVal = token.slice(eqIdx + 1);
        flags[key] = booleanKeys.has(key)
          ? ["true", "1", "yes"].includes(rawVal.toLowerCase())
          : rawVal;
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (booleanKeys.has(key)) {
          if (
            next !== undefined &&
            ["true", "false", "1", "0", "yes", "no"].includes(next.toLowerCase())
          ) {
            flags[key] = ["true", "1", "yes"].includes(next.toLowerCase());
            i += 1;
          } else {
            flags[key] = true;
          }
        } else if (next === undefined || (next.startsWith("-") && next !== "-")) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i += 1;
        }
      }
    } else {
      positionals.push(token);
    }
  }

  return { flags, positionals };
}

function readTextSource(fileArg) {
  if (fileArg === "-") {
    return fs.readFileSync(0, "utf8");
  }
  const abs = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(abs)) {
    throw new Error(`Input file not found: ${fileArg}`);
  }
  return fs.readFileSync(abs, "utf8");
}

function emitOutput(content, outputPath) {
  const normalized = content.endsWith("\n") ? content : `${content}\n`;
  if (outputPath) {
    const abs = path.resolve(process.cwd(), outputPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, normalized, "utf8");
    console.error(`Wrote output to ${abs}`);
    return abs;
  }
  process.stdout.write(normalized);
  return null;
}

function applyAssumptionOverrides(assumptions, flags) {
  const next = { ...assumptions };

  if (flags["min-wage"] !== undefined) {
    const resolved = resolveMinWageJurisdiction(flags["min-wage"]);
    if (!resolved) {
      const valid = Object.keys(CA_MIN_WAGE_TIERS).join(", ");
      throw new Error(
        `Unknown --min-wage tier "${flags["min-wage"]}". Valid tiers: ${valid} (or aliases: statewide, ab1228, sb525-25, sb525-24, sb525-23, sf, la, sj, weho).`
      );
    }
    next.minWageJurisdiction = resolved;
  }

  if (flags["workweek-start"] !== undefined) {
    const raw = String(flags["workweek-start"]).trim().toLowerCase();
    if (raw === "sun" || raw === "sunday" || raw === "0") {
      next.workweekStartDay = 0;
    } else if (raw === "mon" || raw === "monday" || raw === "1") {
      next.workweekStartDay = 1;
    } else {
      throw new Error(
        `Invalid --workweek-start "${flags["workweek-start"]}". Expected sun/0 or mon/1.`
      );
    }
  }

  if (flags["aws-4x10"]) next.isAws4x10 = true;
  if (flags["no-aws-4x10"]) next.isAws4x10 = false;

  if (flags["paga-employees"] !== undefined) {
    const n = Number(flags["paga-employees"]);
    if (!Number.isFinite(n) || n < 0) {
      throw new Error(`Invalid --paga-employees "${flags["paga-employees"]}".`);
    }
    next.pagaAggrievedEmployees = Math.trunc(n);
  }

  if (flags["paga-periods"] !== undefined) {
    const n = Number(flags["paga-periods"]);
    if (!Number.isFinite(n) || n < 0) {
      throw new Error(`Invalid --paga-periods "${flags["paga-periods"]}".`);
    }
    next.pagaPayPeriods = Math.trunc(n);
  }

  if (flags["paga-tier"] !== undefined) {
    const resolved = resolvePagaTier(flags["paga-tier"]);
    if (!resolved) {
      const valid = Object.keys(PAGA_TIER_CONFIG).join(", ");
      throw new Error(
        `Unknown --paga-tier "${flags["paga-tier"]}". Valid tiers: ${valid} (or 100, 50, 25, 200).`
      );
    }
    next.pagaTier = resolved;
  }

  if (flags["paga-weekly"]) next.pagaIsWeeklyPayroll = true;
  if (flags["paga-biweekly"]) next.pagaIsWeeklyPayroll = false;

  if (flags["wage-statement-periods"] !== undefined) {
    const n = Number(flags["wage-statement-periods"]);
    if (!Number.isFinite(n) || n < 0) {
      throw new Error(
        `Invalid --wage-statement-periods "${flags["wage-statement-periods"]}".`
      );
    }
    next.wageStatementPayPeriods = Math.trunc(n);
  }

  if (flags["exempt-salary"] !== undefined) {
    next.exemptAnnualSalaryCents = parseDollarsToCents(flags["exempt-salary"]);
  }
  if (flags["exempt-title"] !== undefined) {
    next.exemptSampleTitle = String(flags["exempt-title"]);
  }
  if (flags["computer-pro"]) {
    next.exemptIsComputerPro = true;
  }

  return normalizeAssumptions(next);
}

function loadAuditInput(inputPath, flags) {
  let assumptions;
  let shifts;
  let detectedFormat;

  if (inputPath) {
    const rawText = readTextSource(inputPath);
    const trimmed = rawText.trim();
    if (!trimmed) {
      throw new Error("Input payload is empty.");
    }
    const isJson =
      inputPath.toLowerCase().endsWith(".json") ||
      trimmed.startsWith("{") ||
      trimmed.startsWith("[");

    if (isJson) {
      const parsed = JSON.parse(trimmed);
      detectedFormat = "JSON Timecard Audit Payload";
      if (Array.isArray(parsed)) {
        assumptions = { ...DEFAULT_ASSUMPTIONS };
        shifts = parsed.map((s, i) => normalizeShiftInput(s, i));
      } else {
        assumptions = {
          ...DEFAULT_ASSUMPTIONS,
          ...(parsed.assumptions && typeof parsed.assumptions === "object"
            ? parsed.assumptions
            : {}),
        };
        if (!Array.isArray(parsed.shifts)) {
          throw new Error("JSON input must contain a `shifts` array.");
        }
        shifts = parsed.shifts.map((s, i) => normalizeShiftInput(s, i));
      }
    } else {
      const parsedShifts = parseTimecardCsv(rawText);
      if (parsedShifts.length === 0) {
        throw new Error(`No valid shift rows parsed from CSV input: ${inputPath}`);
      }
      assumptions = {
        ...DEFAULT_ASSUMPTIONS,
        entityName:
          inputPath === "-"
            ? "CSV Stdin Timecard Import"
            : path.basename(inputPath),
      };
      shifts = parsedShifts;
      detectedFormat = "CSV Timecard Export";
    }
  } else {
    const preset = getPresetById(flags.preset || "hospitality");
    assumptions = { ...preset.assumptions };
    shifts = preset.shifts;
    detectedFormat = `Preset (${preset.alias})`;
  }

  assumptions = applyAssumptionOverrides(assumptions, flags);
  return { assumptions, shifts, detectedFormat };
}

function applyGuardrails(result, flags) {
  let exitCode = 0;
  if (flags["fail-on-meal-violation"] && result.totals.mealViolationCount > 0) {
    exitCode = 2;
  }
  if (
    flags["fail-on-minwage-shortfall"] &&
    result.totals.totalMinWageBackpayCents > 0
  ) {
    exitCode = 2;
  }
  if (
    flags["fail-on-ferra-underpayment"] &&
    result.totals.totalFerraUnderpaymentDeltaCents > 0
  ) {
    exitCode = 2;
  }
  if (exitCode !== 0) {
    process.exitCode = exitCode;
  }
}

function handleAuditCommand(mode, args, flags) {
  const inputPath = flags.stdin ? "-" : flags.input || args[0] || null;
  if (!inputPath && !flags.demo && !flags.preset && mode === "default") {
    printHelp();
    return;
  }

  const effectiveFlags = { ...flags };
  if (!inputPath && !effectiveFlags.preset) {
    if (mode === "paga") effectiveFlags.preset = "warehouse";
    else effectiveFlags.preset = "hospitality";
  }

  const { assumptions, shifts, detectedFormat } = loadAuditInput(
    inputPath,
    effectiveFlags
  );
  const result = computeCaliforniaWageAudit(shifts, assumptions);

  if (effectiveFlags.json) {
    let payload;
    if (mode === "overtime") {
      payload = {
        detectedFormat,
        assumptions: result.assumptions,
        totals: {
          shiftCount: result.totals.shiftCount,
          employeeCount: result.totals.employeeCount,
          totalWorkedMinutes: result.totals.totalWorkedMinutes,
          totalStraightMinutes: result.totals.totalStraightMinutes,
          totalOtMinutes: result.totals.totalOtMinutes,
          totalDtMinutes: result.totals.totalDtMinutes,
          seventhDayShiftCount: result.totals.seventhDayShiftCount,
          totalGrossWagesAndBonusesCents:
            result.totals.totalGrossWagesAndBonusesCents,
          totalOtAndDtPremiumCents: result.totals.totalOtAndDtPremiumCents,
        },
        shifts: result.shifts,
      };
    } else if (mode === "rrop") {
      payload = {
        detectedFormat,
        assumptions: result.assumptions,
        totals: {
          totalGrossWagesAndBonusesCents:
            result.totals.totalGrossWagesAndBonusesCents,
          totalOtAndDtPremiumCents: result.totals.totalOtAndDtPremiumCents,
          alvaradoFlatSumExtraOtCents: result.totals.alvaradoFlatSumExtraOtCents,
          totalFerraUnderpaymentDeltaCents:
            result.totals.totalFerraUnderpaymentDeltaCents,
        },
        workweeks: result.workweeks,
      };
    } else if (mode === "breaks") {
      payload = {
        detectedFormat,
        assumptions: result.assumptions,
        totals: {
          mealViolationCount: result.totals.mealViolationCount,
          restViolationCount: result.totals.restViolationCount,
          totalMealPremiumsOwedCents: result.totals.totalMealPremiumsOwedCents,
          totalRestPremiumsOwedCents: result.totals.totalRestPremiumsOwedCents,
          totalUnpaidBreakPremiumsCents:
            result.totals.totalUnpaidBreakPremiumsCents,
          totalFerraUnderpaymentDeltaCents:
            result.totals.totalFerraUnderpaymentDeltaCents,
        },
        shifts: result.shifts,
      };
    } else if (mode === "paga") {
      payload = {
        detectedFormat,
        assumptions: result.assumptions,
        pagaBaseRatePerPeriodCents: result.pagaBaseRatePerPeriodCents,
        pagaEffectiveRatePerPeriodCents: result.pagaEffectiveRatePerPeriodCents,
        pagaBands: result.pagaBands,
        employeePenalties: result.employeePenalties,
        totals: {
          totalSection203Cents: result.totals.totalSection203Cents,
          totalSection226Cents: result.totals.totalSection226Cents,
          totalLiquidatedDamagesCents: result.totals.totalLiquidatedDamagesCents,
          totalDirectWageAndStatutoryExposureCents:
            result.totals.totalDirectWageAndStatutoryExposureCents,
          pagaUncappedCents: result.totals.pagaUncappedCents,
          pagaPostNotice30Cents: result.totals.pagaPostNotice30Cents,
          pagaPreNotice15Cents: result.totals.pagaPreNotice15Cents,
          pagaMaxCureSavingsCents: result.totals.pagaMaxCureSavingsCents,
          combinedWorstCaseExposureCents:
            result.totals.combinedWorstCaseExposureCents,
          combinedPreNoticeCuredExposureCents:
            result.totals.combinedPreNoticeCuredExposureCents,
        },
      };
    } else {
      payload = {
        detectedFormat,
        ...result,
      };
    }
    emitOutput(JSON.stringify(payload, null, 2), effectiveFlags.output);
  } else if (effectiveFlags.csv) {
    emitOutput(formatAuditCsv(result), effectiveFlags.output);
  } else if (mode === "overtime") {
    emitOutput(formatOvertimeMarkdown(result), effectiveFlags.output);
  } else if (mode === "rrop") {
    emitOutput(formatRropMarkdown(result), effectiveFlags.output);
  } else if (mode === "breaks") {
    emitOutput(formatBreaksMarkdown(result), effectiveFlags.output);
  } else if (mode === "paga") {
    emitOutput(formatPagaMarkdown(result), effectiveFlags.output);
  } else {
    emitOutput(formatFullAuditMarkdown(result), effectiveFlags.output);
  }

  applyGuardrails(result, effectiveFlags);
}

function handleMinWageCommand(args, flags) {
  const inputPath = flags.stdin ? "-" : flags.input || args[0] || null;
  const hasEvalContext =
    Boolean(inputPath) ||
    Boolean(flags.preset) ||
    Boolean(flags.demo) ||
    flags["exempt-salary"] !== undefined ||
    flags["min-wage"] !== undefined ||
    Boolean(flags["computer-pro"]);

  let result = null;
  if (hasEvalContext) {
    if (inputPath || flags.preset || flags.demo) {
      const { assumptions, shifts } = loadAuditInput(inputPath, flags);
      result = computeCaliforniaWageAudit(shifts, assumptions);
    } else {
      const assumptions = applyAssumptionOverrides(DEFAULT_ASSUMPTIONS, flags);
      result = computeCaliforniaWageAudit([], assumptions);
    }
  }

  if (flags.json) {
    const payload = {
      tiers: CA_MIN_WAGE_TIERS,
      exemptThresholds2026: {
        whiteCollar: {
          annualCents: CA_2026_EXEMPT_ANNUAL_CENTS,
          monthlyCents: CA_2026_EXEMPT_MONTHLY_CENTS,
          weeklyCents: CA_2026_EXEMPT_WEEKLY_CENTS,
        },
        computerSoftwareProfessional: {
          annualCents: CA_2026_COMPUTER_PRO_ANNUAL_CENTS,
          monthlyCents: CA_2026_COMPUTER_PRO_MONTHLY_CENTS,
          weeklyCents: CA_2026_COMPUTER_PRO_WEEKLY_CENTS,
        },
      },
      ...(result
        ? {
            evaluation: {
              entityName: result.assumptions.entityName,
              minWageJurisdiction: result.assumptions.minWageJurisdiction,
              minWageLabel: result.minWageLabel,
              applicableMinWageCents: result.applicableMinWageCents,
              totalMinWageBackpayCents: result.totals.totalMinWageBackpayCents,
              totalLiquidatedDamagesCents:
                result.totals.totalLiquidatedDamagesCents,
              exemptAudit: result.exemptAudit,
            },
          }
        : {}),
    };
    emitOutput(JSON.stringify(payload, null, 2), flags.output);
  } else {
    emitOutput(formatMinWageMarkdown(result), flags.output);
  }

  if (result) {
    applyGuardrails(result, flags);
  }
}

function handleSampleCommand(args, flags) {
  const presetKey =
    (typeof flags.sample === "string" ? flags.sample : null) ||
    args[0] ||
    flags.preset ||
    "hospitality";
  const preset = getPresetById(presetKey);
  if (flags.csv) {
    emitOutput(formatShiftsAsInputCsv(preset.shifts), flags.output);
    return;
  }
  emitOutput(
    JSON.stringify(
      {
        presetId: preset.id,
        name: preset.name,
        assumptions: preset.assumptions,
        shifts: preset.shifts,
      },
      null,
      2
    ),
    flags.output
  );
}

function handlePresetsCommand(flags) {
  if (flags.json) {
    const list = WAGE_PRESETS.map((p) => ({
      id: p.id,
      alias: p.alias,
      aliases: p.aliases,
      name: p.name,
      badge: p.badge,
      summary: p.summary,
      shiftCount: p.shifts.length,
      minWageJurisdiction: p.assumptions.minWageJurisdiction,
      pagaTier: p.assumptions.pagaTier,
    }));
    emitOutput(JSON.stringify(list, null, 2), flags.output);
  } else {
    emitOutput(formatPresetsMarkdown(WAGE_PRESETS), flags.output);
  }
}

function main() {
  const { flags, positionals } = parseFlags(process.argv.slice(2));

  if (flags.version) {
    console.log(VERSION);
    return;
  }
  if (flags.help) {
    printHelp();
    return;
  }

  if (flags.sample) {
    handleSampleCommand(positionals, flags);
    return;
  }

  const first = (positionals[0] || "").toLowerCase();
  const rest = positionals.slice(1);

  if (first === "audit" || first === "report") {
    handleAuditCommand("audit", rest, flags);
  } else if (first === "overtime" || first === "ot") {
    handleAuditCommand("overtime", rest, flags);
  } else if (first === "rrop" || first === "ferra") {
    handleAuditCommand("rrop", rest, flags);
  } else if (first === "breaks" || first === "meals") {
    handleAuditCommand("breaks", rest, flags);
  } else if (first === "paga" || first === "penalties") {
    handleAuditCommand("paga", rest, flags);
  } else if (first === "minwage" || first === "min-wage" || first === "exempt") {
    handleMinWageCommand(rest, flags);
  } else if (first === "sample") {
    handleSampleCommand(rest, flags);
  } else if (first === "presets") {
    handlePresetsCommand(flags);
  } else {
    handleAuditCommand("default", positionals, flags);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
