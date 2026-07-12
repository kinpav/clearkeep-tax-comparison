# Known limitations and unresolved questions

This MVP is deliberately conservative. Items below are disclosed in the UI or prevent a regime from winning.

## Cross-country

- Accounting prices are transparent planning estimates; production review should replace them with two or three current local provider quotes for each VAT/payroll profile.
- VAT registration is detected at a high level, but VAT cash flow, recovery, place of supply and refund timing are not calculated.
- Current-year revenue is used as a proxy where prior-year revenue controls eligibility.
- First-year registration costs are stored but excluded from recurring-year ranking.
- Family deductions, treaty positions, other income, citizenship, immigration eligibility and regulated professions are outside scope.

## Albania

- Confirm the exact 2026 interaction between the ALL 14m profit-tax threshold and the professional-service exclusions/activity list.
- Confirm whether the modeled owner-administrator payroll is mandatory for the actual SHPK mandate and whether a different base applies.
- Replace the planning EUR/ALL rate and accounting fees with a formally captured dated source before production.

## Turkey

- Confirm the final personal declaration and tax-credit treatment of dividends for each modeled income level; the MVP uses withholding as the extraction tax.
- Validate whether domestic minimum corporate tax exceeds ordinary corporate tax for any acceptance scenario.
- Special newcomer, export and technology-zone incentives remain non-rankable because the two MVP inputs cannot test their facts.

## Romania

- Confirm the correct statutory exchange rate used for the EUR 100,000 microenterprise test when prior-year figures control eligibility.
- Confirm owner-as-employee implementation and administrator mandate for each actual company.
- The model annualizes a threshold crossing instead of calculating quarter-by-quarter transition.

## Bulgaria

- Confirm the 2026 combined self-insurance rate and annual true-up for the owner’s selected insurance coverage.
- Confirm that a 25% statutory expense deduction applies to the exact professional activity.
- The app correctly treats EUR—not BGN—as the 2026 statutory currency, while legacy values may still be dual-displayed during the transition period.
