import { writeFileSync } from 'node:fs'
import Module from 'manifold-3d'
import { unzipSync, strFromU8 } from 'fflate'
import { build } from '../src/lib/geometry.ts'
import { defaultParams } from '../src/lib/defaults.ts'
import { build3MF, toSTL } from '../src/lib/exporters.ts'

const w = await Module(); w.setup()
const r = build(w, defaultParams)
const blob = build3MF(r.plate)
const buf = new Uint8Array(await blob.arrayBuffer())
writeFileSync('/tmp/plate.3mf', buf)
const files = unzipSync(buf)
console.log('3mf bytes', buf.length, 'entries', Object.keys(files))
const model = strFromU8(files['3D/3dmodel.model'])
console.log('objects', (model.match(/<object /g) || []).length, 'vertices', (model.match(/<vertex /g) || []).length, 'triangles', (model.match(/<triangle /g) || []).length)
const stl = await toSTL(r.plate.base).arrayBuffer()
writeFileSync('/tmp/base.stl', new Uint8Array(stl))
console.log('stl bytes', stl.byteLength, 'tris header', new DataView(stl).getUint32(80, true))
