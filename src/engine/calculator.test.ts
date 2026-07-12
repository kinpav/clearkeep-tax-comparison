import { describe, expect, it } from 'vitest'
import { countries } from '../data/countries'
import { calculateCountries, progressiveTax } from './calculator'

describe('calculation engine', () => {
  it('uses the progressive schedule without taxing below zero', () => {
    expect(progressiveTax(-1, [100, 0.1, 200, 0.2])).toBe(0)
    expect(progressiveTax(150, [100, 0.1, 200, 0.2])).toBe(20)
  })

  it('calculates every country from the same inputs', () => {
    const results = calculateCountries(countries, 80_000, 10_000)
    expect(results).toHaveLength(4)
    expect(results.every((country) => country.best)).toBe(true)
    expect(results.every((country) => country.schemes.length >= 2)).toBe(true)
  })

  it('enforces the Romanian microenterprise threshold exactly', () => {
    const exact = calculateCountries(countries, 100_000, 10_000)
      .find((country) => country.country.countryCode === 'RO')!
      .schemes.find((scheme) => scheme.scheme.id === 'ro_srl_micro')!
    const above = calculateCountries(countries, 100_000.01, 10_000)
      .find((country) => country.country.countryCode === 'RO')!
      .schemes.find((scheme) => scheme.scheme.id === 'ro_srl_micro')!
    expect(exact.eligibility.status).toBe('eligible')
    expect(above.eligibility.status).toBe('ineligible')
  })

  it('keeps payroll and owner net salary as separate audit lines', () => {
    const micro = calculateCountries(countries, 80_000, 10_000)
      .find((country) => country.country.countryCode === 'RO')!
      .schemes.find((scheme) => scheme.scheme.id === 'ro_srl_micro')!
    expect(micro.auditTrail.some((line) => line.id === 'employer_payroll')).toBe(true)
    expect(micro.auditTrail.some((line) => line.id === 'employee_payroll')).toBe(true)
    expect(micro.auditTrail.some((line) => line.id === 'net_salary')).toBe(true)
    expect(micro.auditTrail.some((line) => line.id === 'dividend_health')).toBe(true)
  })

  it('does not invent refundable tax when costs exceed revenue', () => {
    const results = calculateCountries(countries, 10_000, 20_000)
    for (const country of results) {
      for (const scheme of country.schemes) {
        expect(scheme.amountsEUR.taxes).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('uses EUR as Bulgaria’s 2026 statutory currency', () => {
    const bulgaria = countries.find((country) => country.countryCode === 'BG')!
    expect(bulgaria.currency).toBe('EUR')
    expect(bulgaria.localPerEUR).toBe(1)
  })
})
