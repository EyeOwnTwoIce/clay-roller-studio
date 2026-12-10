import Module from 'manifold-3d'
import { build } from '../src/lib/geometry.ts'
import { defaultParams } from '../src/lib/defaults.ts'
const w = await Module(); w.setup()
const types = ['diamond','flutes','chevron','dots','rings'] as const
for (const type of types) {
  for (const clearance of [0, 0.2, 0.5]) {
    const p = JSON.parse(JSON.stringify(defaultParams))
    p.sleeve.pattern.type = type
    p.thread.clearance = clearance
    const r = build(w, p)
    const open = Object.values(r.parts).reduce((n, m) => n + m.openEdges, 0)
    console.log(type, 'clr', clearance, 'open', open, 'tris', Object.values(r.parts).reduce((n,m)=>n+m.triangles,0), 'ms', r.ms)
  }
}
