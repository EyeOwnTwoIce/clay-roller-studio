import { zipSync, strToU8 } from 'fflate'
import type { MeshData, PartName } from './types'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function toSTL(mesh: MeshData): Blob {
  const tris = mesh.indices.length / 3
  const buffer = new ArrayBuffer(84 + tris * 50)
  const view = new DataView(buffer)
  const header = 'Clay Roller Studio - watertight manifold'
  for (let i = 0; i < 80; i++) view.setUint8(i, i < header.length ? header.charCodeAt(i) : 32)
  view.setUint32(80, tris, true)

  let offset = 84
  const p = mesh.positions
  for (let t = 0; t < tris; t++) {
    const ia = mesh.indices[t * 3] * 3
    const ib = mesh.indices[t * 3 + 1] * 3
    const ic = mesh.indices[t * 3 + 2] * 3
    const ax = p[ia], ay = p[ia + 1], az = p[ia + 2]
    const bx = p[ib], by = p[ib + 1], bz = p[ib + 2]
    const cx = p[ic], cy = p[ic + 1], cz = p[ic + 2]
    const ux = bx - ax, uy = by - ay, uz = bz - az
    const vx = cx - ax, vy = cy - ay, vz = cz - az
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz) || 1
    nx /= len; ny /= len; nz /= len
    for (const v of [nx, ny, nz, ax, ay, az, bx, by, bz, cx, cy, cz]) {
      view.setFloat32(offset, v, true)
      offset += 4
    }
    view.setUint16(offset, 0, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'model/stl' })
}

export function downloadSTL(mesh: MeshData, name: string) {
  download(toSTL(mesh), name + '.stl')
}

const fmt = (n: number) => (Math.round(n * 1000) / 1000).toString()

export function build3MF(parts: Record<PartName, MeshData>, name = 'clay-roller-plate'): Blob {
  const names: PartName[] = ['base', 'sleeve', 'handle']
  const resources: string[] = []
  const build: string[] = []
  let id = 1

  for (const part of names) {
    const mesh = parts[part]
    const verts: string[] = []
    for (let i = 0; i < mesh.positions.length; i += 3) {
      verts.push('<vertex x="' + fmt(mesh.positions[i]) + '" y="' + fmt(mesh.positions[i + 1]) + '" z="' + fmt(mesh.positions[i + 2]) + '"/>')
    }
    const tris: string[] = []
    for (let i = 0; i < mesh.indices.length; i += 3) {
      tris.push('<triangle v1="' + mesh.indices[i] + '" v2="' + mesh.indices[i + 1] + '" v3="' + mesh.indices[i + 2] + '"/>')
    }
    resources.push(
      '<object id="' + id + '" type="model" name="' + part + '"><mesh><vertices>' + verts.join('') + '</vertices><triangles>' + tris.join('') + '</triangles></mesh></object>',
    )
    build.push('<item objectid="' + id + '"/>')
    id++
  }

  const model = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<model unit="millimeter" xml:lang="es" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
    '<metadata name="Title">' + name + '</metadata>' +
    '<metadata name="Application">Clay Roller Studio</metadata>' +
    '<resources>' + resources.join('') + '</resources>' +
    '<build>' + build.join('') + '</build>' +
    '</model>'

  const contentTypes = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>' +
    '</Types>'

  const rels = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>' +
    '</Relationships>'

  const zipped = zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rels),
    '3D/3dmodel.model': strToU8(model),
  }, { level: 6 })

  return new Blob([zipped as unknown as BlobPart], { type: 'model/3mf' })
}

export function download3MF(parts: Record<PartName, MeshData>, name: string) {
  download(build3MF(parts, name), name + '.3mf')
}
