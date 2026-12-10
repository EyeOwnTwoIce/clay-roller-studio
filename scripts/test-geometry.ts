import Module from 'manifold-3d'
import { build } from '../src/lib/geometry.ts'
import { defaultParams } from '../src/lib/defaults.ts'

const w = await Module()
w.setup()
const r = build(w, defaultParams)
for (const [name, mesh] of Object.entries(r.parts)) {
  const b = r.bounds[name as keyof typeof r.bounds]
  console.log(name, {
    tris: mesh.triangles,
    volume: Math.round(mesh.volume / 1000) + ' cm3',
    openEdges: mesh.openEdges,
    bounds: b.min.map((n) => Math.round(n)) + ' .. ' + b.max.map((n) => Math.round(n)),
  })
}
console.log('total tris', Object.values(r.parts).reduce((n, p) => n + p.triangles, 0))
console.log('warnings', r.warnings)
console.log('ms', r.ms)
