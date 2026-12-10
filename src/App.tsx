import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Controls from './components/Controls'
import Viewer from './components/Viewer'
import { defaultParams, presets } from './lib/defaults'
import type { BuildResult, Params, PartName } from './lib/types'
import { download3MF, downloadSTL } from './lib/exporters'

const STORAGE_KEY = 'clay-roller-studio.params.v1'

function deepMerge<T>(base: T, patch: unknown): T {
  if (typeof base !== 'object' || base === null) return (patch as T) ?? base
  if (typeof patch !== 'object' || patch === null) return base
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    const current = (base as Record<string, unknown>)[key]
    out[key] = typeof current === 'object' && current !== null ? deepMerge(current, value) : value
  }
  return out as T
}

function loadParams(): Params {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultParams
    return deepMerge(defaultParams, JSON.parse(raw))
  } catch {
    return defaultParams
  }
}

const partLabels: Record<PartName, string> = { base: 'Base', sleeve: 'Funda', handle: 'Mango' }
const partColors: Record<PartName, string> = { base: '#f472b6', sleeve: '#6ee7b7', handle: '#93c5fd' }

export default function App() {
  const [params, setParams] = useState<Params>(loadParams)
  const [result, setResult] = useState<BuildResult | null>(null)
  const [building, setBuilding] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState<Record<PartName, boolean>>({ base: true, sleeve: true, handle: true })
  const [wireframe, setWireframe] = useState(false)
  const [focusToken, setFocusToken] = useState(0)
  const [panelOpen, setPanelOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth > 900)
  const [presetId, setPresetId] = useState('a1-v12')
  const [installEvent, setInstallEvent] = useState<Event & { prompt?: () => Promise<void> } | null>(null)

  const workerRef = useRef<Worker | null>(null)
  const requestRef = useRef(0)
  const latestResultRef = useRef<BuildResult | null>(null)

  useEffect(() => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    workerRef.current = worker
    worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; result?: BuildResult; error?: string }>) => {
      if (event.data.id !== requestRef.current) return
      if (event.data.ok && event.data.result) {
        latestResultRef.current = event.data.result
        setResult(event.data.result)
        setError(null)
      } else {
        setError(event.data.error ?? 'No se pudo generar la geometría.')
      }
      setBuilding(false)
    }
    worker.onerror = () => {
      setBuilding(false)
      setError('El motor 3D no arrancó. Recarga la página.')
    }
    return () => worker.terminate()
  }, [])

  useEffect(() => {
    if (!workerRef.current) return
    setBuilding(true)
    const timer = setTimeout(() => {
      requestRef.current += 1
      workerRef.current?.postMessage({ id: requestRef.current, params })
    }, 180)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(params))
    } catch {
      /* storage may be full or blocked */
    }
    return () => clearTimeout(timer)
  }, [params])

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as Event & { prompt?: () => Promise<void> })
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const applyPreset = (id: string) => {
    setPresetId(id)
    const preset = presets.find((p) => p.id === id)
    if (preset) setParams(JSON.parse(JSON.stringify(preset.params)))
  }

  const totals = useMemo(() => {
    if (!result) return { tris: 0, volume: 0, open: 0 }
    let tris = 0, volume = 0, open = 0
    for (const part of Object.values(result.parts)) {
      tris += part.triangles
      volume += part.volume
      open += part.openEdges
    }
    return { tris, volume: volume / 1000, open }
  }, [result])

  const toggle = useCallback((part: PartName) => {
    setVisible((v) => ({ ...v, [part]: !v[part] }))
  }, [])

  const exportPlate = () => {
    const plate = latestResultRef.current?.plate ?? result?.plate
    if (plate) download3MF(plate, 'rodillo-placa-256')
  }

  const exportPart = (part: PartName) => {
    const mesh = (latestResultRef.current?.plate ?? result?.plate)?.[part]
    if (mesh) downloadSTL(mesh, 'rodillo-' + part)
  }

  const install = async () => {
    await installEvent?.prompt?.()
    setInstallEvent(null)
  }

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="26" height="26">
              <rect x="3" y="13" width="26" height="6" rx="3" fill="currentColor" />
              <circle cx="6.5" cy="16" r="4.6" fill="currentColor" opacity=".85" />
              <circle cx="25.5" cy="16" r="4.6" fill="currentColor" opacity=".85" />
              <path d="M10 6.5v3M13.5 6.5v3M17 6.5v3M20.5 6.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <div>
            <h1>Clay Roller Studio</h1>
            <p>Rodillos paramétricos listos para imprimir</p>
          </div>
        </div>

        <div className="header-actions">
          <select className="select preset" value={presetId} onChange={(e) => applyPreset(e.target.value)}>
            {presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {installEvent && <button className="btn ghost" onClick={install}>Instalar app</button>}
          <button className="btn ghost icon" title="Centrar vista" onClick={() => setFocusToken((n) => n + 1)}>⌖</button>
          <button className={`btn ghost icon ${wireframe ? 'active' : ''}`} title="Ver aristas" onClick={() => setWireframe((w) => !w)}>◫</button>
          <button className="btn primary" onClick={exportPlate} disabled={!result || building}>3MF placa</button>
          <button className="btn ghost panel-toggle" onClick={() => setPanelOpen((o) => !o)}>
            {panelOpen ? 'Cerrar' : 'Parámetros'}
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className={`panel ${panelOpen ? 'open' : ''}`} aria-label="Parámetros">
          <div className="panel-head">
            <div>
              <strong>Parámetros</strong>
              <span>{result ? result.ms + ' ms · ' + totals.tris.toLocaleString('es') + ' triángulos' : 'Generando…'}</span>
            </div>
            <button className="btn ghost icon panel-close" onClick={() => setPanelOpen(false)} aria-label="Cerrar">✕</button>
          </div>
          <Controls params={params} onChange={setParams} />
          <div className="panel-foot">
            <button className="btn" onClick={() => setParams(JSON.parse(JSON.stringify(defaultParams)))}>Restaurar v12</button>
            <button className="btn" onClick={() => setParams(JSON.parse(JSON.stringify(presets[1].params)))}>Mini</button>
          </div>
        </aside>

        <section className="stage">
          <Viewer result={result} visible={visible} focusToken={focusToken} wireframe={wireframe} />

          <div className="legend">
            {(['base', 'sleeve', 'handle'] as PartName[]).map((part) => (
              <button
                key={part}
                className={`chip ${visible[part] ? 'on' : ''}`}
                onClick={() => toggle(part)}
                title={'Mostrar u ocultar ' + partLabels[part].toLowerCase()}
              >
                <i style={{ background: partColors[part] }} />
                {partLabels[part]}
              </button>
            ))}
          </div>

          {building && <div className="building"><span className="spinner" /> Generando malla…</div>}
          {error && <div className="error-banner">{error}</div>}

          <div className="statusbar">
            <div className={`badge ${totals.open === 0 ? 'ok' : 'bad'}`}>
              {totals.open === 0 ? '✓ Watertight · manifold' : '⚠ ' + totals.open + ' aristas abiertas'}
            </div>
            <div className="stat">{totals.volume.toFixed(1)} cm³</div>
            <div className="stat">{totals.tris.toLocaleString('es')} tris</div>
            {result?.warnings.map((w) => <div key={w} className="warn">{w}</div>)}
          </div>

          <div className="exportbar">
            <button className="btn small" onClick={() => exportPart('base')} disabled={!result || building}>STL base</button>
            <button className="btn small" onClick={() => exportPart('sleeve')} disabled={!result || building}>STL funda</button>
            <button className="btn small" onClick={() => exportPart('handle')} disabled={!result || building}>STL mango</button>
            <button className="btn small primary" onClick={exportPlate} disabled={!result || building}>Placa 3MF</button>
          </div>
        </section>
      </div>
    </div>
  )
}
