// Brazilian monthly net salary for an employee (CLT), 2026 tables.
// Sources:
//   INSS: Portaria Interministerial MPS/MF No. 13/2026.
//   IRRF: Receita Federal monthly table for 2026 and Lei 15.270/2025, article 3-A of Lei 9.250/1995.

type Bracket = { upTo: number; rate: number };

const INSS_BRACKETS: Bracket[] = [
  { upTo: 1621.0, rate: 0.075 },
  { upTo: 2902.84, rate: 0.09 },
  { upTo: 4354.27, rate: 0.12 },
  { upTo: 8475.55, rate: 0.14 },
];

const IRRF_TABLE = [
  { upTo: 2428.8, rate: 0, deduct: 0 },
  { upTo: 2826.65, rate: 0.075, deduct: 182.16 },
  { upTo: 3751.05, rate: 0.15, deduct: 394.16 },
  { upTo: 4664.68, rate: 0.225, deduct: 675.49 },
  { upTo: Infinity, rate: 0.275, deduct: 908.73 },
];

const DEPENDENT_DEDUCTION = 189.59;
const SIMPLIFIED_DISCOUNT = 607.2;

// Law 15.270/2025: monthly tax reduction, based on the monthly taxable income.
const REDUCTION_FULL_UP_TO = 5000;
const REDUCTION_FULL_AMOUNT = 312.89;
const REDUCTION_ENDS_AT = 7350;
const reductionFor = (income: number) =>
  income <= REDUCTION_FULL_UP_TO
    ? REDUCTION_FULL_AMOUNT
    : income <= REDUCTION_ENDS_AT
      ? 978.62 - 0.133145 * income
      : 0;

// toPrecision drops binary noise first: 1621 * 0.075 is 121.57499... in floating point.
const round = (value: number) => Math.round(Number((value * 100).toPrecision(12))) / 100;

export type InssBracketShare = { from: number; upTo: number; rate: number; amount: number };

export type NetSalary = {
  gross: number;
  inss: number;
  inssBrackets: InssBracketShare[];
  deductionUsed: "legal" | "simplified";
  deduction: number;
  taxBase: number;
  taxBeforeReduction: number;
  reduction: number;
  irrf: number;
  net: number;
};

export function calculateNetSalary(gross: number, dependents = 0): NetSalary {
  if (!Number.isFinite(gross) || gross < 0) throw new RangeError("gross must be a non-negative number");
  if (!Number.isInteger(dependents) || dependents < 0) throw new RangeError("dependents must be a non-negative integer");

  let from = 0;
  const inssBrackets: InssBracketShare[] = [];
  for (const { upTo, rate } of INSS_BRACKETS) {
    if (gross <= from) break;
    const amount = (Math.min(gross, upTo) - from) * rate;
    inssBrackets.push({ from, upTo, rate, amount });
    from = upTo;
  }
  // Rounded once, on the total, so it equals the official rate-minus-deduction formula;
  // rounding each bracket first can drift by one cent.
  const inss = round(inssBrackets.reduce((sum, b) => sum + b.amount, 0));
  // Shown per bracket rounded; the top bracket absorbs the cent so the lines add up to the total.
  for (const b of inssBrackets) b.amount = round(b.amount);
  const top = inssBrackets.at(-1);
  if (top) top.amount = round(top.amount + inss - inssBrackets.reduce((sum, b) => sum + b.amount, 0));

  // The taxpayer gets whichever is larger: legal deductions or the simplified discount.
  const legal = inss + dependents * DEPENDENT_DEDUCTION;
  const deductionUsed = legal > SIMPLIFIED_DISCOUNT ? "legal" : "simplified";
  const deduction = round(Math.max(legal, SIMPLIFIED_DISCOUNT));
  const taxBase = round(Math.max(0, gross - deduction));

  const row = IRRF_TABLE.find((r) => taxBase <= r.upTo)!;
  const taxBeforeReduction = round(Math.max(0, taxBase * row.rate - row.deduct));
  const reduction = round(Math.min(taxBeforeReduction, Math.max(0, reductionFor(gross))));
  const irrf = round(taxBeforeReduction - reduction);

  return {
    gross: round(gross),
    inss,
    inssBrackets,
    deductionUsed,
    deduction,
    taxBase,
    taxBeforeReduction,
    reduction,
    irrf,
    net: round(gross - inss - irrf),
  };
}
