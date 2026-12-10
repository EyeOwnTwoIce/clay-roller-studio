import Module from 'manifold-3d'
import { build } from '../src/lib/geometry.ts'
import { defaultParams } from '../src/lib/defaults.ts'
const w = await Module(); w.setup()
for (const c of [0, 0.2, 0.5]) {
  const p = JSON.parse(JSON.stringify(defaultParams)); p.thread.clearance = c
  const r = build(w, p)
  console.log('clearance', c, 'handle cm3', (r.parts.handle.volume/1000).toFixed(3), 'base cm3', (r.parts.base.volume/1000).toFixed(3))
}
