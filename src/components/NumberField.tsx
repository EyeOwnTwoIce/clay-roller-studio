type Props = {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  unit?: string
  hint?: string
  onChange: (value: number) => void
}

export default function NumberField({ label, value, min, max, step = 1, unit, hint, onChange }: Props) {
  return (
    <label className="field">
      <span className="field-label">
        {label} {unit && <em>{unit}</em>}
      </span>
      <div className="field-row">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <input
          className="num"
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (Number.isFinite(n)) onChange(n)
          }}
        />
      </div>
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}
