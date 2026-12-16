import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateNetSalary } from "./netSalary.ts";

// Expected values computed by hand with the official rate-minus-deduction formulas.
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
