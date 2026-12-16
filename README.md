# br-net-salary

Brazilian net pay calculator for employees (CLT), with the 2026 tables: monthly salary, vacation and 13th salary.

**Try it:** https://renanfever-collab.github.io/br-net-salary/

It computes:

- **INSS**, the social security contribution, progressive over four brackets up to the 2026 ceiling of R$ 8,475.55.
- **IRRF**, the income tax withheld at source, using whichever is larger: legal deductions (INSS plus R$ 189.59 per dependent) or the simplified discount of R$ 607.20.
- **The 2026 income tax reduction** from Law 15.270/2025: no tax up to R$ 5,000 of taxable income, a reduction that phases out linearly up to R$ 7,350.
- **Vacation**: pay for the days taken plus the constitutional one-third, taxed apart from the month's salary, with the option to sell 10 days, which are free of INSS and income tax.
- **13th salary**: proportional to the months worked, taxed exclusively at source with legal deductions only (no simplified discount), split into the two legal installments.

## Usage

```ts
import { calculateNetSalary, calculateVacation, calculateThirteenth } from "./src/netSalary.ts";

calculateNetSalary(6000, 1).net;                        // 5025.52, salary and dependents
calculateVacation(4000, { sellTenDays: false }).net;    // 4662.70
calculateThirteenth(6000, 12).secondInstallment;        // 1973.39, salary and months worked
```

Each result also carries the INSS share per bracket, the deduction used, the tax before the reduction and the reduction itself.

INSS is the exact sum over the brackets. It can differ by one cent from the popular rate-minus-deduction shortcut, whose deductions are themselves rounded.

## Development

Requires Node.js 22.18 or later, which runs TypeScript directly.

```sh
npm install
npm test        # unit tests against hand-computed values
npm run build   # compiles to docs/, which GitHub Pages serves
```

## Sources

- INSS: Portaria Interministerial MPS/MF No. 13/2026.
- IRRF: Receita Federal monthly table for 2026.
- Reduction: Law 15.270/2025, article 3-A of Law 9.250/1995.

Out of scope: transport voucher, health plan, alimony and other payroll deductions; vacation split across two months; severance.

## License

MIT
