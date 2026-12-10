import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'public/icons')
mkdirSync(outDir, { recursive: true })

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t

function render(size) {
  const ss = 3
  const N = size * ss
  const buf = Buffer.alloc(size * size * 4)
  const sdRoundRect = (x, y, cx, cy, hw, hh, r) => {
    const qx = Math.abs(x - cx) - (hw - r)
    const qy = Math.abs(y - cy) - (hh - r)
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  }
  const sdCapsule = (x, y, x1, x2, cy, r) => {
    const px = clamp(x, x1, x2)
    return Math.hypot(x - px, y - cy) - r
  }
  const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = ((px + (sx + 0.5) / ss) / size) * N
          const y = ((py + (sy + 0.5) / ss) / size) * N
          const u = x / N, v = y / N

          const bgD = sdRoundRect(x, y, N / 2, N / 2, N * 0.5, N * 0.5, N * 0.22)
          const bgA = 1 - smooth(-1 * ss, 1 * ss, bgD)
          const grad = clamp((u + v) / 2, 0, 1)
          let cr = mix(18, 7, grad), cg = mix(26, 10, grad), cb = mix(43, 17, grad)
          let ca = bgA

          const bodyD = Math.min(
            sdCapsule(x, y, N * 0.23, N * 0.77, N * 0.5, N * 0.074),
            sdCircle(x, y, N * 0.23, N * 0.5, N * 0.146),
            sdCircle(x, y, N * 0.77, N * 0.5, N * 0.146),
          )
          const bodyA = 1 - smooth(-1 * ss, 1 * ss, bodyD)
          if (bodyA > 0) {
            const t = clamp((u * 0.7 + v * 0.3), 0, 1)
            const rr = mix(249, 251, t), gg = mix(168, 113, t), bb = mix(212, 133, t)
            cr = mix(cr, rr, bodyA); cg = mix(cg, gg, bodyA); cb = mix(cb, bb, bodyA); ca = Math.max(ca, bodyA)
          }

          // ridges
          for (let i = 0; i < 4; i++) {
            const rx = N * (0.40 + i * 0.055)
            const rd = sdRoundRect(x, y, rx, N * 0.30, N * 0.012, N * 0.028, N * 0.012)
            const ra = (1 - smooth(-1 * ss, 1 * ss, rd)) * 0.55
            if (ra > 0) {
              cr = mix(cr, 249, ra); cg = mix(cg, 168, ra); cb = mix(cb, 212, ra)
            }
          }

          // end holes
          for (const hx of [0.23, 0.77]) {
            const hd = sdCircle(x, y, N * hx, N * 0.5, N * 0.048)
            const ha = 1 - smooth(-1 * ss, 1 * ss, hd)
            if (ha > 0) { cr = mix(cr, 9, ha); cg = mix(cg, 14, ha); cb = mix(cb, 22, ha) }
          }

          r += cr * ca; g += cg * ca; b += cb * ca; a += ca
        }
      }
      const n = ss * ss
      const alpha = a / n
      const o = (py * size + px) * 4
      buf[o] = alpha > 0 ? Math.round(r / a) : 0
      buf[o + 1] = alpha > 0 ? Math.round(g / a) : 0
      buf[o + 2] = alpha > 0 ? Math.round(b / a) : 0
      buf[o + 3] = Math.round(alpha * 255)
    }
  }
  return png(size, buf)
}

for (const size of [192, 512]) {
  writeFileSync(resolve(outDir, 'icon-' + size + '.png'), render(size))
  console.log('wrote icon-' + size + '.png')
}
