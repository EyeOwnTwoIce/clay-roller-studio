import type { Params, PatternType } from '../lib/types'
import { patternLabels } from '../lib/defaults'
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
  const wall = p.sleeve.outerRadius - p.sleeve.innerRadius
  const ribTip = p.drum.radius + p.drum.ribDepth / 2
  const slotReach = p.sleeve.innerRadius + p.sleeve.slotDepth
  const threadLen = p.thread.pitch * p.thread.turns
  const totalLen = p.sleeve.length + 2 * (
    p.handle.flangeThickness +
    (p.handle.flangeRadius - p.handle.bodyRadius) / Math.tan((p.handle.coneAngle * Math.PI) / 180) +
    p.handle.bodyLength + p.handle.neckLength + p.handle.pommelLength
  )

  return (
    <div className="controls">
      <div className="summary-grid">
        <div><span>Largo total</span><strong>{totalLen.toFixed(0)} mm</strong></div>
        <div><span>Pared funda</span><strong>{wall.toFixed(1)} mm</strong></div>
        <div><span>Rosca</span><strong>{threadLen.toFixed(1)} mm</strong></div>
        <div><span>Nervio</span><strong>+{(p.drum.ribDepth / 2).toFixed(1)} mm</strong></div>
      </div>

      {(wall < 1.5 || slotReach < ribTip + 0.2) && (
        <div className="notice">
          {wall < 1.5 && <p>Pared de funda fina: {wall.toFixed(1)} mm. Sube el radio exterior o baja el interior.</p>}
          {slotReach < ribTip + 0.2 && <p>La ranura no cubre el nervio: profundidad {slotReach.toFixed(1)} mm &lt; {ribTip.toFixed(1)} mm.</p>}
        </div>
      )}

      <Section title="Tambor y mangos">
        <p className="section-note">Los dos mangos comparten el mismo perfil exterior; el izquierdo va espejado y unido al tambor. La simetría se aplica siempre.</p>
        <div className="grid2">
          <NumberField label="Radio tambor" unit="mm" value={p.drum.radius} min={10} max={40} step={0.5}
            onChange={(v) => set((d) => { d.drum.radius = v })} />
          <NumberField label="Largo tambor" unit="mm" value={p.drum.length} min={30} max={160} step={0.2}
            onChange={(v) => set((d) => { d.drum.length = v })} />
          <NumberField label="Ancho nervio" unit="mm" value={p.drum.ribWidth} min={1} max={8} step={0.1}
            onChange={(v) => set((d) => { d.drum.ribWidth = v })} />
          <NumberField label="Alto nervio" unit="mm" value={p.drum.ribDepth} min={1} max={6} step={0.1}
            onChange={(v) => set((d) => { d.drum.ribDepth = v })} />
          <NumberField label="Radio pomo" unit="mm" value={p.handle.pommelRadius} min={8} max={30} step={0.5}
            onChange={(v) => set((d) => { d.handle.pommelRadius = v })} />
          <NumberField label="Largo pomo" unit="mm" value={p.handle.pommelLength} min={3} max={20} step={0.5}
            onChange={(v) => set((d) => { d.handle.pommelLength = v })} />
          <NumberField label="Radio cuerpo" unit="mm" value={p.handle.bodyRadius} min={6} max={24} step={0.5}
            onChange={(v) => set((d) => { d.handle.bodyRadius = v })} />
          <NumberField label="Largo cuerpo" unit="mm" value={p.handle.bodyLength} min={15} max={90} step={1}
            onChange={(v) => set((d) => { d.handle.bodyLength = v })} />
          <NumberField label="Cuello" unit="mm" value={p.handle.neckLength} min={0} max={10} step={0.5}
            onChange={(v) => set((d) => { d.handle.neckLength = v })} />
          <NumberField label="Radio brida" unit="mm" value={p.handle.flangeRadius} min={10} max={40} step={0.5}
            onChange={(v) => set((d) => { d.handle.flangeRadius = v })} />
          <NumberField label="Grosor brida" unit="mm" value={p.handle.flangeThickness} min={2} max={10} step={0.2}
            onChange={(v) => set((d) => { d.handle.flangeThickness = v })} />
          <NumberField label="Cono" unit="°" value={p.handle.coneAngle} min={20} max={80} step={1}
            onChange={(v) => set((d) => { d.handle.coneAngle = v })} />
        </div>
      </Section>

      <Section title="Funda exterior">
        <div className="grid2">
          <NumberField label="Radio exterior" unit="mm" value={p.sleeve.outerRadius} min={12} max={45} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.outerRadius = v })} />
          <NumberField label="Radio interior" unit="mm" value={p.sleeve.innerRadius} min={8} max={42} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.innerRadius = v })} />
          <NumberField label="Longitud" unit="mm" value={p.sleeve.length} min={30} max={160} step={0.5}
            onChange={(v) => set((d) => { d.sleeve.length = v })} />
          <NumberField label="Ranura ancho" unit="mm" value={p.sleeve.slotWidth} min={2} max={10} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.slotWidth = v })} />
          <NumberField label="Ranura prof." unit="mm" value={p.sleeve.slotDepth} min={2} max={10} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.slotDepth = v })} />
        </div>
      </Section>

      <Section title="Patrón de textura">
        <label className="field">
          <span className="field-label">Tipo</span>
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
            <NumberField label="Repeticiones" unit="× vuelta" value={p.sleeve.pattern.perRow} min={3} max={36} step={1}
              onChange={(v) => set((d) => { d.sleeve.pattern.perRow = Math.round(v) })} />
            <NumberField label="Filas" value={p.sleeve.pattern.rows} min={1} max={14} step={1}
              onChange={(v) => set((d) => { d.sleeve.pattern.rows = Math.round(v) })} />
            <NumberField label="Inclinación" unit="°" value={p.sleeve.pattern.angle} min={-80} max={80} step={1}
              onChange={(v) => set((d) => { d.sleeve.pattern.angle = v })} />
            <NumberField label="Separación filas" unit="mm" value={p.sleeve.pattern.rowGap} min={3} max={24} step={0.5}
              onChange={(v) => set((d) => { d.sleeve.pattern.rowGap = v })} />
            <NumberField label="Inicio Z" unit="mm" value={p.sleeve.pattern.startZ} min={-80} max={80} step={0.5}
              onChange={(v) => set((d) => { d.sleeve.pattern.startZ = v })} />
            <NumberField label="Giro" unit="°" value={p.sleeve.pattern.offset} min={0} max={30} step={0.5}
              onChange={(v) => set((d) => { d.sleeve.pattern.offset = v })} />
          </div>
        )}

        {p.sleeve.pattern.type === 'dots' ? (
          <NumberField label="Radio punto" unit="mm" value={p.sleeve.pattern.dotRadius} min={0.5} max={4} step={0.1}
            onChange={(v) => set((d) => { d.sleeve.pattern.dotRadius = v })} />
        ) : p.sleeve.pattern.type === 'rings' ? (
          <>
            <div className="grid2">
              <NumberField label="Filas" value={p.sleeve.pattern.rows} min={1} max={14} step={1}
                onChange={(v) => set((d) => { d.sleeve.pattern.rows = Math.round(v) })} />
              <NumberField label="Separación" unit="mm" value={p.sleeve.pattern.rowGap} min={3} max={24} step={0.5}
                onChange={(v) => set((d) => { d.sleeve.pattern.rowGap = v })} />
              <NumberField label="Inicio Z" unit="mm" value={p.sleeve.pattern.startZ} min={-80} max={80} step={0.5}
                onChange={(v) => set((d) => { d.sleeve.pattern.startZ = v })} />
              <NumberField label="Ancho anillo" unit="mm" value={p.sleeve.pattern.ringWidth} min={0.5} max={5} step={0.1}
                onChange={(v) => set((d) => { d.sleeve.pattern.ringWidth = v })} />
            </div>
            <NumberField label="Altura relieve" unit="mm" value={p.sleeve.pattern.height} min={0.4} max={4} step={0.1}
              onChange={(v) => set((d) => { d.sleeve.pattern.height = v })} />
          </>
        ) : (
          <>
            <div className="grid2">
              <NumberField label="Ancho pastilla" unit="mm" value={p.sleeve.pattern.padWidth} min={1} max={10} step={0.1}
                onChange={(v) => set((d) => { d.sleeve.pattern.padWidth = v })} />
              <NumberField label="Largo pastilla" unit="mm" value={p.sleeve.pattern.padLength} min={3} max={40} step={0.5}
                onChange={(v) => set((d) => { d.sleeve.pattern.padLength = v })} />
              <NumberField label="Altura relieve" unit="mm" value={p.sleeve.pattern.height} min={0.4} max={4} step={0.1}
                onChange={(v) => set((d) => { d.sleeve.pattern.height = v })} />
            </div>
          </>
        )}
      </Section>

      <Section title="Rosca y tolerancia" open={false}>
        <p className="section-note">La misma holgura se aplica al macho (base) y a la hembra (mango). Subirla facilita el montaje; bajarla aprieta más.</p>
        <div className="grid2">
          <NumberField label="Radio núcleo" unit="mm" value={p.thread.minorRadius} min={4} max={12} step={0.1}
            onChange={(v) => set((d) => { d.thread.minorRadius = v })} />
          <NumberField label="Radio cresta" unit="mm" value={p.thread.majorRadius} min={5} max={14} step={0.1}
            onChange={(v) => set((d) => { d.thread.majorRadius = v })} />
          <NumberField label="Paso" unit="mm" value={p.thread.pitch} min={1} max={5} step={0.1}
            onChange={(v) => set((d) => { d.thread.pitch = v })} />
          <NumberField label="Vueltas" value={p.thread.turns} min={2} max={12} step={1}
            onChange={(v) => set((d) => { d.thread.turns = Math.round(v) })} />
          <NumberField label="Holgura" unit="mm" value={p.thread.clearance} min={0} max={1} step={0.05}
            onChange={(v) => set((d) => { d.thread.clearance = v })} />
          <NumberField label="Ángulo diente" unit="°" value={p.thread.toothAngle} min={8} max={60} step={1}
            onChange={(v) => set((d) => { d.thread.toothAngle = v })} />
        </div>
      </Section>

      <Section title="Taladros" open={false}>
        <div className="grid2">
          <NumberField label="Pasante radio" unit="mm" value={p.bore.throughRadius} min={1.5} max={8} step={0.1}
            onChange={(v) => set((d) => { d.bore.throughRadius = v })} />
          <NumberField label="Avellanado radio" unit="mm" value={p.bore.counterRadius} min={4} max={14} step={0.1}
            onChange={(v) => set((d) => { d.bore.counterRadius = v })} />
          <NumberField label="Avellanado prof." unit="mm" value={p.bore.counterDepth} min={5} max={40} step={1}
            onChange={(v) => set((d) => { d.bore.counterDepth = v })} />
        </div>
      </Section>

      <Section title="Calidad de malla" open={false}>
        <label className="field">
          <span className="field-label">Segmentos del cuerpo</span>
          <select className="select" value={p.quality.segments}
            onChange={(e) => set((d) => { d.quality.segments = Number(e.target.value) })}>
            {[64, 96, 128, 160, 256].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Segmentos de rosca</span>
          <select className="select" value={p.quality.threadSegments}
            onChange={(e) => set((d) => { d.quality.threadSegments = Number(e.target.value) })}>
            {[48, 72, 96, 144].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <p className="hint">Más segmentos = superficie más suave y archivos más grandes.</p>
      </Section>
    </div>
  )
}
