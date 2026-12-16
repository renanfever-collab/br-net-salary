# br-net-salary

Brazilian monthly net salary calculator for employees (CLT), with the 2026 tables.

**Try it:** https://renanfever-collab.github.io/br-net-salary/

It computes:

- **INSS**, the social security contribution, progressive over four brackets up to the 2026 ceiling of R$ 8,475.55.
- **IRRF**, the income tax withheld at source, using whichever is larger: legal deductions (INSS plus R$ 189.59 per dependent) or the simplified discount of R$ 607.20.
- **The 2026 income tax reduction** from Law 15.270/2025: no tax up to R$ 5,000 of monthly taxable income, a reduction that phases out linearly up to R$ 7,350.

## Usage

```ts
import { calculateNetSalary } from "./src/netSalary.ts";

const r = calculateNetSalary(6000, 1); // gross salary, number of dependents
r.inss; // 641.51
r.irrf; // 332.97
r.net;  // 5025.52
```

The result also carries the INSS share per bracket, the deduction used, the tax before the reduction and the reduction itself.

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

Out of scope: transport voucher, health plan, alimony and other payroll deductions; 13th salary, vacation and severance.

## License

MIT
