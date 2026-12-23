import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { Panel } from '../../state/store'

const L = (f: () => Promise<{ default: ComponentType }>) => lazy(f)

export const PANELS: Record<Panel, LazyExoticComponent<ComponentType>> = {
  'cash-now': L(() => import('./CashNow')),
  'cash-ahead': L(() => import('./CashAhead')),
  outlook: L(() => import('./Outlook')),
  evidence: L(() => import('./Evidence')),
  'data-health': L(() => import('./DataHealth')),
  audit: L(() => import('./Audit')),
  missions: L(() => import('./Missions')),
  scenarios: L(() => import('./Scenarios')),
  recovery: L(() => import('./Recovery')),
  protection: L(() => import('./Protection')),
  optimize: L(() => import('./Optimize')),
  funding: L(() => import('./Funding')),
  decisions: L(() => import('./Decisions')),
  actions: L(() => import('./Actions')),
  outcomes: L(() => import('./Outcomes')),
  connections: L(() => import('./Connections')),
  privacy: L(() => import('./Privacy')),
  mcp: L(() => import('./Mcp')),
  workspace: L(() => import('./Workspace')),
  traceability: L(() => import('./Traceability')),
}
