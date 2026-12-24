// WebGL-disabled / accessibility fallback: the same model as an equally useful table view.
import { districtOfEvent, useWorld } from '../../state/derived'
import { useStore, type DistrictId } from '../../state/store'
import { DISTRICT_KEY } from '../../world/CityScene'
import { egp } from '../format'
import { CertChip, LevelChip, useT } from '../kit'

export function AccessibleWorld({ reason }: { reason?: string }) {
  const { t, lang } = useT()
  const { world, s } = useWorld()
  const select = useStore((st) => st.select)
  const ids: DistrictId[] = ['core', 'customers', 'suppliers', 'operations', 'payroll', 'funding', 'recovery', 'hq', 'lab']
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[radial-gradient(900px_500px_at_60%_0,#0a1b40,#040b18_70%)] px-3 pt-[150px] pb-56 md:px-6 md:pt-[120px]">
      {reason && <div className="mx-auto mb-3 max-w-4xl rounded-lg bg-watch/10 px-3 py-2 text-[12px] text-watch">{reason}</div>}
      <div className="mx-auto grid max-w-4xl gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ids.map((id) => {
          const d = world.districts[id]
          return (
            <button key={id} onClick={() => select({ kind: 'district', id })} className="glass rounded-xl p-3 text-start hover:brightness-110">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white">{t(DISTRICT_KEY[id])}</span>
                <LevelChip level={d.level} />
              </div>
              {id !== 'hq' && id !== 'lab' && <div className="num mt-1 text-lg font-bold text-white">{egp(d.amountMinor, lang)}</div>}
              <div className="text-[11px] text-muted">{d.count} items · 6 weeks</div>
            </button>
          )
        })}
      </div>
      <div className="mx-auto mt-4 max-w-4xl overflow-x-auto rounded-xl border border-line">
        <table className="tbl">
          <caption className="sr-only">Dated cash events in the 13-week horizon</caption>
          <thead>
            <tr>
              <th scope="col">{t('day')}</th>
              <th scope="col">Event</th>
              <th scope="col">District</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-end">
                Amount
              </th>
              <th scope="col" className="text-end">
                {t('closing')}
              </th>
            </tr>
          </thead>
          <tbody>
            {s.events.map((e) => (
              <tr key={e.id} onClick={() => select({ kind: 'event', id: e.id })} className="cursor-pointer">
                <td className="num">{e.day}</td>
                <td>{e.label}</td>
                <td className="text-muted">{t(DISTRICT_KEY[districtOfEvent(e)])}</td>
                <td>
                  <CertChip c={e.certainty} />
                </td>
                <td className="num text-end" style={{ color: e.amountMinor < 0 ? '#ff9c8a' : '#5ff0c0' }}>
                  {egp(e.amountMinor, lang)}
                </td>
                <td className="num text-end">{egp(world.ev.path[e.day - 1], lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
