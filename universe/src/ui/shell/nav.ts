import { Bot, Briefcase, Building2, CalendarRange, ChartLine, CircleCheck, ClipboardList, FileCheck, FlaskConical, Gauge, GitBranch, Globe, HandCoins, HeartPulse, Landmark, ListTree, Lock, Plug, ScrollText, Send, Shield, Sigma, Target } from 'lucide-react'
import type { Panel, Scene } from '../../state/store'
import type { Key } from '../i18n'

export interface NavItem {
  key: Key
  icon: typeof Globe
  scene?: Scene
  panel?: Panel
  module: string
}

export const NAV: { group: Key; items: NavItem[] }[] = [
  {
    group: 'operate',
    items: [
      { key: 'cashWorld', icon: Globe, scene: 'city', module: '2' },
      { key: 'cashNow', icon: Gauge, panel: 'cash-now', module: '3' },
      { key: 'cashAhead', icon: CalendarRange, panel: 'cash-ahead', module: '4' },
      { key: 'outlook', icon: ChartLine, panel: 'outlook', module: '5' },
    ],
  },
  {
    group: 'prove',
    items: [
      { key: 'evidence', icon: FileCheck, panel: 'evidence', module: '6·7·27' },
      { key: 'dataHealth', icon: HeartPulse, panel: 'data-health', module: '8' },
      { key: 'audit', icon: ScrollText, panel: 'audit', module: '17' },
    ],
  },
  {
    group: 'grow',
    items: [
      { key: 'missions', icon: Target, panel: 'missions', module: 'N01·N02' },
      { key: 'optimize', icon: Sigma, panel: 'optimize', module: '15·N05' },
      { key: 'scenarios', icon: GitBranch, panel: 'scenarios', module: '13·14' },
      { key: 'recovery', icon: HandCoins, panel: 'recovery', module: '9·10' },
      { key: 'protection', icon: Shield, panel: 'protection', module: '11·12' },
      { key: 'funding', icon: Landmark, panel: 'funding', module: '16' },
      { key: 'lab', icon: FlaskConical, scene: 'lab', module: '14·N07' },
      { key: 'hq', icon: Building2, scene: 'hq', module: '23·24' },
    ],
  },
  {
    group: 'manage',
    items: [
      { key: 'decisions', icon: ClipboardList, panel: 'decisions', module: '17·22·30' },
      { key: 'actions', icon: Send, panel: 'actions', module: '18·19·20' },
      { key: 'outcomes', icon: CircleCheck, panel: 'outcomes', module: '21' },
      { key: 'connections', icon: Plug, panel: 'connections', module: '25' },
      { key: 'privacy', icon: Lock, panel: 'privacy', module: '26' },
      { key: 'mcp', icon: Bot, panel: 'mcp', module: '36' },
      { key: 'workspace', icon: Briefcase, panel: 'workspace', module: '1' },
      { key: 'traceability', icon: ListTree, panel: 'traceability', module: 'G10' },
    ],
  },
]
