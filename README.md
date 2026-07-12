# ClearKeep — Real Net Income Comparison

A responsive React + TypeScript web application that compares modeled 2026 disposable income for a B2B professional in Albania, Turkey, Romania and Bulgaria.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local address printed by Vite. Production verification:

```bash
pnpm test
pnpm build
```

## Product behavior

- Two required EUR inputs: annual B2B revenue and work-related costs.
- All calculations run locally in the browser.
- Each country displays its best rankable eligible structure, alternatives and excluded schemes.
- Every amount comes from deterministic TypeScript strategies and versioned country data.
- Tax, social/payroll, accounting/compliance and owner extraction are separate audit lines.
- Low-confidence or insufficient-data structures cannot win.
- VAT is a warning/compliance layer, not an income or full cash-flow calculation.

## Project structure

```text
src/data/2026/        Versioned country rule files
src/engine/           Pure calculation, eligibility and output types
src/App.tsx           Responsive product interface
research/             Country research memoranda
docs/                 Data dictionary and known limitations
```

## Updating a rule

1. Research the change from an official source and add it to the relevant memorandum.
2. Update the country JSON file, including `verifiedAt`, `ruleVersion`, source metadata and any warnings.
3. Keep statutory local-currency values in the rule file; do not add rates to React components.
4. Add boundary tests for any threshold or eligibility change.
5. Run `pnpm test` and `pnpm build`.

## Adding a country

Create a country rule file conforming to `CountryRule`, add required calculation parameters or a small named strategy, write threshold and reconciliation tests, then register it in `src/data/countries.ts`. A country should not be rankable until official rule sources, practical interpretation and accounting-cost assumptions are documented.

## Deployment

The production output is the `dist/` directory and can be deployed to any static host. No backend is required. Before production, connect the correction form to a sanitized email or ticket workflow and replace market accounting estimates with locally reviewed quotes.
