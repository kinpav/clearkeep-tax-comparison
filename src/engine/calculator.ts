import type {
  AuditLine,
  CalculationResult,
  CountryResult,
  CountryRule,
  EligibilityStatus,
  SchemeRule,
} from './types'

const n = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback)
const bool = (value: unknown) => value === true
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function progressiveTax(income: number, flatBrackets: number[]): number {
  if (income <= 0) return 0
  let tax = 0
  let previous = 0
  for (let i = 0; i < flatBrackets.length; i += 2) {
    const ceiling = flatBrackets[i]
    const rate = flatBrackets[i + 1]
    const slice = Math.max(0, Math.min(income, ceiling) - previous)
    tax += slice * rate
    previous = ceiling
    if (income <= ceiling) break
  }
  return tax
}

function dividendHealth(dividendLocal: number, minimumSalary: number): number {
  if (dividendLocal < minimumSalary * 6) return 0
  if (dividendLocal < minimumSalary * 12) return minimumSalary * 6 * 0.1
  if (dividendLocal < minimumSalary * 24) return minimumSalary * 12 * 0.1
  return minimumSalary * 24 * 0.1
}

function evaluateEligibility(country: CountryRule, scheme: SchemeRule, revenueLocal: number) {
  const reasons = [...(scheme.eligibility.reasons ?? [])]
  const warnings = [...(scheme.eligibility.warnings ?? [])]
  let status: EligibilityStatus = scheme.eligibility.status
  const threshold = scheme.eligibility.maxRevenueLocal
  if (threshold !== undefined) {
    const allowed = scheme.eligibility.thresholdInclusive ? revenueLocal <= threshold : revenueLocal < threshold
    if (!allowed) {
      status = 'ineligible'
      reasons.push(`Revenue exceeds the ${country.currency} ${threshold.toLocaleString()} scheme limit.`)
    } else if (revenueLocal >= threshold * 0.9) {
      warnings.push(`Revenue is within 10% of the ${country.currency} ${threshold.toLocaleString()} scheme limit.`)
    }
  }
  return { status, reasons, warnings }
}

function calculateAccounting(scheme: SchemeRule, revenueLocal: number) {
  const vatThreshold = scheme.vat.thresholdLocal
  const vatSurcharge = vatThreshold && revenueLocal > vatThreshold ? scheme.accounting.vatSurchargeAnnualLocal ?? 0 : 0
  return scheme.accounting.defaultAnnualLocal + vatSurcharge
}

function toAudit(
  country: CountryRule,
  id: string,
  label: string,
  group: AuditLine['group'],
  amountLocal: number,
  extra: Partial<AuditLine> = {},
): AuditLine {
  return {
    id,
    label,
    group,
    amountLocal: round(amountLocal),
    amountEUR: round(amountLocal / country.localPerEUR),
    ...extra,
  }
}

function calculateScheme(country: CountryRule, scheme: SchemeRule, revenueEUR: number, workCostsEUR: number): CalculationResult {
  const revenue = revenueEUR * country.localPerEUR
  const workCosts = workCostsEUR * country.localPerEUR
  const eligibility = evaluateEligibility(country, scheme, revenue)
  const warnings = [...eligibility.warnings]
  if (scheme.vat.thresholdLocal && revenue > scheme.vat.thresholdLocal) warnings.push(scheme.vat.warning)
  else if (scheme.vat.thresholdLocal && revenue > scheme.vat.thresholdLocal * 0.9) warnings.push(`VAT threshold is approaching. ${scheme.vat.warning}`)
  if (workCosts > revenue) warnings.push('Work costs exceed revenue. Taxes are floored at zero; no refundable loss benefit is assumed.')
  if (country.countryCode === 'TR') warnings.push(country.exchangeRate.note)

  const accounting = calculateAccounting(scheme, revenue)
  const compliance = scheme.annualComplianceLocal
  const audit: AuditLine[] = [
    toAudit(country, 'revenue', 'Annual B2B revenue', 'income', revenue),
    toAudit(country, 'work_costs', 'User-entered work costs', 'cost', -workCosts),
  ]
  let taxes = 0
  let social = 0
  let ownerNetSalary = 0
  let netDividends = 0
  let disposable = 0

  if (scheme.strategy === 'unavailable' || eligibility.status === 'insufficient') {
    audit.push(toAudit(country, 'result', 'Calculation unavailable', 'result', 0, { note: eligibility.reasons.join(' ') }))
  } else if (scheme.strategy === 'progressive_individual_business') {
    const insurance = n(scheme.parameters.selfEmployedSocialAnnualLocal)
    const taxableProfit = Math.max(0, revenue - workCosts - accounting - compliance - insurance)
    const incomeTax = progressiveTax(taxableProfit, scheme.parameters.brackets as number[])
    taxes = incomeTax
    social = insurance
    disposable = revenue - workCosts - accounting - compliance - insurance - incomeTax
    audit.push(
      toAudit(country, 'social', '4/B self-employed insurance', 'social', -insurance, { sourceId: scheme.sourceIds[1] }),
      toAudit(country, 'tax_base', 'Taxable professional profit', 'income', taxableProfit),
      toAudit(country, 'income_tax', 'Progressive income tax', 'tax', -incomeTax, { baseLocal: taxableProfit, sourceId: scheme.sourceIds[0] }),
    )
  } else if (scheme.strategy === 'self_employed_profit_tax') {
    const marginAfterPrivateCosts = Math.max(0, revenue - workCosts - accounting - compliance)
    let pension = n(scheme.parameters.selfEmployedSocialAnnualLocal)
    let health = n(scheme.parameters.selfEmployedHealthAnnualLocal)
    if (bool(scheme.parameters.romaniaPfa)) {
      const salary = n(scheme.parameters.minimumSalaryLocal)
      const netIncome = marginAfterPrivateCosts
      pension = netIncome >= salary * 24 ? salary * 24 * n(scheme.parameters.casRate) : netIncome >= salary * 12 ? salary * 12 * n(scheme.parameters.casRate) : 0
      health = netIncome <= 0 ? 0 : clamp(netIncome, salary * n(scheme.parameters.cassMinimumMonths), salary * n(scheme.parameters.cassMaximumMonths)) * n(scheme.parameters.cassRate)
    }
    const taxBase = Math.max(0, marginAfterPrivateCosts - pension - health)
    const incomeTax = taxBase * n(scheme.parameters.profitTaxRate)
    taxes = incomeTax
    social = pension + health
    disposable = revenue - workCosts - accounting - compliance - pension - health - incomeTax
    audit.push(
      toAudit(country, 'pension', bool(scheme.parameters.romaniaPfa) ? 'Pension contribution (CAS)' : 'Self-employed social contribution', 'social', -pension),
      toAudit(country, 'health', bool(scheme.parameters.romaniaPfa) ? 'Health contribution (CASS)' : 'Self-employed health contribution', 'social', -health),
      toAudit(country, 'tax_base', 'Taxable business income', 'income', taxBase),
      toAudit(country, 'income_tax', 'Business income tax', 'tax', -incomeTax, { baseLocal: taxBase, rate: n(scheme.parameters.profitTaxRate) }),
    )
  } else if (scheme.strategy === 'bulgaria_freelance') {
    const deemedExpenseRate = n(scheme.parameters.statutoryExpenseRate)
    const deemedTaxBase = Math.max(0, revenue * (1 - deemedExpenseRate))
    const monthlyInsuranceBase = clamp(deemedTaxBase / 12, n(scheme.parameters.minimumMonthlyInsuranceBaseLocal), n(scheme.parameters.maximumMonthlyInsuranceBaseLocal))
    const insurance = revenue > 0 ? monthlyInsuranceBase * 12 * n(scheme.parameters.socialRate) : 0
    const taxBase = Math.max(0, deemedTaxBase - insurance)
    const incomeTax = taxBase * n(scheme.parameters.incomeTaxRate)
    taxes = incomeTax
    social = insurance
    disposable = revenue - workCosts - accounting - compliance - insurance - incomeTax
    audit.push(
      toAudit(country, 'deemed_expenses', 'Statutory expense deduction', 'cost', -(revenue * deemedExpenseRate), { rate: deemedExpenseRate }),
      toAudit(country, 'insurance', 'Self-insurance contributions', 'social', -insurance, { baseLocal: monthlyInsuranceBase * 12, rate: n(scheme.parameters.socialRate) }),
      toAudit(country, 'income_tax', 'Personal income tax', 'tax', -incomeTax, { baseLocal: taxBase, rate: n(scheme.parameters.incomeTaxRate) }),
    )
  } else if (scheme.strategy === 'company_salary_dividend') {
    const grossSalary = n(scheme.parameters.monthlyGrossSalaryLocal) * 12
    const employerContributions = grossSalary * n(scheme.parameters.employerContributionRate)
    const employeeContributions = grossSalary * n(scheme.parameters.employeeContributionRate)
    const salaryTaxBase = grossSalary * n(scheme.parameters.salaryTaxableShareAfterEmployee, 1)
    const salaryTax = salaryTaxBase * n(scheme.parameters.salaryIncomeTaxRate)
    ownerNetSalary = Math.max(0, grossSalary - employeeContributions - salaryTax)
    const turnoverTax = revenue * n(scheme.parameters.turnoverTaxRate)
    const companyBeforeCorporateTax = Math.max(0, revenue - workCosts - accounting - compliance - grossSalary - employerContributions - turnoverTax)
    const belowLimit = n(scheme.parameters.corporateZeroRevenueLimitLocal) && revenue <= n(scheme.parameters.corporateZeroRevenueLimitLocal)
    const corporateRate = belowLimit ? n(scheme.parameters.corporateRateBelowLimit) : n(scheme.parameters.corporateRateAboveLimit)
    const corporateTax = companyBeforeCorporateTax * corporateRate
    const grossDividend = Math.max(0, companyBeforeCorporateTax - corporateTax)
    const dividendTax = grossDividend * n(scheme.parameters.dividendRate)
    const dividendCass = bool(scheme.parameters.dividendCass) ? dividendHealth(grossDividend, n(scheme.parameters.minimumSalaryLocal)) : 0
    netDividends = Math.max(0, grossDividend - dividendTax - dividendCass)
    disposable = ownerNetSalary + netDividends
    taxes = turnoverTax + corporateTax + salaryTax + dividendTax
    social = employerContributions + employeeContributions + dividendCass
    audit.push(
      toAudit(country, 'gross_salary', 'Owner gross salary — company cash cost', 'cost', -grossSalary),
      toAudit(country, 'employer_payroll', 'Employer payroll contributions', 'social', -employerContributions, { baseLocal: grossSalary, rate: n(scheme.parameters.employerContributionRate) }),
      toAudit(country, 'employee_payroll', 'Employee social/health deductions', 'social', -employeeContributions, { baseLocal: grossSalary, rate: n(scheme.parameters.employeeContributionRate) }),
      toAudit(country, 'salary_tax', 'Owner salary income tax', 'tax', -salaryTax),
      toAudit(country, 'net_salary', 'Owner net salary returned to owner', 'income', ownerNetSalary),
      toAudit(country, 'turnover_tax', 'Company turnover tax', 'tax', -turnoverTax, { baseLocal: revenue, rate: n(scheme.parameters.turnoverTaxRate) }),
      toAudit(country, 'corporate_tax', 'Corporate profit tax', 'tax', -corporateTax, { baseLocal: companyBeforeCorporateTax, rate: corporateRate }),
      toAudit(country, 'dividend_tax', 'Dividend withholding tax', 'tax', -dividendTax, { baseLocal: grossDividend, rate: n(scheme.parameters.dividendRate) }),
      toAudit(country, 'dividend_health', 'Dividend-linked health contribution', 'social', -dividendCass),
      toAudit(country, 'net_dividends', 'Net dividends', 'income', netDividends),
    )
  } else if (scheme.strategy === 'company_dividend_only') {
    const ownerSocial = n(scheme.parameters.ownerSocialAnnualLocal)
    const companyProfit = Math.max(0, revenue - workCosts - accounting - compliance - ownerSocial)
    const corporateTax = companyProfit * n(scheme.parameters.corporateRate)
    const grossDividend = Math.max(0, companyProfit - corporateTax)
    const dividendTax = grossDividend * n(scheme.parameters.dividendRate)
    const dividendCass = bool(scheme.parameters.dividendCass) ? dividendHealth(grossDividend, n(scheme.parameters.minimumSalaryLocal)) : 0
    netDividends = Math.max(0, grossDividend - dividendTax - dividendCass)
    disposable = netDividends
    taxes = corporateTax + dividendTax
    social = ownerSocial + dividendCass
    audit.push(
      toAudit(country, 'owner_social', 'Owner self-insurance', 'social', -ownerSocial),
      toAudit(country, 'profit_before_tax', 'Company profit before tax', 'income', companyProfit),
      toAudit(country, 'corporate_tax', 'Corporate profit tax', 'tax', -corporateTax, { baseLocal: companyProfit, rate: n(scheme.parameters.corporateRate) }),
      toAudit(country, 'dividend_tax', 'Dividend withholding tax', 'tax', -dividendTax, { baseLocal: grossDividend, rate: n(scheme.parameters.dividendRate) }),
      toAudit(country, 'dividend_health', 'Dividend-linked health contribution', 'social', -dividendCass),
      toAudit(country, 'net_dividends', 'Net dividends', 'income', netDividends),
    )
  }

  audit.push(
    toAudit(country, 'accounting', 'Accountant / bookkeeping estimate', 'compliance', -accounting),
    toAudit(country, 'compliance', 'Recurring compliance costs', 'compliance', -compliance),
    toAudit(country, 'disposable', 'Real disposable income', 'result', disposable),
  )

  const accountingCompliance = accounting + compliance
  const mandatoryCost = taxes + social + accountingCompliance
  const localAmounts = {
    revenue,
    workCosts,
    taxes,
    socialPayroll: social,
    accountingCompliance,
    ownerNetSalary,
    netDividends,
    disposableIncome: disposable,
  }
  const eurAmounts = Object.fromEntries(Object.entries(localAmounts).map(([key, value]) => [key, round(value / country.localPerEUR)])) as CalculationResult['amountsEUR']

  return {
    country,
    scheme,
    eligibility,
    amountsEUR: eurAmounts,
    amountsLocal: Object.fromEntries(Object.entries(localAmounts).map(([key, value]) => [key, round(value)])) as CalculationResult['amountsLocal'],
    metrics: {
      effectiveMandatoryCostPct: revenue > 0 ? (mandatoryCost / revenue) * 100 : 0,
      effectiveTaxPct: revenue > 0 ? (taxes / revenue) * 100 : 0,
      retentionPct: revenue > 0 ? (disposable / revenue) * 100 : 0,
    },
    auditTrail: audit,
    assumptions: scheme.assumptions,
    warnings,
  }
}

export function calculateCountries(countries: CountryRule[], revenueEUR: number, workCostsEUR: number): CountryResult[] {
  return countries.map((country) => {
    const schemes = country.schemes.map((scheme) => calculateScheme(country, scheme, revenueEUR, workCostsEUR))
    const best = schemes
      .filter((result) => result.scheme.rankable && result.eligibility.status === 'eligible' && result.scheme.confidence !== 'low')
      .sort((a, b) => b.amountsEUR.disposableIncome - a.amountsEUR.disposableIncome)[0]
    return { country, schemes, best }
  })
}
