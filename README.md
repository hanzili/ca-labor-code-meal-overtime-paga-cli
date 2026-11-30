# ca-labor-code-meal-overtime-paga-cli

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-brightgreen.svg)](package.json)
[![Tests: 52 Passing](https://img.shields.io/badge/Tests-52%20passing-brightgreen.svg)](test/engine.test.mjs)

A zero-dependency, 100% offline Node.js CLI & ESM library (`ca-wage-audit`) for California payroll administrators, HR compliance leads, employment audit teams, and payroll engineers auditing **California Labor Code `§510` overtime & double-time**, ***Ferra v. Loews* & *Alvarado v. Dart* Regular Rate of Pay (RROP)**, **`§226.7` / `§512` exact-minute meal & rest break premiums**, **`§203` waiting-time & `§226(e)` wage statement penalties**, **2024 AB 2288 / SB 92 PAGA reform caps**, and **2026 California minimum wage & exempt salary thresholds** — with **zero employee timecards, payroll rosters, or PAGA reserves ever leaving your machine**:

1. **Deterministic Integer-Cent & Integer-Minute Arithmetic (Zero Floating-Point Drift):** Every hour allocation, bonus increment, meal-break duration, and penalty runs in exact integer minutes and integer cents using `BigInt` half-up division (`roundDivInt`).
2. **Lab. Code `§510` Overtime, Double-Time, Anti-Pyramiding & 7th-Day Clocks:** Daily `>8h` (`1.5x`) and `>12h` (`2.0x`), optional `§511` AWS `4x10` (`>10h` OT), strict DLSE `§49.2.1` anti-pyramiding weekly `>40h` straight-time cap, **7th consecutive workday in the same workweek** (`first 8h @ 1.5x`, `>8h @ 2.0x`), overnight midnight-wrapping shifts, and split-shift same-day aggregation.
3. ***Ferra v. Loews* & *Alvarado v. Dart Container* Regular Rate of Pay (RROP):** Properly distinguishes **nondiscretionary production/commission bonuses** (divided by *total* hours worked; `0.5x` OT / `1.0x` DT) from **flat-sum attendance bonuses** (divided by *non-overtime* straight-time hours per *Alvarado*; `1.5x` OT / `2.0x` DT), blends dual-rate shifts, applies blended RROP to `§226.7` break premiums (*Ferra*), and isolates the exact base-rate underpayment delta.
4. **`§226.7` & `§512` Zero-Rounding Meal/Rest Compliance (*Donohue* & *UPS* Cap):** Flags 1st meal periods past `5:00` (`301+` min) or `<30` min, 2nd meal periods past `10:00` worked or `<30` min, invalid waivers (`>6.0h` 1st meal; `>12.0h` or missed-1st-meal 2nd meal), paid `10`-minute rest break tiers (`3.5h / 6h / 10h / 14h`), and enforces the **`UPS v. Superior Court` cap of max 1 meal + 1 rest premium (`max 2/workday`)**.
5. **`§203` (*Naranjo*), `§226(e)`, `§1194.2`, 2024 AB 2288 / SB 92 PAGA & 2026 Wage Floors:** Computes `30`-day waiting-time penalties (`§203`), `$50/$100` itemized wage statement penalties (`$4,000` cap, `§226(e)`), `100%` minimum-wage liquidated damages (`§1194.2`), AB 2288 PAGA tiers (`$100/$50/$25/$200`), `50%` weekly payroll equity reduction, `15%` pre-notice / `30%` 60-day post-notice cure caps with `65%` LWDA / `35%` employee split, 9 California 2026 minimum wage floors (`$16.90`–`$25.00/hr`), and 2026 exempt salary thresholds (`$70,304.00` / `$118,657.43`).

> **Prefer an interactive, 100% browser-local California Labor Code & PAGA visual audit workbook (zero payroll data uploaded to any server)?**
> Use **[CaliforniaWageSheet (`https://cawage.hanzilla.co`)](https://cawage.hanzilla.co)** · Explore the full offline B2B finance toolkit at **[tools.hanzilla.co (`https://tools.hanzilla.co`)](https://tools.hanzilla.co)**.

## Quick Start

Requires Node.js `>= 18.0.0` (zero runtime dependencies — no `npm install` needed).

```bash
# 1. Run built-in SoCal Fast-Casual AB 1228 & Ferra audit demo
node bin/cli.mjs --demo

# 2. Run focused subcommands on built-in presets (hospitality, healthcare, warehouse, tech)
node bin/cli.mjs overtime --preset warehouse
node bin/cli.mjs rrop --preset hospitality
node bin/cli.mjs breaks --preset healthcare
node bin/cli.mjs paga --preset warehouse --paga-tier default_100 --paga-weekly
node bin/cli.mjs minwage --exempt-salary 67500

# 3. Export structured JSON or row-level audit CSV to stdout or a file
node bin/cli.mjs --demo --json
node bin/cli.mjs --preset hospitality --csv -o out/ca-wage-audit.csv

# 4. Import local JSON or CSV timecards (Gusto, ADP, Toast, 7shifts, Paycom, Deputy headers)
node bin/cli.mjs audit -i samples/timecards-sample.csv --min-wage ab1228
node bin/cli.mjs audit -i samples/sf-saas-exempt-audit.json --json

# 5. Generate synthetic fixtures with `sample` and pipe directly into stdin (`-i -`)
node bin/cli.mjs sample healthcare --csv | node bin/cli.mjs audit -i - --min-wage sb525-25 --json

# 6. List all built-in presets, inspect CLI options, or check version
node bin/cli.mjs presets
node bin/cli.mjs --help
node bin/cli.mjs --version
```

## 2026 California Minimum Wage Floors & Exempt Salary Thresholds

| Jurisdiction Key (`--min-wage`) | Alias | 2026 Floor | Statutory Citation |
| --- | :---: | ---: | --- |
| `ca_statewide_2026` | `statewide` | **$16.90/hr** | Lab. Code §1182.12 (Eff. Jan 1, 2026) |
| `ca_ab1228_fast_food` | `ab1228` | **$20.00/hr** | Lab. Code §1475 (National Chains 60+ Locations) |
| `ca_sb525_healthcare_25` | `sb525-25` | **$25.00/hr** | Lab. Code §1182.14 (10,000+ FTE / Dialysis) |
| `ca_sb525_healthcare_24` | `sb525-24` | **$24.00/hr** | Lab. Code §1182.14 (Mid-Tier Covered Hospitals) |
| `ca_sb525_healthcare_23` | `sb525-23` | **$23.00/hr** | Lab. Code §1182.14 (Community / Safety-Net Clinic) |
| `ca_san_francisco` | `sf` | **$19.18/hr** | SF Administrative Code Ch. 12R |
| `ca_los_angeles_city` | `la` | **$17.87/hr** | LAMC §187.02 |
| `ca_san_jose` | `sj` | **$18.45/hr** | SJMC Ch. 4.100 |
| `ca_west_hollywood` | `weho` | **$19.65/hr** | WHMC Ch. 5.130 |

- **2026 White-Collar Exempt Salary Minimum (`Lab. Code §515`):** **`$70,304.00/yr`** (`$5,858.67/mo` | `$1,352.00/wk` = `2 × $16.90 × 2,080h`).
- **2026 Computer Software Professional Minimum (`Lab. Code §515.5`):** **`$118,657.43/yr`** (`$9,888.13/mo` | `$2,281.87/wk`).

## Verified Example Output

### 1. Built-In Hospitality AB 1228 & *Ferra* Audit (`ca-wage-audit --demo`)

```markdown
# California Labor Code Wage, Break & PAGA Audit Report — Pacific Coast Kitchen Group LLC

- **Audit Period:** Workweek of Mar 1–7, 2026 (Biweekly Audit Sample)
- **Minimum Wage Floor:** AB 1228 Fast Food Council (**$20.00/hr**) | **Workweek Start:** Sunday
- **Overtime Schedule:** Standard Lab. Code §510 (>8h OT, >12h DT, >40h ST, 7th-Day)

## 1. Executive Exposure Summary

| Exposure Category | Statutory Citation | Scope / Count | Amount (USD) |
| --- | --- | --- | ---: |
| Unpaid Meal & Rest Break Premiums (at Ferra RROP) | Lab. Code §226.7, §512; *Ferra v. Loews* | 4 meal / 4 rest shift violations | **$167.41** |
| ↳ Portion Attributable to *Ferra* RROP Uplift Delta | *Ferra v. Loews Hollywood Hotel* (2021) | RROP vs. base hourly rate gap | $42.41 |
| Minimum Wage Shortfall Backpay | Lab. Code §1182.12 / AB 1228 / SB 525 | AB 1228 Fast Food Council | $9.19 |
| Minimum Wage Liquidated Damages (100% Match) | Lab. Code §1194.2 | Statutory 1x match on shortfall | $9.19 |
| Waiting-Time Penalties (up to 30 Calendar Days) | Lab. Code §203; *Naranjo v. Spectrum* | 2 separated employee(s) | $9,485.76 |
| Itemized Wage Statement Penalties ($50 / $100, $4k cap) | Lab. Code §226(e) | 4 affected employee(s) | $7,000.00 |
| **Direct Wage & Statutory Exposure Subtotal** | Excludes PAGA Civil Penalties | 5 employee(s), 15 shift(s) | **$16,671.55** |
| **AB 2288 PAGA — Uncapped Baseline (100%)** | Lab. Code §2699(f) | 42 emps × 26 PP | **$109,200.00** |
| **AB 2288 PAGA — Post-Notice 60-Day Cure (30% Cap)** | Lab. Code §2699(h) | 70% reduction | $32,760.00 |
| **AB 2288 PAGA — Pre-Notice Compliance (15% Cap)** | Lab. Code §2699(g) | 85% reduction (saves $92,820.00) | **$16,380.00** |
| **Combined Worst-Case Exposure (Direct + Uncapped PAGA)** | Upper Litigation Ceiling | No cure / no reasonable steps | **$125,871.55** |
| **Combined Cured Exposure (Direct + 15% Pre-Notice Cap)** | Proactive Compliance Floor | With documented reasonable steps | **$33,051.55** |
```

### 2. 2024 AB 2288 / SB 92 PAGA Reform Bands (`ca-wage-audit paga --preset warehouse`)

```markdown
- **PAGA Scope:** 85 aggrieved employee(s) × 52 pay period(s) = **4,420** employee-pay-periods
- **Effective Rate/Period:** **$50.00** *(50% AB 2288 weekly payroll equity adjustment applied)*

| PAGA Scenario | Cap % | Reduction | Total Civil Penalty | LWDA Share (65%) | Employee Share (35%) | Savings vs. Uncapped |
| --- | :---: | :---: | ---: | ---: | ---: | ---: |
| Uncapped Baseline (No Cure / No Reasonable Steps) | 100% | 0% | **$221,000.00** | $143,650.00 | $77,350.00 | $0.00 |
| Post-Notice 60-Day Cure (70% Reduction → 30% Cap) | 30% | 70% | **$66,300.00** | $43,095.00 | $23,205.00 | $154,700.00 |
| Pre-Notice Compliance (85% Reduction → 15% Cap) | 15% | 85% | **$33,150.00** | $21,547.50 | $11,602.50 | $187,850.00 |
```

## Included Sample Fixtures (`samples/`)

| Sample File | Format | California Labor Code Rules Exercised |
| --- | :---: | --- |
| [`samples/hospitality-ab1228-ferra.json`](samples/hospitality-ab1228-ferra.json) | JSON | AB 1228 `$20/hr` floor, 7th consecutive workday, *Donohue* late/short meals, *Alvarado* flat-sum bonus, *Ferra* base-rate premium delta, and `§203` waiting-time penalties |
| [`samples/healthcare-sb525-12h.json`](samples/healthcare-sb525-12h.json) | JSON | SB 525 `$25/hr` healthcare floor, `12.0h` vs. `12.5h` 2nd-meal waiver boundary, night differentials folded into RROP, and late 2nd meal audit |
| [`samples/warehouse-7th-day-paga.json`](samples/warehouse-7th-day-paga.json) | JSON | Six `10h+` days testing anti-pyramiding weekly `>40h` OT, piece-rate + attendance bonuses, missed 3rd rest breaks, and 85-employee weekly AB 2288 PAGA equity cap |
| [`samples/sf-saas-exempt-audit.json`](samples/sf-saas-exempt-audit.json) | JSON | San Francisco `$19.18/hr` local minimum wage, `$67,500` vs. `$70,304` 2026 exempt salary shortfall, inside-sales commissions in RROP, and `§203`/`§226(e)` penalties |
| [`samples/timecards-sample.csv`](samples/timecards-sample.csv) | CSV | Flat 15-shift CSV timecard export importable via `-i` or stdin (`-i -`) |

## Programmatic ESM Library API

```js
import {
  CA_MIN_WAGE_TIERS,
  computeCaliforniaWageAudit,
  computePagaReformBands,
  evaluateExemptSalaryThreshold,
  getPresetById,
  parseTimecardCsv,
} from "ca-labor-code-meal-overtime-paga-cli";

const preset = getPresetById("hospitality");
const result = computeCaliforniaWageAudit(preset.shifts, preset.assumptions);

console.log(CA_MIN_WAGE_TIERS.ca_statewide_2026.rateCents); // 1690 ($16.90/hr)
console.log(result.totals.totalUnpaidBreakPremiumsCents);   // 16741 ($167.41)
console.log(result.totals.totalFerraUnderpaymentDeltaCents); // 4241 ($42.41)
console.log(result.totals.pagaPreNotice15Cents);            // 1638000 ($16,380.00)

const paga = computePagaReformBands(50, 26, "default_100", false);
console.log(paga.bands[2].totalPenaltyCents); // 1950000 ($19,500.00 at 15% cap)

const exempt = evaluateExemptSalaryThreshold("Ops Manager", 6_750_000, false);
console.log(exempt.passesSalaryTest, exempt.annualShortfallCents); // false, 280400 ($2,804.00)
```

## CI / Automated Payroll Guardrails

Guardrail flags exit with status code **`2`** when triggered (while runtime/input errors exit **`1`** and compliant audits exit **`0`**):

- `--fail-on-meal-violation` — Exits `2` if any shift triggers a `Lab. Code §512` / `§226.7` missed, late (`>5:00` / `>10:00`), short (`<30m`), or invalidly waived meal violation.
- `--fail-on-minwage-shortfall` — Exits `2` if any shift's base hourly rate falls below the active 2026 California statewide, AB 1228, SB 525, or local municipal minimum wage floor.
- `--fail-on-ferra-underpayment` — Exits `2` if any owed `§226.7` break premium carries an unpaid *Ferra v. Loews* RROP uplift gap above the base hourly rate.

```bash
# Example CI pre-payroll compliance gate
node bin/cli.mjs audit -i payroll-timecards.csv \
  --min-wage ab1228 \
  --fail-on-meal-violation \
  --fail-on-minwage-shortfall \
  --fail-on-ferra-underpayment
```

## Testing

```bash
npm test
# Runs 52 zero-dependency unit & CLI integration tests across 8 suites via `node --test`
```

## Disclaimer & License

> **Non-Legal / Payroll Audit Workpaper Disclaimer:** This open-source CLI and library is an offline educational and payroll audit calculation utility for California Labor Code `§510`, `§511`, `§512`, `§515`, `§515.5`, `§226.7`, `§226(e)`, `§203`, `§1194.2`, *Ferra v. Loews*, *Alvarado v. Dart Container*, *Donohue v. AMN Services*, *Naranjo v. Spectrum Security Services*, *UPS v. Superior Court*, and 2024 AB 2288 / SB 92 PAGA (`§§2699, 2699.3`) calculation mechanics. It does **not** constitute California legal advice, employment counsel representation, DLSE defense advice, or CPA/tax advice. Industry-specific IWC Wage Orders, collective bargaining agreement exemptions, written Alternative Workweek Schedule (`AWS`) elections, valid meal-period waivers, local municipal wage ordinances, and small-employer (`<100`) vs. large-employer (`>=100`) LWDA PAGA cure procedures vary by employer — always consult qualified California employment counsel before paying remediation sums, filing PAGA cure notices, or changing payroll policies.

Licensed under the [MIT License](LICENSE). Built as the open-source CLI companion to **[CaliforniaWageSheet (`https://cawage.hanzilla.co`)](https://cawage.hanzilla.co)** and the offline B2B finance toolkit at **[tools.hanzilla.co (`https://tools.hanzilla.co`)](https://tools.hanzilla.co)**.
