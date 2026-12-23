// Reproducible SYNTHETIC business datasets. Not real company data.
// Nile Ink Studio encodes TV-PYC-91-v1 exactly (dates, amounts, costs unchanged).
import { M } from './money.ts'
import type { Business, Evidence, OneOffEvent, RecurringRule } from './types.ts'

const ev = (id: string, label: string, tier: Evidence['tier'] = 'confirmed', source: Evidence['source'] = 'synthetic', receivedDay = 0, extra: Partial<Evidence> = {}): Evidence => ({ id, label, source, tier, receivedDay, rawHash: `syn-${id}`, ...extra })

const emptyPolicy = { approvers: ['owner'], policyVersion: 'P-1', allowDebt: false, maxDebtMinor: 0 }

function base(id: string, name: string, nameAr: string, industry: string, industryAr: string, opening: number, reserve: number, coverageDays: number): Business {
  return { id, name, nameAr, industry, industryAr, currency: 'EGP', startDate: '2027-01-04', openingCashMinor: M(opening), asOfDay: 0, coverageDays, policy: { ...emptyPolicy, reserveMinor: M(reserve) }, invoices: [], bills: [], events: [], recurring: [], facilities: [], hires: [], investments: [], work: [], settlements: [], evidence: [], sources: [], revision: 1, synthetic: true, owner: 'Owner (synthetic)' }
}

export function nileInk(): Business {
  const b = base('nile-ink', 'Nile Ink Studio', 'استوديو نايل إنك', 'Creative agency · 18 staff', 'وكالة إبداعية · ١٨ موظفاً', 240000, 30000, 91)
  b.fixtureId = 'TV-PYC-91-v1'
  b.policy = { ...b.policy, allowDebt: true, maxDebtMinor: M(15000), policyVersion: 'PYC-1' }
  b.evidence = [ev('EV-SYN', 'Synthetic fixture TV-PYC-91-v1 (confirmed)'), ev('EV-A', 'Customer A timing confirmation (synthetic)'), ev('EV-B', 'Supplier deferral agreement (synthetic)'), ev('EV-C', 'Discretionary spend approval (synthetic)'), ev('EV-F', 'Facility term sheet (synthetic, optional)')]
  const op = (id: string, day: number, amt: number): OneOffEvent => ({ id, label: 'Operating outflow', day, amountMinor: M(amt), kind: 'mandatory_operating', certainty: 'confirmed', mandatory: true, evidenceIds: ['EV-SYN'] })
  b.events = [
    op('BASE-07', 7, -30000),
    op('BASE-14', 14, -40000),
    op('BASE-21', 21, -40000),
    op('BASE-28', 28, -40000),
    op('BASE-35', 35, -40000),
    { id: 'PAYROLL-40', label: 'Payroll', day: 40, amountMinor: M(-35000), kind: 'payroll', certainty: 'confirmed', mandatory: true, evidenceIds: ['EV-SYN'] },
    { id: 'TAX-40', label: 'Tax payment', day: 40, amountMinor: M(-20000), kind: 'tax', certainty: 'confirmed', mandatory: true, evidenceIds: ['EV-SYN'] },
    { id: 'SPEND-40', alias: 'C', label: 'Discretionary spend', day: 40, amountMinor: M(-12000), kind: 'discretionary', certainty: 'confirmed', mandatory: false, evidenceIds: ['EV-SYN'], deferral: { toDay: 60, costMinor: 0, costDay: 65, status: 'confirmed', evidenceIds: ['EV-C'] } },
    { id: 'OTHER-IN-47', label: 'Other receipt', day: 47, amountMinor: M(80000), kind: 'receipt', certainty: 'confirmed', mandatory: false, evidenceIds: ['EV-SYN'] },
  ]
  b.bills = [{ id: 'SUP-40', alias: 'B', supplier: 'Supplier B', amountMinor: M(18000), dueDay: 40, evidenceIds: ['EV-SYN'], deferral: { toDay: 55, costMinor: M(600), costDay: 65, status: 'confirmed', evidenceIds: ['EV-B'] } }]
  b.invoices = [{ id: 'AR-A-49', alias: 'A', customer: 'Customer A', amountMinor: M(25000), issueDay: 1, dueDay: 49, certainty: 'confirmed', evidenceIds: ['EV-SYN'], accel: { toDay: 40, costMinor: M(500), costDay: 65, status: 'confirmed', evidenceIds: ['EV-A'] } }]
  b.facilities = [{ id: 'F', alias: 'F', lender: 'Optional confirmed', drawMinor: M(15000), drawDay: 40, repayments: [{ day: 75, amountMinor: M(16000) }], costMinor: M(1000), status: 'committed', enabled: false, evidenceIds: ['EV-F'] }]
  // Duplicate and ambiguous source representations of AR-A-49 (T07): counted once.
  b.sources = [
    { id: 'SRC-ACC-1', source: 'accounting', ref: 'AR-A-49', counterparty: 'Customer A', amountMinor: M(25000), day: 49, kind: 'invoice', rawHash: 'acc-ar-a-49' },
    { id: 'SRC-CRM-7', source: 'crm', ref: 'AR-A-49', counterparty: 'Customer A', amountMinor: M(25000), day: 49, kind: 'invoice', rawHash: 'crm-ar-a-49' },
    { id: 'SRC-CSV-3', source: 'csv', counterparty: 'Customer A', amountMinor: M(25000), day: 47, kind: 'invoice', rawHash: 'csv-row-3' },
  ]
  return b
}

const monthly = (id: string, label: string, amt: number, day: number, kind: RecurringRule['kind'], mandatory: boolean, extra: Partial<RecurringRule> = {}): RecurringRule => ({ id, label, amountMinor: M(amt), cadence: 'monthly', startDay: day, certainty: 'confirmed', mandatory, kind, evidenceIds: ['EV-BOOKS'], ...extra })
const weekly = (id: string, label: string, amt: number, day: number, kind: RecurringRule['kind'], mandatory: boolean, extra: Partial<RecurringRule> = {}): RecurringRule => ({ ...monthly(id, label, amt, day, kind, mandatory, extra), cadence: 'weekly' })

export function deltaBuild(): Business {
  const b = base('delta-build', 'Delta Build Contractors', 'دلتا للمقاولات', 'Construction projects · 42 staff', 'مشروعات إنشائية · ٤٢ موظفاً', 420000, 100000, 365)
  b.policy = { ...b.policy, effortCapacityHours: 20, policyVersion: 'DB-3' }
  b.evidence = [ev('EV-BOOKS', 'Accounting ledger export', 'verified', 'accounting'), ev('EV-SAHEL-EMAIL', 'Sahel Towers payment promise email', 'documented', 'email', -3), ev('EV-MILESTONE', 'Phase-3 completion certificate', 'documented', 'contract', -6), ev('EV-VILLA-CTR', 'New Cairo Villas contract — 25% deposit clause', 'documented', 'contract', -40), ev('EV-VO', 'Variation order (unsigned)', 'estimated', 'manual', -50), ev('EV-CO', 'Signed change order #12', 'documented', 'contract', -9), ev('EV-LATEFEE', 'Late-payment clause', 'documented', 'contract', -60)]
  b.recurring = [monthly('DB-PAY', 'Payroll', -160000, 25, 'payroll', true), monthly('DB-RENT', 'Yard & office rent', -35000, 1, 'rent', true), monthly('DB-SUP', 'Materials suppliers', -90000, 15, 'operating', false), { ...monthly('DB-VAT', 'VAT', -40000, 30, 'tax', true), cadence: 'quarterly' }, monthly('DB-REV', 'Progress billing (expected)', 230000, 20, 'revenue', false, { certainty: 'expected', evidenceIds: ['EV-BOOKS'] })]
  b.invoices = [
    { id: 'INV-D-201', customer: 'Sahel Towers', amountMinor: M(180000), issueDay: -55, dueDay: -25, certainty: 'confirmed', evidenceIds: ['EV-BOOKS'] },
    { id: 'INV-D-207', customer: 'Marina Mall', amountMinor: M(95000), issueDay: -40, dueDay: -10, certainty: 'confirmed', evidenceIds: ['EV-BOOKS'], disputed: true },
    { id: 'INV-D-215', customer: 'Giza Clinic', amountMinor: M(70000), issueDay: -5, dueDay: 25, certainty: 'confirmed', evidenceIds: ['EV-BOOKS'] },
  ]
  b.work = [
    { id: 'W1', customer: 'Sahel Towers', kind: 'unbilled', amountMinor: M(140000), actionDay: 3, cashDay: 33, effortHours: 6, status: 'documented', evidenceIds: ['EV-MILESTONE'] },
    { id: 'W2', customer: 'New Cairo Villas', kind: 'deposit', amountMinor: M(120000), actionDay: 2, cashDay: 14, effortHours: 3, status: 'documented', evidenceIds: ['EV-VILLA-CTR'] },
    { id: 'W3', customer: 'Marina Mall', kind: 'underbilled', amountMinor: M(60000), actionDay: 5, cashDay: 40, effortHours: 4, status: 'missing_evidence', evidenceIds: ['EV-VO'] },
    { id: 'W4', customer: 'Sahel Towers', kind: 'overdue_promise', amountMinor: M(180000), actionDay: 1, cashDay: 21, effortHours: 4, status: 'documented', evidenceIds: ['EV-SAHEL-EMAIL'], invoiceId: 'INV-D-201' },
    { id: 'W5', customer: 'Giza Clinic', kind: 'unbilled', amountMinor: M(45000), actionDay: 4, cashDay: 35, effortHours: 8, status: 'documented', evidenceIds: ['EV-CO'] },
    { id: 'W6', customer: 'Marina Mall', kind: 'underbilled', amountMinor: M(12000), actionDay: 6, cashDay: 40, effortHours: 5, status: 'documented', evidenceIds: ['EV-LATEFEE'] },
  ]
  b.sources = [{ id: 'SRC-BANK-12', source: 'bank', counterparty: 'Giza Clinic', amountMinor: M(70000), day: 22, kind: 'receipt', rawHash: 'bank-12' }]
  return b
}

export function cairoBites(): Business {
  const b = base('cairo-bites', 'Cairo Bites Group', 'مجموعة كايرو بايتس', 'Restaurants · 6 branches', 'مطاعم · ٦ فروع', 600000, 200000, 365)
  b.policy = { ...b.policy, savingsTargetMinor: M(300000), policyVersion: 'CB-2' }
  b.evidence = [ev('EV-BOOKS', 'POS & ledger export', 'verified', 'accounting'), ev('EV-AGG', 'Delivery platform contract (renewal pending)', 'documented', 'contract', -20)]
  const season = [1, 1, 1.25, 1, 0.95, 0.9, 1.05, 1.1, 1, 1, 0.95, 1.1]
  b.recurring = [
    weekly('CB-REV', 'Branch sales', 255000, 3, 'revenue', false, { seasonality: season }),
    weekly('CB-FOOD', 'Food & beverage suppliers', -120000, 5, 'operating', true),
    monthly('CB-PAY', 'Payroll', -260000, 28, 'payroll', true),
    monthly('CB-RENT', 'Branch rents', -90000, 1, 'rent', true),
    monthly('CB-MKT', 'Marketing campaigns', -60000, 10, 'discretionary', false, { reducible: { pct: 40, disruption: 2, label: 'Cut marketing 40%', fromDay: 10, status: 'confirmed' } }),
    monthly('CB-AGG', 'Delivery platform fees', -45000, 12, 'operating', false, { reducible: { pct: 30, disruption: 1, label: 'Renegotiate delivery fees 30%', fromDay: 40, status: 'requested' }, evidenceIds: ['EV-AGG'] }),
    monthly('CB-SAAS', 'Software subscriptions', -18000, 6, 'discretionary', false, { reducible: { pct: 50, disruption: 1, label: 'Consolidate software 50%', fromDay: 6, status: 'confirmed' } }),
    monthly('CB-ENERGY', 'Energy', -40000, 20, 'operating', false, { reducible: { pct: 15, disruption: 2, label: 'Energy efficiency program 15%', fromDay: 20, status: 'confirmed' } }),
    monthly('CB-CONS', 'External consultants', -35000, 15, 'discretionary', false, { reducible: { pct: 100, disruption: 4, label: 'End consultant retainers', fromDay: 15, status: 'confirmed' } }),
    { ...monthly('CB-VAT', 'VAT', -95000, 30, 'tax', true), cadence: 'quarterly' },
  ]
  b.events = [{ id: 'CB-REFIT', label: 'Zamalek branch refit', day: 120, amountMinor: M(-250000), kind: 'capex', certainty: 'confirmed', mandatory: false, evidenceIds: ['EV-BOOKS'], cancellable: { disruption: 3 } }]
  return b
}

export function pyramidPixel(): Business {
  const b = base('pyramid-pixel', 'Pyramid Pixel Agency', 'وكالة بيراميد بيكسل', 'Digital agency · 14 staff', 'وكالة رقمية · ١٤ موظفاً', 350000, 120000, 365)
  b.policy = { ...b.policy, growthIntent: 'hire', policyVersion: 'PP-1' }
  b.evidence = [ev('EV-BOOKS', 'Ledger & retainer contracts', 'verified', 'accounting'), ev('EV-NOUR', 'Nour Foods early-payment confirmation', 'documented', 'email', -2), ev('EV-PRINT', 'Print vendor 30-day extension', 'documented', 'email', -4), ev('EV-ZAHRA', 'Zahra Pharma signed retainer', 'documented', 'contract', -1)]
  b.recurring = [
    monthly('PP-RET', 'Retainer clients', 265000, 10, 'revenue', false),
    monthly('PP-PAY', 'Payroll', -175000, 27, 'payroll', true),
    monthly('PP-RENT', 'Studio rent', -30000, 1, 'rent', true),
    monthly('PP-SW', 'Software & cloud', -15000, 5, 'operating', false),
    monthly('PP-NEWRET', 'Zahra Pharma retainer (signed)', 38000, 70, 'revenue', false, { evidenceIds: ['EV-ZAHRA'] }),
    monthly('PP-ADS', 'Own marketing', -20000, 8, 'discretionary', false, { reducible: { pct: 50, disruption: 1, label: 'Pause own marketing 50%', fromDay: 8, status: 'confirmed' } }),
    { ...monthly('PP-TAX', 'Tax installments', -40000, 45, 'tax', true), cadence: 'quarterly' },
  ]
  b.invoices = [{ id: 'PP-INV-88', customer: 'Nour Foods', amountMinor: M(60000), issueDay: 20, dueDay: 80, certainty: 'confirmed', evidenceIds: ['EV-BOOKS'], accel: { toDay: 50, costMinor: M(1200), costDay: 50, status: 'confirmed', evidenceIds: ['EV-NOUR'] } }]
  b.bills = [{ id: 'PP-BILL-12', supplier: 'Print House', amountMinor: M(55000), dueDay: 58, evidenceIds: ['EV-BOOKS'], deferral: { toDay: 88, costMinor: M(800), costDay: 88, status: 'confirmed', evidenceIds: ['EV-PRINT'] } }]
  b.events = [{ id: 'PP-EQUIP', label: 'Workstation upgrade', day: 55, amountMinor: M(-70000), kind: 'capex', certainty: 'confirmed', mandatory: false, evidenceIds: ['EV-BOOKS'], deferral: { toDay: 150, costMinor: 0, costDay: 150, status: 'confirmed' } }]
  b.hires = [{ id: 'H1', role: 'Senior Motion Designer', monthlySalaryMinor: M(42000), onboardingCostMinor: M(18000), startOptions: [32, 60, 91, 121, 152], monthlyRevenueUpliftMinor: M(55000), upliftLagDays: 60, upliftStatus: 'estimated' }]
  return b
}

export function alexFreight(): Business {
  const b = base('alex-freight', 'Alexandria Freight Hub', 'مركز الإسكندرية للشحن', 'Logistics · 70 staff', 'خدمات لوجستية · ٧٠ موظفاً', 1200000, 400000, 1095)
  b.policy = { ...b.policy, growthIntent: 'expand', allowDebt: true, maxDebtMinor: M(1200000), growthRatePct: 8, costInflationPct: 6, policyVersion: 'AF-4' }
  b.evidence = [ev('EV-BOOKS', 'Ledger & customer contracts', 'verified', 'accounting'), ev('EV-LOAN', 'Bank term-loan commitment letter', 'documented', 'contract', -10), ev('EV-LEASE', 'Equipment lease proposal (indicative)', 'estimated', 'email', -15)]
  b.recurring = [
    monthly('AF-REV', 'Freight contracts', 950000, 12, 'revenue', false, { growth: 'revenue' }),
    monthly('AF-PAY', 'Payroll', -420000, 26, 'payroll', true, { growth: 'cost' }),
    monthly('AF-FUEL', 'Fuel & maintenance', -260000, 18, 'operating', false, { growth: 'cost' }),
    monthly('AF-RENT', 'Depot leases', -90000, 1, 'rent', true),
    { ...monthly('AF-TAX', 'Taxes', -120000, 40, 'tax', true), cadence: 'quarterly' },
  ]
  b.investments = [{ id: 'BORG', label: 'Borg El Arab cross-dock', capexMinor: M(1500000), startOptions: [91, 182, 274, 365, 456], monthlyRevenueMinor: M(260000), monthlyCostMinor: M(120000), rampDays: 180 }]
  const loanRepay = Array.from({ length: 24 }, (_x, k) => ({ day: 120 + k * 30, amountMinor: M(46000) }))
  b.facilities = [
    { id: 'LOAN', lender: 'Bank term loan', drawMinor: M(1000000), drawDay: 90, repayments: loanRepay, costMinor: M(46000 * 24 - 1000000), status: 'committed', enabled: true, evidenceIds: ['EV-LOAN'] },
    { id: 'LEASE', lender: 'Equipment lease', drawMinor: M(600000), drawDay: 180, repayments: Array.from({ length: 18 }, (_x, k) => ({ day: 210 + k * 30, amountMinor: M(38000) })), costMinor: M(38000 * 18 - 600000), status: 'discussion', enabled: true, evidenceIds: ['EV-LEASE'] },
  ]
  return b
}

export function redSeaTours(): Business {
  const b = base('red-sea', 'Red Sea Tours', 'رحلات البحر الأحمر', 'Tourism operator · 30 staff', 'تشغيل سياحي · ٣٠ موظفاً', 520000, 150000, 365)
  b.policy = { ...b.policy, revenueShock: { pct: 30, fromDay: 30 }, allowDebt: true, maxDebtMinor: M(250000), policyVersion: 'RS-2' }
  b.evidence = [ev('EV-BOOKS', 'Booking system & ledger', 'verified', 'accounting'), ev('EV-BOAT', 'Boatyard reschedule confirmation', 'documented', 'email', -5), ev('EV-HOTEL', 'Hotel partner 30-day terms', 'documented', 'contract', -12), ev('EV-OD', 'Overdraft facility letter', 'documented', 'contract', -30)]
  const season = [0.9, 1.0, 1.15, 1.2, 1.0, 0.8, 0.85, 0.9, 1.0, 1.15, 1.2, 1.1]
  b.recurring = [
    weekly('RS-REV', 'Tour bookings', 168000, 4, 'revenue', false, { seasonality: season }),
    monthly('RS-PAY', 'Payroll', -210000, 27, 'payroll', true),
    weekly('RS-OPS', 'Boats, fuel & guides', -45000, 6, 'operating', false),
    monthly('RS-RENT', 'Marina berths & office', -40000, 1, 'rent', true),
    monthly('RS-MKT', 'Marketing', -50000, 9, 'discretionary', false, { reducible: { pct: 60, disruption: 2, label: 'Cut marketing 60%', fromDay: 30, status: 'confirmed' } }),
    monthly('RS-HOTEL', 'Hotel partner payments', -65000, 15, 'operating', false, { reducible: { pct: 20, disruption: 2, label: 'Renegotiate hotel allotments 20%', fromDay: 45, status: 'confirmed' }, evidenceIds: ['EV-HOTEL'] }),
    { ...monthly('RS-TAX', 'Taxes', -60000, 35, 'tax', true), cadence: 'quarterly' },
  ]
  b.events = [{ id: 'RS-REFIT', label: 'Boat refit', day: 50, amountMinor: M(-180000), kind: 'capex', certainty: 'confirmed', mandatory: false, evidenceIds: ['EV-BOOKS'], deferral: { toDay: 170, costMinor: M(5000), costDay: 50, status: 'confirmed', evidenceIds: ['EV-BOAT'] } }]
  b.bills = [{ id: 'RS-BILL-7', supplier: 'Fuel Co.', amountMinor: M(90000), dueDay: 62, evidenceIds: ['EV-BOOKS'], deferral: { toDay: 92, costMinor: M(1500), costDay: 92, status: 'confirmed', evidenceIds: ['EV-HOTEL'] } }]
  b.facilities = [{ id: 'OD', lender: 'Overdraft (Banque Misr, synthetic)', drawMinor: M(200000), drawDay: 60, repayments: [{ day: 150, amountMinor: M(212000) }], costMinor: M(12000), status: 'committed', enabled: true, evidenceIds: ['EV-OD'] }]
  return b
}

export const DATASETS: (() => Business)[] = [nileInk, deltaBuild, cairoBites, pyramidPixel, alexFreight, redSeaTours]

export function blankBusiness(id: string, name: string): Business {
  const b = base(id, name, name, 'New business', 'نشاط جديد', 0, 0, 365)
  b.evidence = [ev('EV-MANUAL', 'Manually entered data', 'estimated', 'manual')]
  return b
}
