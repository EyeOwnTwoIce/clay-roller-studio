import type { Params, PatternType } from '../lib/types'
import { patternLabels } from '../lib/defaults'
import { FIXED, summary } from '../lib/geometry'
import NumberField from './NumberField'

type Props = {
  params: Params
  onChange: (next: Params) => void
}

function Section({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="section" open={open}>
      <summary>{title}</summary>
      <div className="section-body">{children}</div>
    </details>
  )
}

export default function Controls({ params, onChange }: Props) {
  const set = (mutate: (draft: Params) => void) => {
    const next: Params = JSON.parse(JSON.stringify(params))
    mutate(next)
    onChange(next)
  }

  const p = params
  const s = summary(p)
  const flangeGap = p.handle.flangeRadius - p.handle.radius

  return (
    <div className="controls">
      <div className="summary-grid">
        <div><span>Largo total</span><strong>{s.totalLength.toFixed(0)} mm</strong></div>
        <div><span>Pared funda</span><strong>{s.wall.toFixed(1)} mm</strong></div>
        <div><span>Rosca</span><strong>{s.threadLength.toFixed(1)} mm</strong></div>
        <div><span>Redondeo</span><strong>{p.finish.fillet > 0 ? p.finish.fillet.toFixed(1) : '—'} mm</strong></div>
      </div>

      {(p.sleeve.wall < FIXED.minWall || flangeGap < 2) && (
        <div className="notice">
          {p.sleeve.wall < FIXED.minWall && <p>La funda se fabrica con {FIXED.minWall} mm de pared como mínimo para que no se raje.</p>}
          {flangeGap < 2 && <p>La brida apenas sobresale del cuerpo: sube la brida o baja el radio del mango.</p>}
        </div>
      )}

      <Section title="Rodillo y mangos">
        <p className="section-note">Los dos mangos se generan con el mismo perfil; el izquierdo sale espejado y unido al tambor. Brida, cono y pomo se derivan automáticamente.</p>
        <div className="grid2">
          <NumberField label="Radio tambor" unit="mm" value={p.roller.radius} min={10} max={40} step={0.5}
            onChange={(v) => set((d) => { d.roller.radius = v })} />
          <NumberField label="Largo tambor" unit="mm" value={p.roller.length} min={30} max={180} step={0.2}
            onChange={(v) => set((d) => { d.roller.length = v })} />
          <NumberField label="Largo mango" unit="mm" value={p.handle.length} min={15} max={90} step={1}
            onChange={(v) => set((d) => { d.handle.length = v })} />
          <NumberField label="Radio mango" unit="mm" value={p.handle.radius} min={6} max={24} step={0.5}
            onChange={(v) => set((d) => { d.handle.radius = v })} />
          <NumberField label="Radio brida" unit="mm" value={p.handle.flangeRadius} min={10} max={42} step={0.5}
            onChange={(v) => set((d) => { d.handle.flangeRadius = v })} />
        </div>
      </Section>

      <Section title="Funda y textura">
        <div className="grid2">
          <NumberField label="Largo funda" unit="mm" value={p.sleeve.length} min={30} max={180} step={0.5}
            onChange={(v) => set((d) => { d.sleeve.length = v })} />
          <NumberField label="Pared" unit="mm" value={p.sleeve.wall} min={2.4} max={8} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.wall = v })} />
        </div>

        <label className="field">
          <span className="field-label">Textura</span>
          <select
            className="select"
            value={p.sleeve.pattern.type}
            onChange={(e) => set((d) => { d.sleeve.pattern.type = e.target.value as PatternType })}
          >
            {(Object.keys(patternLabels) as PatternType[]).map((key) => (
              <option key={key} value={key}>{patternLabels[key]}</option>
            ))}
          </select>
        </label>

        {p.sleeve.pattern.type !== 'rings' && (
          <div className="grid2">
            <NumberField label="Por vuelta" unit="×" value={p.sleeve.pattern.perRow} min={3} max={36} step={1}
              onChange={(v) => set((d) => { d.sleeve.pattern.perRow = Math.round(v) })} />
            <NumberField label="Filas" value={p.sleeve.pattern.rows} min={1} max={14} step={1}
              onChange={(v) => set((d) => { d.sleeve.pattern.rows = Math.round(v) })} />
            {p.sleeve.pattern.type !== 'dots' && (
              <NumberField label="Inclinación" unit="°" value={p.sleeve.pattern.angle} min={-80} max={80} step={1}
                onChange={(v) => set((d) => { d.sleeve.pattern.angle = v })} />
            )}
          </div>
        )}

        {p.sleeve.pattern.type === 'rings' ? (
          <div className="grid2">
            <NumberField label="Filas" value={p.sleeve.pattern.rows} min={1} max={14} step={1}
              onChange={(v) => set((d) => { d.sleeve.pattern.rows = Math.round(v) })} />
            <NumberField label="Altura" unit="mm" value={p.sleeve.pattern.height} min={0.4} max={4} step={0.1}
              onChange={(v) => set((d) => { d.sleeve.pattern.height = v })} />
          </div>
        ) : (
          <NumberField label="Altura relieve" unit="mm" value={p.sleeve.pattern.height} min={0.4} max={4} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.pattern.height = v })} />
        )}
      </Section>

      <Section title="Rosca y ajuste" open={false}>
        <p className="section-note">El mango rosca sobre el vástago con la misma holgura en macho y hembra. Súbela si cuesta enroscar.</p>
        <div className="grid2">
          <NumberField label="Radio rosca" unit="mm" value={p.thread.majorRadius} min={5} max={14} step={0.1}
            onChange={(v) => set((d) => { d.thread.majorRadius = v })} />
          <NumberField label="Paso" unit="mm" value={p.thread.pitch} min={1} max={5} step={0.1}
            onChange={(v) => set((d) => { d.thread.pitch = v })} />
          <NumberField label="Vueltas" value={p.thread.turns} min={2} max={12} step={1}
            onChange={(v) => set((d) => { d.thread.turns = Math.round(v) })} />
          <NumberField label="Holgura" unit="mm" value={p.thread.clearance} min={0} max={0.8} step={0.05}
            onChange={(v) => set((d) => { d.thread.clearance = v })} />
        </div>
      </Section>

      <Section title="Acabado y calidad" open={false}>
        <p className="section-note">El redondeo suaviza cantos de funda, brida, cono y pomo. A 0 todo queda con aristas vivas.</p>
        <NumberField label="Redondeo de bordes" unit="mm" value={p.finish.fillet} min={0} max={4} step={0.1}
          onChange={(v) => set((d) => { d.finish.fillet = v })} />
        <label className="field">
          <span className="field-label">Segmentos del cuerpo</span>
          <select className="select" value={p.quality.segments}
            onChange={(e) => set((d) => { d.quality.segments = Number(e.target.value) })}>
            {[64, 96, 128, 160, 256].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <p className="hint">Más segmentos = superficie más suave y archivos más grandes.</p>
      </Section>
    </div>
  )
}

