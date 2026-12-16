import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateNetSalary, calculateThirteenth, calculateVacation } from "./netSalary.ts";

// Expected values computed by hand. INSS is the exact sum over the brackets, which can differ
// by one cent from the popular rate-minus-deduction shortcut, whose deductions are rounded.
const cases = [
  { gross: 1621, dependents: 0, inss: 121.58, irrf: 0, net: 1499.42 },
  { gross: 3000, dependents: 0, inss: 248.6, irrf: 0, net: 2751.4 },
  // Tax before the reduction is exactly 312.89, so the reduction zeroes it.
  { gross: 5000, dependents: 0, inss: 501.51, irrf: 0, net: 4498.49 },
  { gross: 6000, dependents: 0, inss: 641.51, irrf: 385.1, net: 4973.39 },
  { gross: 6000, dependents: 1, inss: 641.51, irrf: 332.97, net: 5025.52 },
  { gross: 7350, dependents: 0, inss: 830.51, irrf: 884.13, net: 5635.36 },
  // INSS stops at the 8,475.55 ceiling.
  { gross: 10000, dependents: 0, inss: 988.09, irrf: 1569.55, net: 7442.36 },
];

for (const c of cases) {
  test(`gross ${c.gross} with ${c.dependents} dependents`, () => {
    const r = calculateNetSalary(c.gross, c.dependents);
    assert.deepEqual({ inss: r.inss, irrf: r.irrf, net: r.net }, { inss: c.inss, irrf: c.irrf, net: c.net });
  });
}

test("uses the simplified discount when it beats legal deductions", () => {
  assert.equal(calculateNetSalary(5000).deductionUsed, "simplified");
  assert.equal(calculateNetSalary(5000, 2).deductionUsed, "legal");
});

test("reduction is never larger than the tax", () => {
  const r = calculateNetSalary(5000, 2);
  assert.equal(r.reduction, r.taxBeforeReduction);
  assert.equal(r.irrf, 0);
});

test("INSS bracket lines add up to the total", () => {
  for (const gross of [4500, 5000, 6000, 10000]) {
    const r = calculateNetSalary(gross);
    const sum = Math.round(r.inssBrackets.reduce((s, b) => s + b.amount, 0) * 100) / 100;
    assert.equal(sum, r.inss);
  }
});

test("rejects invalid input", () => {
  assert.throws(() => calculateNetSalary(-1), RangeError);
  assert.throws(() => calculateNetSalary(3000, 1.5), RangeError);
});

test("vacation of 30 days above the reduction range", () => {
  const r = calculateVacation(6000);
  assert.deepEqual([r.taxable, r.inss, r.reduction, r.irrf, r.net], [8000, 921.51, 0, 1037.85, 6040.64]);
});

test("vacation inside the reduction phase-out", () => {
  const r = calculateVacation(4000);
  assert.deepEqual([r.taxable, r.inss, r.taxBeforeReduction, r.reduction, r.irrf, r.net], [5333.33, 548.18, 390.96, 268.51, 122.45, 4662.7]);
});

test("selling 10 vacation days pays them free of INSS and tax", () => {
  const r = calculateVacation(3000, { sellTenDays: true });
  assert.deepEqual([r.restDays, r.taxable, r.soldDaysPay, r.inss, r.irrf, r.net], [20, 2666.67, 1333.33, 215.69, 0, 3784.31]);
});

test("13th salary has no simplified discount and splits into two installments", () => {
  const r = calculateThirteenth(6000);
  assert.equal(r.deductionUsed, "legal");
  assert.deepEqual([r.inss, r.irrf, r.firstInstallment, r.secondInstallment, r.net], [641.51, 385.1, 3000, 1973.39, 4973.39]);
});

test("13th salary up to 5,000 is fully exempt even when the table tax exceeds 312.89", () => {
  const r = calculateThirteenth(5000);
  assert.equal(r.taxBeforeReduction, 336.67);
  assert.equal(r.irrf, 0);
  assert.equal(r.net, 4498.49);
});

test("13th salary is proportional to months worked", () => {
  const r = calculateThirteenth(6000, 6);
  assert.deepEqual([r.gross, r.inss, r.irrf, r.net], [3000, 248.6, 0, 2751.4]);
});

test("13th salary above 7,350 gets no reduction", () => {
  const r = calculateThirteenth(8000);
  assert.deepEqual([r.inss, r.reduction, r.irrf, r.net], [921.51, 0, 1037.85, 6040.64]);
  assert.throws(() => calculateThirteenth(8000, 13), RangeError);
});
