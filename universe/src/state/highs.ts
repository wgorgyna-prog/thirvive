// Lazy HiGHS WebAssembly loader (same solver package used by the Node regression tests).
import wasmUrl from 'highs/runtime?url'
import type { HighsLike } from '../core/solver/milp'

let promise: Promise<HighsLike> | null = null
export let highsInstance: HighsLike | null = null
export let highsLoadMs = 0

export function getHighs(): Promise<HighsLike> {
  if (!promise) {
    const t0 = performance.now()
    promise = import('highs').then(async (m) => {
      const h = (await (m.default as unknown as (o: object) => Promise<HighsLike>)({ locateFile: () => wasmUrl })) as HighsLike
      highsInstance = h
      highsLoadMs = performance.now() - t0
      return h
    })
  }
  return promise
}
