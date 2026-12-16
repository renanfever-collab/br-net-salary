// Brazilian net pay for an employee (CLT): monthly salary, vacation and 13th salary, 2026 tables.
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

// Law 15.270/2025: tax reduction keyed on the gross taxable income of the calculation.
// Up to R$ 5,000 the tax is zeroed; it then phases out linearly and ends at R$ 7,350.
// Paragraph 3 extends it to the 13th salary.
const reductionFor = (income: number, tax: number) =>
  income <= 5000 ? tax : income <= 7350 ? Math.min(tax, 978.62 - 0.133145 * income) : 0;

// toPrecision drops binary noise first: 1621 * 0.075 is 121.57499... in floating point.
const round = (value: number) => Math.round(Number((value * 100).toPrecision(12))) / 100;

const assertInputs = (amount: number, dependents: number) => {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("salary must be a non-negative number");
  if (!Number.isInteger(dependents) || dependents < 0) throw new RangeError("dependents must be a non-negative integer");
};

export type InssBracketShare = { from: number; upTo: number; rate: number; amount: number };

export function calculateInss(base: number) {
  let from = 0;
  const brackets: InssBracketShare[] = [];
  for (const { upTo, rate } of INSS_BRACKETS) {
    if (base <= from) break;
    brackets.push({ from, upTo, rate, amount: (Math.min(base, upTo) - from) * rate });
    from = upTo;
  }
  // Exact sum over the brackets, rounded once. The popular rate-minus-deduction shortcut can
  // differ by one cent because its deductions are themselves rounded.
  const total = round(brackets.reduce((sum, b) => sum + b.amount, 0));
  // Shown per bracket rounded; the top bracket absorbs the cent so the lines add up to the total.
  for (const b of brackets) b.amount = round(b.amount);
  const top = brackets.at(-1);
  if (top) top.amount = round(top.amount + total - brackets.reduce((sum, b) => sum + b.amount, 0));
  return { total, brackets };
}

export type IncomeTax = {
  deductionUsed: "legal" | "simplified";
  deduction: number;
  taxBase: number;
  taxBeforeReduction: number;
  reduction: number;
  irrf: number;
};

// allowSimplified: the simplified discount replaces legal deductions on monthly income,
// but not on the 13th salary, which is taxed exclusively at source.
export function calculateIncomeTax(taxable: number, inss: number, dependents: number, allowSimplified: boolean): IncomeTax {
  const legal = inss + dependents * DEPENDENT_DEDUCTION;
  const deductionUsed = allowSimplified && SIMPLIFIED_DISCOUNT > legal ? "simplified" : "legal";
  const deduction = round(deductionUsed === "simplified" ? SIMPLIFIED_DISCOUNT : legal);
  const taxBase = round(Math.max(0, taxable - deduction));
  const row = IRRF_TABLE.find((r) => taxBase <= r.upTo)!;
  const taxBeforeReduction = round(Math.max(0, taxBase * row.rate - row.deduct));
  const reduction = round(Math.max(0, reductionFor(taxable, taxBeforeReduction)));
  return { deductionUsed, deduction, taxBase, taxBeforeReduction, reduction, irrf: round(taxBeforeReduction - reduction) };
}

export type NetSalary = IncomeTax & {
  gross: number;
  inss: number;
  inssBrackets: InssBracketShare[];
  net: number;
};

export function calculateNetSalary(gross: number, dependents = 0): NetSalary {
  assertInputs(gross, dependents);
  gross = round(gross);
  const inss = calculateInss(gross);
  const tax = calculateIncomeTax(gross, inss.total, dependents, true);
  return { gross, inss: inss.total, inssBrackets: inss.brackets, ...tax, net: round(gross - inss.total - tax.irrf) };
}

export type Vacation = IncomeTax & {
  restDays: number;
  vacationPay: number;
  vacationThird: number;
  taxable: number;
  inss: number;
  inssBrackets: InssBracketShare[];
  soldDaysPay: number;
  net: number;
};

// Vacation taken in one block. Selling 10 days ("abono pecuniario") pays them, plus their third,
// free of INSS and income tax. Vacation pay is taxed apart from the month's salary.
export function calculateVacation(salary: number, { sellTenDays = false, dependents = 0 } = {}): Vacation {
  assertInputs(salary, dependents);
  const daily = salary / 30;
  const restDays = sellTenDays ? 20 : 30;
  const vacationPay = round(daily * restDays);
  const vacationThird = round(vacationPay / 3);
  const taxable = round(vacationPay + vacationThird);
  const soldDaysPay = sellTenDays ? round(daily * 10 * (4 / 3)) : 0;
  const inss = calculateInss(taxable);
  const tax = calculateIncomeTax(taxable, inss.total, dependents, true);
  return {
    restDays,
    vacationPay,
    vacationThird,
    taxable,
    inss: inss.total,
    inssBrackets: inss.brackets,
    ...tax,
    soldDaysPay,
    net: round(taxable + soldDaysPay - inss.total - tax.irrf),
  };
}

export type Thirteenth = IncomeTax & {
  months: number;
  gross: number;
  inss: number;
  inssBrackets: InssBracketShare[];
  firstInstallment: number;
  secondInstallment: number;
  net: number;
};

// months: months worked in the year, counting a month with 15 or more days worked.
// The first installment is half the gross with no deductions; the second carries them all.
export function calculateThirteenth(salary: number, months = 12, dependents = 0): Thirteenth {
  assertInputs(salary, dependents);
  if (!Number.isInteger(months) || months < 1 || months > 12) throw new RangeError("months must be an integer from 1 to 12");
  const gross = round((salary * months) / 12);
  const inss = calculateInss(gross);
  const tax = calculateIncomeTax(gross, inss.total, dependents, false);
  const firstInstallment = round(gross / 2);
  const net = round(gross - inss.total - tax.irrf);
  return {
    months,
    gross,
    inss: inss.total,
    inssBrackets: inss.brackets,
    ...tax,
    firstInstallment,
    secondInstallment: round(net - firstInstallment),
    net,
  };
}
