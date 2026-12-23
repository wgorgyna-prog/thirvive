import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// Runtime performance probe (read via window.__thirvivePerf): frames per second over the last second.
const perf = { fps: 0, frames: 0, loadMs: Math.round(performance.now()), since: performance.now() }
;(window as unknown as { __thirvivePerf: typeof perf }).__thirvivePerf = perf
const tick = (t: number) => {
  perf.frames++
  if (t - perf.since >= 1000) {
    perf.fps = Math.round((perf.frames * 1000) / (t - perf.since))
    perf.frames = 0
    perf.since = t
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
