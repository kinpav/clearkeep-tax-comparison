export type Confidence = 'high' | 'medium' | 'low'
export type EligibilityStatus = 'eligible' | 'conditional' | 'ineligible' | 'insufficient'
export type Strategy =
  | 'self_employed_profit_tax'
  | 'progressive_individual_business'
  | 'company_salary_dividend'
  | 'company_dividend_only'
  | 'bulgaria_freelance'
  | 'unavailable'

export interface Source {
  id: string
  title: string
  issuingBody: string
  url: string
  effectiveDate?: string
  accessedDate: string
  supports: string
}

export interface SchemeRule {
  id: string
  localName: string
  displayName: string
  category: string
  description: string
  strategy: Strategy
  confidence: Confidence
  rankable: boolean
  headlineRateLabel: string
  verifiedAt: string
  eligibility: {
    status: EligibilityStatus
    maxRevenueLocal?: number
    thresholdInclusive?: boolean
    reasons?: string[]
    warnings?: string[]
  }
  parameters: Record<string, number | number[] | string | boolean>
  accounting: {
    lowAnnualLocal: number
    defaultAnnualLocal: number
    highAnnualLocal: number
    vatSurchargeAnnualLocal?: number
    payrollSurchargeAnnualLocal?: number
  }
  annualComplianceLocal: number
  registrationCostLocal: number
  vat: {
    thresholdLocal?: number
    standardRate: number
    warning: string
  }
  assumptions: string[]
  limitations: string[]
  sourceIds: string[]
}

export interface CountryRule {
  countryCode: string
  countryName: string
  flag: string
  taxYear: number
  currency: string
  locale: string
  localPerEUR: number
  exchangeRate: {
    asOf: string
    sourceId: string
    note: string
  }
  ruleVersion: string
  schemes: SchemeRule[]
  sources: Source[]
}

export interface AuditLine {
  id: string
  label: string
  group: 'income' | 'cost' | 'tax' | 'social' | 'compliance' | 'result'
  baseLocal?: number
  rate?: number
  amountLocal: number
  amountEUR: number
  sourceId?: string
  note?: string
}

export interface CalculationResult {
  country: CountryRule
  scheme: SchemeRule
  eligibility: {
    status: EligibilityStatus
    reasons: string[]
    warnings: string[]
  }
  amountsEUR: {
    revenue: number
    workCosts: number
    taxes: number
    socialPayroll: number
    accountingCompliance: number
    ownerNetSalary: number
    netDividends: number
    disposableIncome: number
  }
  amountsLocal: CalculationResult['amountsEUR']
  metrics: {
    effectiveMandatoryCostPct: number
    effectiveTaxPct: number
    retentionPct: number
  }
  auditTrail: AuditLine[]
  assumptions: string[]
  warnings: string[]
}

export interface CountryResult {
  country: CountryRule
  schemes: CalculationResult[]
  best?: CalculationResult
}
