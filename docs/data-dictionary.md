# Rule data dictionary

## Country

- `countryCode`, `countryName`, `flag`: display identity.
- `taxYear`: year for which the rules apply.
- `currency`, `localPerEUR`: statutory currency and local units per euro. Bulgaria uses EUR in 2026.
- `exchangeRate`: value date, source and sensitivity note.
- `ruleVersion`: human-readable version shown in correction reports.
- `sources`: issuing body, URL, effective/access dates and the exact rule supported.

## Scheme

- `id`, `localName`, `displayName`, `category`: stable identity and user labels.
- `strategy`: named deterministic calculation function.
- `confidence`: high, medium or low source confidence.
- `rankable`: hard safeguard controlling winner eligibility.
- `eligibility`: initial state, local-currency threshold, inclusive boundary, reasons and warnings.
- `parameters`: rates, brackets, salary/contribution bases and strategy switches. No executable code.
- `accounting`: annual low/default/high planning estimate and VAT/payroll surcharges.
- `annualComplianceLocal`, `registrationCostLocal`: recurring and first-year costs, stored separately.
- `vat`: threshold, standard rate and cross-border warning.
- `assumptions`, `limitations`, `sourceIds`: user-visible audit context.

## Output

- `amountsEUR` and `amountsLocal`: revenue, work costs, tax, social/payroll, accounting/compliance, net salary, net dividends and disposable income.
- `effectiveMandatoryCostPct`: taxes + mandatory contributions + recurring accountant/compliance divided by revenue.
- `effectiveTaxPct`: modeled taxes divided by revenue.
- `retentionPct`: disposable income divided by revenue.
- `auditTrail`: each visible line item with group, base, rate, local amount, EUR amount and optional source.
