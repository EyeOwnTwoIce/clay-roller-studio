import Module from 'manifold-3d'
import { build } from '../src/lib/geometry.ts'
import { defaultParams, presets } from '../src/lib/defaults.ts'
const w = await Module(); w.setup()
const cases: Array<[string, any]> = []
for (const f of [0, 0.6, 1.5, 3, 4]) { const p = JSON.parse(JSON.stringify(defaultParams)); p.finish.fillet = f; cases.push(['fillet '+f, p]) }
for (const wall of [2.4, 3, 5]) { const p = JSON.parse(JSON.stringify(defaultParams)); p.sleeve.wall = wall; cases.push(['wall '+wall, p]) }
for (const pr of presets) cases.push(['preset '+pr.id, JSON.parse(JSON.stringify(pr.params))])
for (const [name,p] of cases) {
  const r = build(w, p)
  const open = Object.values(r.parts).reduce((n,m)=>n+m.openEdges,0)
  const warns = r.warnings.join('; ')
  console.log(name.padEnd(16), 'open', open, 'tris', Object.values(r.parts).reduce((n,m)=>n+m.triangles,0), warns ? '| '+warns : '')
}

