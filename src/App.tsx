import { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  ExternalLink,
  FileWarning,
  Flag,
  Info,
  Mail,
  Menu,
  Scale,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { countries } from './data/countries'
import { calculateCountries } from './engine/calculator'
import type { CalculationResult, CountryResult, EligibilityStatus } from './engine/types'

type SortMode = 'income' | 'burden' | 'alpha'

const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const pct = (value: number) => `${value.toFixed(1)}%`
const statusLabel: Record<EligibilityStatus, string> = {
  eligible: 'Eligible',
  conditional: 'Conditional',
  ineligible: 'Ineligible',
  insufficient: 'Insufficient data',
}

function localMoney(result: CalculationResult, amount: number) {
  return new Intl.NumberFormat(result.country.locale, {
    style: 'currency',
    currency: result.country.currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

function Tooltip({ text }: { text: string }) {
  return (
    <span className="tooltip" tabIndex={0} aria-label={text}>
      <Info size={14} />
      <span className="tooltip-popover">{text}</span>
    </span>
  )
}

function StatusBadge({ status, confidence }: { status: EligibilityStatus; confidence?: string }) {
  return (
    <span className={`status status-${status}`}>
      {status === 'eligible' ? <CircleCheck size={14} /> : <CircleAlert size={14} />}
      {statusLabel[status]}{confidence ? ` · ${confidence} confidence` : ''}
    </span>
  )
}

function BreakdownBar({ result }: { result: CalculationResult }) {
  const revenue = Math.max(1, result.amountsEUR.revenue)
  const parts = [
    { label: 'Work costs', value: result.amountsEUR.workCosts, className: 'bar-costs' },
    { label: 'Taxes', value: result.amountsEUR.taxes, className: 'bar-taxes' },
    { label: 'Social & payroll', value: result.amountsEUR.socialPayroll, className: 'bar-social' },
    { label: 'Accounting', value: result.amountsEUR.accountingCompliance, className: 'bar-accounting' },
    { label: 'You keep', value: Math.max(0, result.amountsEUR.disposableIncome), className: 'bar-keep' },
  ]
  return (
    <div className="breakdown-wrap">
      <div className="breakdown-bar" aria-label="Revenue allocation">
        {parts.map((part) => (
          <span key={part.label} className={part.className} style={{ width: `${Math.max(0, (part.value / revenue) * 100)}%` }} title={`${part.label}: ${eur.format(part.value)}`} />
        ))}
      </div>
      <div className="bar-legend">
        {parts.map((part) => <span key={part.label}><i className={part.className} />{part.label}</span>)}
      </div>
    </div>
  )
}

function SchemeDetail({ result, best, onReport }: { result: CalculationResult; best: boolean; onReport: () => void }) {
  const [open, setOpen] = useState(best)
  const sources = result.country.sources.filter((source) => result.scheme.sourceIds.includes(source.id))
  return (
    <div className={`scheme ${best ? 'scheme-best' : ''}`}>
      <button className="scheme-trigger" onClick={() => setOpen(!open)} aria-expanded={open}>
        <div>
          <div className="scheme-title-row">
            <strong>{result.scheme.displayName}</strong>
            {best && <span className="mini-best"><Check size={12} />Best in country</span>}
          </div>
          <span>{result.scheme.localName}</span>
        </div>
        <div className="scheme-trigger-meta">
          {result.eligibility.status === 'eligible' && <b>{eur.format(result.amountsEUR.disposableIncome)}</b>}
          <StatusBadge status={result.eligibility.status} />
          <ChevronDown className={open ? 'rotate' : ''} size={18} />
        </div>
      </button>
      {open && (
        <div className="scheme-body">
          <div className="scheme-intro">
            <p>{result.scheme.description}</p>
            <div><span>Headline rate</span><strong>{result.scheme.headlineRateLabel}</strong><small>Not equal to total burden</small></div>
          </div>

          {result.eligibility.reasons.length > 0 && <div className="notice notice-red"><CircleAlert size={17} /><div><strong>Why this is unavailable</strong>{result.eligibility.reasons.map((reason) => <p key={reason}>{reason}</p>)}</div></div>}
          {result.warnings.length > 0 && <div className="notice notice-amber"><FileWarning size={17} /><div><strong>Checks and warnings</strong><ul>{result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></div></div>}

          {result.scheme.strategy !== 'unavailable' && (
            <>
              <h4>Cash-flow audit trail</h4>
              <div className="audit-table" role="table">
                <div className="audit-row audit-head" role="row"><span>Line item</span><span>Base / rate</span><span>Amount</span></div>
                {result.auditTrail.filter((line) => !['revenue', 'disposable'].includes(line.id)).map((line) => (
                  <div className={`audit-row audit-${line.group}`} role="row" key={line.id}>
                    <span>{line.label}{line.note && <small>{line.note}</small>}</span>
                    <span>{line.baseLocal !== undefined ? localMoney(result, line.baseLocal) : '—'}{line.rate !== undefined ? ` × ${pct(line.rate * 100)}` : ''}</span>
                    <strong>{eur.format(line.amountEUR)}</strong>
                  </div>
                ))}
                <div className="audit-row audit-total" role="row"><span>Real disposable income</span><span>{localMoney(result, result.amountsLocal.disposableIncome)}</span><strong>{eur.format(result.amountsEUR.disposableIncome)}</strong></div>
              </div>
            </>
          )}

          <div className="detail-columns">
            <div>
              <h4>Assumptions</h4>
              <ul className="check-list">{result.assumptions.map((item) => <li key={item}><Check size={14} />{item}</li>)}</ul>
            </div>
            <div>
              <h4>Not modeled</h4>
              <ul className="plain-list">{result.scheme.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          </div>

          <div className="source-panel">
            <div className="source-heading"><div><BookOpen size={17} /><strong>Rules & sources</strong></div><span>Verified {result.scheme.verifiedAt} · {result.country.ruleVersion}</span></div>
            {sources.map((source) => (
              <a href={source.url} target="_blank" rel="noreferrer" key={source.id}>
                <div><strong>{source.title}</strong><span>{source.issuingBody} · Accessed {source.accessedDate}</span></div>
                <ExternalLink size={15} />
              </a>
            ))}
          </div>
          <button className="text-button" onClick={onReport}><Flag size={15} />Report incorrect data for this rule</button>
        </div>
      )}
    </div>
  )
}

function CountryCard({ item, rank, open, onToggle, onReport }: { item: CountryResult; rank: number; open: boolean; onToggle: () => void; onReport: (result: CalculationResult) => void }) {
  const best = item.best
  if (!best) return null
  const alternatives = [...item.schemes].sort((a, b) => b.amountsEUR.disposableIncome - a.amountsEUR.disposableIncome)
  return (
    <article className={`country-card ${rank === 1 ? 'country-winner' : ''}`} id={`country-${item.country.countryCode}`}>
      <div className="country-summary">
        <div className="country-heading">
          <span className="rank">{rank}</span>
          <span className="flag" aria-hidden="true">{item.country.flag}</span>
          <div><h3>{item.country.countryName}</h3><p>{best.scheme.displayName}</p></div>
          {rank === 1 && <span className="winner-badge"><Sparkles size={13} />Highest modeled income</span>}
        </div>
        <div className="primary-number">
          <span>Estimated annual disposable income</span>
          <strong>{eur.format(best.amountsEUR.disposableIncome)}</strong>
          <small>{localMoney(best, best.amountsLocal.disposableIncome)} · {pct(best.metrics.retentionPct)} retained</small>
        </div>
        <div className="metric-grid">
          <div><span>Mandatory-cost burden <Tooltip text="Taxes, social/payroll contributions, accountant and recurring compliance costs divided by annual revenue. User-entered work costs are excluded." /></span><strong>{pct(best.metrics.effectiveMandatoryCostPct)}</strong></div>
          <div><span>Taxes only <Tooltip text="All modeled business, corporate, salary and dividend taxes divided by annual revenue. Social contributions and user work costs are excluded." /></span><strong>{pct(best.metrics.effectiveTaxPct)}</strong></div>
          <div><span>Rule confidence</span><strong className={`confidence confidence-${best.scheme.confidence}`}>{best.scheme.confidence}</strong></div>
        </div>
        <BreakdownBar result={best} />
        {best.warnings.length > 0 && <div className="summary-warning"><CircleAlert size={15} />{best.warnings[0]}</div>}
        <button className="expand-country" onClick={onToggle} aria-expanded={open}>{open ? 'Hide full calculation' : 'View full calculation'}<ChevronDown className={open ? 'rotate' : ''} size={17} /></button>
      </div>
      {open && (
        <div className="country-details">
          <div className="why-wins"><Sparkles size={18} /><div><strong>Why this setup wins in {item.country.countryName}</strong><p>Among eligible, rankable schemes, it produces {eur.format(best.amountsEUR.disposableIncome)} after modeled costs—{eur.format(Math.max(0, best.amountsEUR.disposableIncome - (alternatives.find((x) => x.scheme.id !== best.scheme.id && x.scheme.rankable)?.amountsEUR.disposableIncome ?? best.amountsEUR.disposableIncome)))} more than the next modeled option.</p></div></div>
          <div className="section-heading"><div><span>Tax year {item.country.taxYear}</span><h3>Every setup considered</h3></div><p>Eligible alternatives and excluded regimes stay visible so the ranking is reproducible.</p></div>
          <div className="scheme-list">{alternatives.map((result) => <SchemeDetail key={result.scheme.id} result={result} best={result.scheme.id === best.scheme.id} onReport={() => onReport(result)} />)}</div>
          <div className="fx-note"><Scale size={17} /><div><strong>Currency basis</strong><p>{item.country.exchangeRate.note} Rate: €1 = {item.country.localPerEUR.toLocaleString()} {item.country.currency}, as of {item.country.exchangeRate.asOf}.</p></div></div>
        </div>
      )}
    </article>
  )
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button onClick={onClose} aria-label="Close"><X size={19} /></button></div>
        {children}
      </div>
    </div>
  )
}

function App() {
  const [revenue, setRevenue] = useState('80000')
  const [costs, setCosts] = useState('10000')
  const [sort, setSort] = useState<SortMode>('income')
  const [expanded, setExpanded] = useState<string | null>('BG')
  const [resultsVisible, setResultsVisible] = useState(true)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [methodOpen, setMethodOpen] = useState(false)
  const [reportTarget, setReportTarget] = useState<CalculationResult | null>(null)
  const revenueNumber = Number(revenue)
  const costsNumber = Number(costs)
  const valid = revenueNumber > 0 && costsNumber >= 0
  const rawResults = useMemo(() => calculateCountries(countries, valid ? revenueNumber : 0, valid ? costsNumber : 0), [revenueNumber, costsNumber, valid])
  const sortedResults = useMemo(() => [...rawResults].sort((a, b) => {
    if (sort === 'alpha') return a.country.countryName.localeCompare(b.country.countryName)
    if (sort === 'burden') return (a.best?.metrics.effectiveMandatoryCostPct ?? Infinity) - (b.best?.metrics.effectiveMandatoryCostPct ?? Infinity)
    return (b.best?.amountsEUR.disposableIncome ?? -Infinity) - (a.best?.amountsEUR.disposableIncome ?? -Infinity)
  }), [rawResults, sort])
  const globalWinner = [...rawResults].sort((a, b) => (b.best?.amountsEUR.disposableIncome ?? -Infinity) - (a.best?.amountsEUR.disposableIncome ?? -Infinity))[0]?.best

  const compare = () => {
    if (!valid) return
    setResultsVisible(true)
    window.setTimeout(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 20)
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top"><span><BarChart3 size={19} /></span>ClearKeep</a>
        <nav className={mobileMenu ? 'nav-open' : ''}>
          <a href="#calculator" onClick={() => setMobileMenu(false)}>Calculator</a>
          <a href="#results" onClick={() => setMobileMenu(false)}>Comparison</a>
          <button onClick={() => { setMethodOpen(true); setMobileMenu(false) }}>Methodology</button>
          <span className="data-status"><i />2026 rules</span>
        </nav>
        <button className="menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation"><Menu size={20} /></button>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow"><ShieldCheck size={15} />Source-backed · Browser-only calculations</span>
            <h1>What you keep matters more than the headline rate.</h1>
            <p>Compare the real annual disposable income of a B2B professional across Albania, Turkey, Romania and Bulgaria—including taxes, social contributions, payroll and recurring compliance.</p>
            <div className="hero-points"><span><Check size={15} />Every cost explained</span><span><Check size={15} />Ineligible regimes stay visible</span><span><Check size={15} />No financial data leaves your browser</span></div>
          </div>

          <div className="calculator-card" id="calculator">
            <div className="calculator-title"><div><Calculator size={21} /></div><div><span>2026 recurring-year estimate</span><h2>Compare your income</h2></div></div>
            <label>
              <span>Expected annual B2B revenue</span>
              <div className="money-input"><b>€</b><input inputMode="numeric" aria-label="Expected annual B2B revenue" value={revenue} onChange={(event) => setRevenue(event.target.value.replace(/[^0-9]/g, ''))} /><em>EUR / year</em></div>
              {revenue !== '' && revenueNumber <= 0 && <small className="error">Enter revenue greater than zero.</small>}
            </label>
            <label>
              <span>Expected annual work-related costs <Tooltip text="Deductible operating expenses excluding taxes, owner salary, social contributions, accountant fees and formation costs." /></span>
              <div className="money-input"><b>€</b><input inputMode="numeric" aria-label="Expected annual work-related costs" value={costs} onChange={(event) => setCosts(event.target.value.replace(/[^0-9]/g, ''))} /><em>EUR / year</em></div>
              {costs !== '' && costsNumber < 0 && <small className="error">Costs cannot be negative.</small>}
            </label>
            <div className="presets"><span>Try revenue:</span>{[50000, 80000, 120000].map((amount) => <button key={amount} onClick={() => setRevenue(String(amount))}>{eur.format(amount)}</button>)}</div>
            <button className="primary-action" disabled={!valid} onClick={compare}>Compare countries <ArrowRight size={18} /></button>
            <div className="form-disclaimer"><Info size={15} /><p>Educational estimates—not tax, legal, accounting, social-security or immigration advice. Consult a qualified local professional before acting.</p></div>
          </div>
        </section>

        {resultsVisible && valid && (
          <section className="results-section" id="results">
            <div className="results-heading">
              <div><span className="section-kicker">Your comparison</span><h2>Real disposable income, ranked</h2><p>Best eligible setup per country at {eur.format(revenueNumber)} revenue and {eur.format(costsNumber)} work costs.</p></div>
              <div className="sort-control" aria-label="Sort results"><span>Sort by</span>{(['income', 'burden', 'alpha'] as SortMode[]).map((mode) => <button className={sort === mode ? 'active' : ''} key={mode} onClick={() => setSort(mode)}>{mode === 'income' ? 'Net income' : mode === 'burden' ? 'Lowest burden' : 'A–Z'}</button>)}</div>
            </div>

            {globalWinner && (
              <div className="winner-strip">
                <div className="winner-icon"><Sparkles size={20} /></div>
                <div><span>Highest modeled result</span><strong>{globalWinner.country.flag} {globalWinner.country.countryName} · {globalWinner.scheme.displayName}</strong></div>
                <div><strong>{eur.format(globalWinner.amountsEUR.disposableIncome)}</strong><span>{pct(globalWinner.metrics.retentionPct)} of revenue retained</span></div>
                <a href={`#country-${globalWinner.country.countryCode}`}>View breakdown <ArrowDown size={15} /></a>
              </div>
            )}

            <div className="country-list">
              {sortedResults.map((item, index) => <CountryCard key={item.country.countryCode} item={item} rank={index + 1} open={expanded === item.country.countryCode} onToggle={() => setExpanded(expanded === item.country.countryCode ? null : item.country.countryCode)} onReport={setReportTarget} />)}
            </div>

            <section className="comparison-summary" aria-labelledby="summary-title">
              <div className="section-heading"><div><span>At a glance</span><h3 id="summary-title">Four-country comparison</h3></div><p>Each row uses that country’s highest-ranked eligible setup.</p></div>
              <div className="summary-table">
                <div className="summary-row summary-head"><span>Country</span><span>Best setup</span><span>Disposable</span><span>Retention</span><span>Taxes</span><span>Social / payroll</span><span>Accounting</span></div>
                {sortedResults.map((item) => item.best && <div className="summary-row" key={item.country.countryCode}><span><b>{item.country.flag}</b>{item.country.countryName}</span><span>{item.best.scheme.displayName}</span><strong>{eur.format(item.best.amountsEUR.disposableIncome)}</strong><span>{pct(item.best.metrics.retentionPct)}</span><span>{eur.format(item.best.amountsEUR.taxes)}</span><span>{eur.format(item.best.amountsEUR.socialPayroll)}</span><span>{eur.format(item.best.amountsEUR.accountingCompliance)}</span></div>)}
              </div>
            </section>

            <div className="closing-disclaimer"><Scale size={21} /><div><strong>Read this before relying on the comparison</strong><p>Actual obligations depend on residence, citizenship, activity, contracts, family situation, prior-year figures, deductible-cost documentation, local interpretation and legal changes. First-year registration costs are shown in scheme data but excluded from recurring-year ranking.</p></div><button onClick={() => setMethodOpen(true)}>Read methodology</button></div>
          </section>
        )}
      </main>

      <footer><a className="brand" href="#top"><span><BarChart3 size={17} /></span>ClearKeep</a><p>Educational comparison · Rule set verified 12 July 2026</p><button onClick={() => setMethodOpen(true)}>Methodology & limitations</button></footer>

      {methodOpen && <Modal title="How the comparison works" onClose={() => setMethodOpen(false)}><div className="methodology"><div><span>1</span><h3>Normalize</h3><p>EUR inputs are converted once to local currency using the disclosed reference rate.</p></div><div><span>2</span><h3>Test eligibility</h3><p>Thresholds and hard conditions are evaluated before any scheme can enter the ranking.</p></div><div><span>3</span><h3>Calculate</h3><p>Pure deterministic formulas apply tax, payroll, social, accounting and compliance rules.</p></div><div><span>4</span><h3>Rank</h3><p>The highest real disposable income wins—not the lowest advertised tax percentage.</p></div><h3>Definition used</h3><p><strong>Effective mandatory-cost burden</strong> equals modeled taxes, mandatory social/payroll contributions, accountant and recurring compliance costs divided by annual revenue. Work costs are real cash outflows and reduce disposable income, but they are excluded from this percentage so the public/mandatory burden remains comparable.</p><h3>Research boundary</h3><p>Rules with unresolved eligibility or low source confidence are visible but cannot win. Market accounting prices are planning estimates, not statutory rates. VAT is flagged but not treated as income or modeled as a full cash-flow system.</p></div></Modal>}

      {reportTarget && <Modal title="Report incorrect rule data" onClose={() => setReportTarget(null)}><form className="report-form" onSubmit={(event) => { event.preventDefault(); setReportTarget(null); window.alert('Thank you. This demo does not transmit data; connect this form to your review inbox before production.') }}><div className="prefill"><span>{reportTarget.country.flag} {reportTarget.country.countryName}</span><strong>{reportTarget.scheme.displayName}</strong><small>{reportTarget.country.ruleVersion}</small></div><label>What looks incorrect?<textarea required placeholder="Describe the rate, threshold, assumption or source that should be reviewed…" /></label><label>Your email (optional)<input type="email" placeholder="you@example.com" /></label><button className="primary-action" type="submit"><Mail size={17} />Prepare correction report</button><small>No financial inputs are included in this report.</small></form></Modal>}
    </div>
  )
}

export default App
