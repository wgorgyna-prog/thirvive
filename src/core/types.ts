// THIRVIVE CORE — canonical financial model types (Module 28).
// All money is integer minor units (piastres, 1 EGP = 100). Days are 1-indexed from business.startDate.

export type Certainty = 'actual' | 'confirmed' | 'expected' | 'conditional' | 'hypothetical'
export type EventKind =
  | 'receipt'
  | 'receivable'
  | 'payable'
  | 'payroll'
  | 'tax'
  | 'rent'
  | 'mandatory_operating'
  | 'operating'
  | 'discretionary'
  | 'revenue'
  | 'financing_draw'
  | 'financing_repayment'
  | 'fee'
  | 'capex'
  | 'hire'

export type EvidenceTier = 'verified' | 'confirmed' | 'documented' | 'estimated' | 'missing'
export type EvidenceSource = 'bank' | 'accounting' | 'contract' | 'email' | 'csv' | 'manual' | 'synthetic' | 'crm'

export interface Evidence {
  id: string
  label: string
  source: EvidenceSource
  tier: EvidenceTier
  receivedDay: number
  rawHash: string
  note?: string
  conflict?: string
}

export interface Policy {
  reserveMinor: number
  policyVersion: string
  allowDebt: boolean
  maxDebtMinor: number
  approvers: string[]
  /** Optional confirmed policy inputs used by specific missions. Absent = unknown, never zero. */
  savingsTargetMinor?: number
  effortCapacityHours?: number
  revenueShock?: { pct: number; fromDay: number }
  growthRatePct?: number
  costInflationPct?: number
  growthIntent?: 'hire' | 'expand'
}

export interface TimingOption {
  toDay: number
  costMinor: number
  costDay: number
  /** confirmed/valid → eligible; requested → conditional (needs evidence); none → unavailable */
  status: 'confirmed' | 'requested' | 'none'
  evidenceIds?: string[]
}

export interface Invoice {
  id: string
  alias?: string
  customer: string
  amountMinor: number
  issueDay: number
  dueDay: number
  certainty: 'confirmed' | 'expected'
  evidenceIds: string[]
  accel?: TimingOption
  disputed?: boolean
}

export interface Bill {
  id: string
  alias?: string
  supplier: string
  amountMinor: number
  dueDay: number
  mandatory?: boolean
  critical?: boolean
  evidenceIds: string[]
  deferral?: TimingOption
}

export interface OneOffEvent {
  id: string
  alias?: string
  label: string
  day: number
  amountMinor: number
  kind: EventKind
  certainty: Certainty
  mandatory: boolean
  counterparty?: string
  evidenceIds: string[]
  deferral?: TimingOption
  cancellable?: { disruption: number }
}

export interface RecurringRule {
  id: string
  label: string
  kind: EventKind
  /** signed amount per occurrence */
  amountMinor: number
  cadence: 'weekly' | 'monthly' | 'quarterly'
  /** first occurrence day */
  startDay: number
  endDay?: number
  certainty: Certainty
  mandatory: boolean
  /** 12 monthly multipliers (1 = no change) */
  seasonality?: number[]
  /** whether strategic growth/inflation assumptions apply beyond month 12 */
  growth?: 'revenue' | 'cost'
  reducible?: { pct: number; disruption: number; label: string; fromDay: number; status: 'confirmed' | 'requested' }
  evidenceIds: string[]
}

export interface Facility {
  id: string
  alias?: string
  lender: string
  drawMinor: number
  drawDay: number
  repayments: { day: number; amountMinor: number }[]
  /** economic cost (interest + fees) — included in repayments; reported for objective accounting */
  costMinor: number
  status: 'hypothetical' | 'discussion' | 'term_sheet' | 'committed' | 'received'
  enabled: boolean
  evidenceIds: string[]
}

export interface HirePlan {
  id: string
  role: string
  monthlySalaryMinor: number
  onboardingCostMinor: number
  startOptions: number[]
  monthlyRevenueUpliftMinor: number
  upliftLagDays: number
  upliftStatus: 'confirmed' | 'estimated'
}

export interface Investment {
  id: string
  label: string
  capexMinor: number
  startOptions: number[]
  monthlyRevenueMinor: number
  monthlyCostMinor: number
  rampDays: number
}

export interface WorkItem {
  id: string
  customer: string
  kind: 'unbilled' | 'deposit' | 'underbilled' | 'overdue_promise'
  amountMinor: number
  /** day the invoice can be issued / money requested */
  actionDay: number
  /** expected cash day once acted on */
  cashDay: number
  effortHours: number
  status: 'documented' | 'disputed' | 'missing_evidence'
  evidenceIds: string[]
  /** for overdue promises: the invoice this applies to */
  invoiceId?: string
}

export interface Settlement {
  id: string
  target: { type: 'invoice' | 'bill'; id: string }
  day: number
  amountMinor: number
  evidenceIds: string[]
  verified: boolean
  note?: string
}

export interface SourceRecord {
  id: string
  source: EvidenceSource
  ref?: string
  counterparty: string
  amountMinor: number
  day: number
  kind: 'invoice' | 'bill' | 'receipt'
  rawHash: string
}

export interface Business {
  id: string
  name: string
  nameAr: string
  industry: string
  industryAr: string
  currency: 'EGP'
  startDate: string
  openingCashMinor: number
  asOfDay: number
  /** last day with modeled data; beyond this values are UNKNOWN, not zero */
  coverageDays: number
  policy: Policy
  invoices: Invoice[]
  bills: Bill[]
  events: OneOffEvent[]
  recurring: RecurringRule[]
  facilities: Facility[]
  hires: HirePlan[]
  investments: Investment[]
  work: WorkItem[]
  settlements: Settlement[]
  evidence: Evidence[]
  sources: SourceRecord[]
  revision: number
  synthetic: boolean
  fixtureId?: string
  owner: string
}

export interface CashEvent {
  id: string
  economicId: string
  day: number
  amountMinor: number
  kind: EventKind
  certainty: Certainty
  mandatory: boolean
  label: string
  counterparty?: string
  source: { type: 'invoice' | 'bill' | 'event' | 'recurring' | 'facility' | 'settlement' | 'hire' | 'investment' | 'work'; id: string }
  evidenceIds: string[]
}

export type Lever =
  | 'accelerate'
  | 'defer_payable'
  | 'defer_spend'
  | 'cancel_spend'
  | 'reduce_recurring'
  | 'draw_facility'
  | 'bill_work'
  | 'hire_start'
  | 'expansion_start'

export type Eligibility = 'eligible' | 'conditional' | 'unavailable'

export interface Intervention {
  id: string
  code: string
  label: string
  lever: Lever
  sourceIds: string[]
  /** complete dated net cash effect: reversal + reinsertion + fees + repayments */
  effects: { day: number; amountMinor: number }[]
  costMinor: number
  disruption: number
  effortHours: number
  savingsMinor: number
  recoveredMinor: number
  debtMinor: number
  eligibility: Eligibility
  reason: string
  requires: string
  evidenceIds: string[]
  group?: string
  requiredGroup?: string
  dependsOn?: string[]
  /** for growth-variant ordering: lower = preferred (e.g. earlier start) */
  preference: number
}

export interface DataIssue {
  id: string
  severity: 'critical' | 'pressure' | 'watch'
  type: 'missing' | 'stale' | 'conflict' | 'estimated' | 'duplicate' | 'ambiguous'
  message: string
  refId: string
  impactMinor: number
}

export interface Snapshot {
  businessId: string
  revision: number
  hash: string
  opening: number
  asOfDay: number
  horizonDays: number
  coverageDays: number
  policy: Policy
  events: CashEvent[]
  interventions: Intervention[]
  outstanding: Record<string, number>
  issues: DataIssue[]
  startDate: string
}

