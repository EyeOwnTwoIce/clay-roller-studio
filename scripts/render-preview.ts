/**
 * Offline software renderer for quick geometry checks (no WebGL needed).
 * Usage: node scripts/render-preview.ts [outPrefix]
 */
import Module from 'manifold-3d'
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { build } from '../src/lib/geometry.ts'
import { defaultParams } from '../src/lib/defaults.ts'
import type { MeshData, PartName } from '../src/lib/types.ts'

const W = 900
const H = 700
const out = process.argv[2] ?? '/tmp/clay-preview'

type V3 = [number, number, number]
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

function crc32(buf: Uint8Array): number {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function pngFromRGBA(rgba: Uint8Array, w: number, h: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const colors: Record<PartName, V3> = {
  base: [0.95, 0.45, 0.7],
  sleeve: [0.42, 0.9, 0.7],
  handle: [0.58, 0.76, 1.0],
}

function render(parts: Record<PartName, MeshData>, names: PartName[], dir: V3, label: string) {
  const rgba = new Uint8Array(W * H * 4)
  const depth = new Float32Array(W * H).fill(Infinity)
  for (let i = 0; i < W * H; i++) {
    rgba[i * 4] = 18; rgba[i * 4 + 1] = 22; rgba[i * 4 + 2] = 34; rgba[i * 4 + 3] = 255
  }
  const fwd = norm(dir)
  const upGuess: V3 = Math.abs(fwd[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]
  const right = norm(cross(upGuess, fwd))
  const up = cross(fwd, right)

  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  const coords: number[][] = []
  for (const name of names) {
    const m = parts[name]
    const p = m.positions
    const arr: number[] = []
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i] * right[0] + p[i + 1] * right[1] + p[i + 2] * right[2]
      const v = p[i] * up[0] + p[i + 1] * up[1] + p[i + 2] * up[2]
      const d = p[i] * fwd[0] + p[i + 1] * fwd[1] + p[i + 2] * fwd[2]
      arr.push(u, v, d)
      if (u < minU) minU = u; if (u > maxU) maxU = u
      if (v < minV) minV = v; if (v > maxV) maxV = v
    }
    coords.push(arr)
  }
  const span = Math.max(maxU - minU, maxV - minV) * 1.12
  const scale = Math.min(W, H) / span
  const cx = (minU + maxU) / 2
  const cy = (minV + maxV) / 2
  const light = norm([0.45, 0.8, 0.55])

  names.forEach((name, pi) => {
    const m = parts[name]
    const c = coords[pi]
    const col = colors[name]
    for (let t = 0; t < m.indices.length; t += 3) {
      const ia = m.indices[t], ib = m.indices[t + 1], ic = m.indices[t + 2]
      const ax = m.positions[ia * 3], ay = m.positions[ia * 3 + 1], az = m.positions[ia * 3 + 2]
      const bx = m.positions[ib * 3], by = m.positions[ib * 3 + 1], bz = m.positions[ib * 3 + 2]
      const qx = m.positions[ic * 3], qy = m.positions[ic * 3 + 1], qz = m.positions[ic * 3 + 2]
      const n = norm(cross([bx - ax, by - ay, bz - az], [qx - ax, qy - ay, qz - az]))
      const shade = 0.28 + 0.72 * Math.max(0, dot(n, light))
      const r = Math.min(255, col[0] * shade * 255)
      const g = Math.min(255, col[1] * shade * 255)
      const b = Math.min(255, col[2] * shade * 255)

      const ua = c[ia * 3], va = c[ia * 3 + 1], da = c[ia * 3 + 2]
      const ub = c[ib * 3], vb = c[ib * 3 + 1], db = c[ib * 3 + 2]
      const uc = c[ic * 3], vc = c[ic * 3 + 1], dc = c[ic * 3 + 2]
      const p0x = (ua - cx) * scale + W / 2, p0y = H / 2 - (va - cy) * scale
      const p1x = (ub - cx) * scale + W / 2, p1y = H / 2 - (vb - cy) * scale
      const p2x = (uc - cx) * scale + W / 2, p2y = H / 2 - (vc - cy) * scale

      const area = (p1x - p0x) * (p2y - p0y) - (p2x - p0x) * (p1y - p0y)
      if (Math.abs(area) < 1e-9) continue
      const minX = Math.max(0, Math.floor(Math.min(p0x, p1x, p2x)))
      const maxX = Math.min(W - 1, Math.ceil(Math.max(p0x, p1x, p2x)))
      const minY = Math.max(0, Math.floor(Math.min(p0y, p1y, p2y)))
      const maxY = Math.min(H - 1, Math.ceil(Math.max(p0y, p1y, p2y)))
      const inv = 1 / area
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5, py = y + 0.5
          const w0 = ((p1x - px) * (p2y - py) - (p2x - px) * (p1y - py)) * inv
          const w1 = ((p2x - px) * (p0y - py) - (p0x - px) * (p2y - py)) * inv
          const w2 = 1 - w0 - w1
          if (w0 < 0 || w1 < 0 || w2 < 0) continue
          const d = w0 * da + w1 * db + w2 * dc
          const idx = y * W + x
          if (d >= depth[idx]) continue
          depth[idx] = d
          rgba[idx * 4] = r
          rgba[idx * 4 + 1] = g
          rgba[idx * 4 + 2] = b
          rgba[idx * 4 + 3] = 255
        }
      }
    }
  })
  writeFileSync(out + '-' + label + '.png', pngFromRGBA(rgba, W, H))
}

const w = await Module()
w.setup()
const r = build(w, defaultParams)
for (const [name, mesh] of Object.entries(r.parts)) {
  console.log(name, mesh.triangles, 'tris, open', mesh.openEdges, 'volume', Math.round(mesh.volume / 1000))
}
console.log('warnings', r.warnings)

const all: PartName[] = ['base', 'sleeve', 'handle']
render(r.parts, all, [0, 1, 0], 'front')
render(r.parts, all, [0.7, 0.35, 0.62], 'three-quarter')
render(r.parts, all, [1, 0.05, 0.02], 'side')
render(r.parts, all, [-0.2, 0.95, 0.1], 'top')

