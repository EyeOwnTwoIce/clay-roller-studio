import type { Manifold as M3, ManifoldToplevel } from 'manifold-3d'
import type { BuildResult, MeshData, Params, PartName } from './types'

const DEG = Math.PI / 180
type Vec2 = [number, number]

/**
 * Constantes de diseño. Antes eran parámetros sueltos; ahora se derivan para
 * que no puedan producir geometrías inválidas (ranuras que rajan la pared,
 * agujeros más pequeños que la rosca, etc.).
 */
export const FIXED = {
  flangeThickness: 4,
  coneAngle: 45,
  neckLength: 4,
  pommelGrow: 3,
  pommelLength: 5,
  toothAngle: 32,
  /** Profundidad de la ranura interior: nunca atraviesa la pared. */
  slotDepth: 1.5,
  slotWidth: 4.2,
  ribWidth: 3.2,
  ribProtrusion: 1.1,
  /** Holgura radial entre tambor y funda. */
  drumClearance: 0.5,
  minWall: 2.4,
}

export type Derived = ReturnType<typeof derived>

export function summary(p: Params) {
  const d = derived(p)
  return {
    totalLength: d.totalLength,
    wall: d.wall,
    threadLength: d.threadLen,
    fillet: p.finish.fillet,
    outerRadius: d.outer,
  }
}

export function derived(p: Params) {
  const inner = p.roller.radius + FIXED.drumClearance
  const wall = Math.max(FIXED.minWall, p.sleeve.wall)
  const outer = inner + wall
  const minor = Math.max(2, p.thread.majorRadius - 1.2)
  const coneLen = Math.max(2, (p.handle.flangeRadius - p.handle.radius) / Math.tan(FIXED.coneAngle * DEG))
  const pommelRadius = p.handle.radius + FIXED.pommelGrow
  const threadLen = p.thread.pitch * p.thread.turns
  const totalLength =
    p.sleeve.length +
    2 * (FIXED.flangeThickness + coneLen + p.handle.length + FIXED.neckLength + FIXED.pommelLength)
  return { inner, wall, outer, minor, coneLen, pommelRadius, threadLen, totalLength }
}

/* ------------------------------------------------------------------ */
/* Perfiles 2D: redondeo de esquinas y generación de sólidos           */
/* ------------------------------------------------------------------ */

const dist = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1])

function unit(v: Vec2): Vec2 {
  const l = Math.hypot(v[0], v[1]) || 1
  return [v[0] / l, v[1] / l]
}

function dedupe(pts: Vec2[]): Vec2[] {
  const out: Vec2[] = []
  for (const p of pts) {
    const last = out[out.length - 1]
    if (!last || dist(last, p) > 1e-4) out.push(p)
  }
  return out
}

/**
 * Sustituye la esquina b por un arco tangente de radio \`radius\`.
 * Devuelve null si el tramo es recto o el arco no cabe.
 */
function filletCorner(a: Vec2, b: Vec2, c: Vec2, radius: number, segs = 6): Vec2[] | null {
  const d1 = unit([b[0] - a[0], b[1] - a[1]])
  const d2 = unit([c[0] - b[0], c[1] - b[1]])
  const crossTurn = d1[0] * d2[1] - d1[1] * d2[0]
  const dotTurn = d1[0] * d2[0] + d1[1] * d2[1]
  if (Math.abs(crossTurn) < 1e-6 && dotTurn > 0) return null
  if (Math.abs(crossTurn) < 1e-6 && dotTurn < 0) return null

  // Ángulo interior del perfil (CCW): material a la izquierda del recorrido.
  const turn = Math.atan2(crossTurn, dotTurn)
  const interior = Math.PI - turn
  const half = interior / 2
  if (half < 1e-3 || half > Math.PI - 1e-3) return null

  const len1 = dist(a, b)
  const len2 = dist(b, c)
  if (len1 < 1e-4 || len2 < 1e-4) return null

  const smallBis = unit([d2[0] - d1[0], d2[1] - d1[1]])
  // En esquinas reflex el centro cae al otro lado del vértice.
  const bis: Vec2 = interior < Math.PI ? smallBis : [-smallBis[0], -smallBis[1]]

  let rEff = radius
  let cx = b[0] + (bis[0] * rEff) / Math.sin(half)
  let cy = b[1] + (bis[1] * rEff) / Math.sin(half)
  let t1 = (cx - b[0]) * d1[0] + (cy - b[1]) * d1[1]
  let t2 = (cx - b[0]) * d2[0] + (cy - b[1]) * d2[1]
  const scale = Math.min(1, (0.499 * len1) / Math.max(1e-6, Math.abs(t1)), (0.499 * len2) / Math.max(1e-6, Math.abs(t2)))
  if (scale < 1) {
    rEff *= scale
    cx = b[0] + (bis[0] * rEff) / Math.sin(half)
    cy = b[1] + (bis[1] * rEff) / Math.sin(half)
    t1 = (cx - b[0]) * d1[0] + (cy - b[1]) * d1[1]
    t2 = (cx - b[0]) * d2[0] + (cy - b[1]) * d2[1]
  }

  const p1: Vec2 = [b[0] + d1[0] * t1, b[1] + d1[1] * t1]
  const p2: Vec2 = [b[0] + d2[0] * t2, b[1] + d2[1] * t2]
  const rr = Math.hypot(p1[0] - cx, p1[1] - cy)

  const a1 = Math.atan2(p1[1] - cy, p1[0] - cx)
  const a2 = Math.atan2(p2[1] - cy, p2[0] - cx)
  let sweep = a2 - a1
  while (sweep > Math.PI) sweep -= Math.PI * 2
  while (sweep < -Math.PI) sweep += Math.PI * 2

  // Elegir el arco que pasa más cerca del vértice (el que redondea de verdad).
  const midFor = (s: number) => [cx + Math.cos(a1 + s / 2) * rr, cy + Math.sin(a1 + s / 2) * rr]
  const dA = Math.hypot(midFor(sweep)[0] - b[0], midFor(sweep)[1] - b[1])
  const alt = sweep - Math.sign(sweep) * Math.PI * 2
  const dB = Math.hypot(midFor(alt)[0] - b[0], midFor(alt)[1] - b[1])
  if (dB < dA) sweep = alt

  const pts: Vec2[] = [p1]
  for (let i = 1; i < segs; i++) {
    const ang = a1 + (sweep * i) / segs
    pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr])
  }
  pts.push(p2)
  return pts
}

function roundedProfile(pts: Vec2[], radius: number, closed: boolean, segs = 6): Vec2[] {
  const clean = dedupe(pts)
  if (radius <= 0.01 || clean.length < 3) return clean
  const out: Vec2[] = []
  if (!closed) {
    out.push(clean[0])
    for (let i = 1; i < clean.length - 1; i++) {
      const arc = filletCorner(clean[i - 1], clean[i], clean[i + 1], radius, segs)
      if (arc) out.push(...arc)
      else out.push(clean[i])
    }
    out.push(clean[clean.length - 1])
    return out
  }
  const n = clean.length
  for (let i = 0; i < n; i++) {
    const arc = filletCorner(clean[(i - 1 + n) % n], clean[i], clean[(i + 1) % n], radius, segs)
    if (arc) out.push(...arc)
    else out.push(clean[i])
  }
  return out
}

/** Punto de perfil con radio y altura, para construir cortes redondeados. */
function roundedBoreProfile(radius: number, lip: number, zLow: number, zHigh: number): Vec2[] {
  const r = radius
  const f = lip
  // Labio: de (r+f, zLow) a (r, zLow+f) con centro en (r+f, zLow+f).
  const pts: Vec2[] = [[0, zLow], [r + f, zLow]]
  const cx = r + f
  const cy = zLow + f
  for (let i = 1; i <= 6; i++) {
    const ang = (Math.PI / 2) * (i / 6)
    pts.push([cx - f * Math.sin(ang), cy - f * Math.cos(ang)])
  }
  pts.push([r, zHigh], [0, zHigh])
  return pts
}

/**
 * Rosca exterior: disco con diente trapezoidal extruido con giro de 360° por
 * paso. Una sola extrusión por vuelta => hélice continua y estanca.
 */
function screw(
  w: ManifoldToplevel,
  opts: { minor: number; major: number; pitch: number; turns: number; toothAngle: number; segs: number },
): M3 {
  const { Manifold } = w
  const { minor, major, pitch, turns, segs } = opts
  const bump = Math.max(2, opts.toothAngle) * DEG
  const ramp = bump * 0.28

  const angles: number[] = []
  for (let i = 0; i < segs; i++) angles.push((i / segs) * Math.PI * 2)
  for (let i = 0; i <= 14; i++) {
    const a = -bump / 2 + (bump * i) / 14
    angles.push(a < 0 ? a + Math.PI * 2 : a)
  }
  angles.sort((a, b) => a - b)
  const unique: number[] = []
  for (const a of angles) {
    if (unique.length === 0 || Math.abs(a - unique[unique.length - 1]) > 1e-6) unique.push(a)
  }

  const radiusAt = (a: number): number => {
    let d = a
    if (d > Math.PI) d -= Math.PI * 2
    const ad = Math.abs(d)
    if (ad >= bump / 2) return minor
    if (ad <= bump / 2 - ramp) return major
    return minor + (major - minor) * ((bump / 2 - ad) / ramp)
  }

  const profile: Vec2[] = unique.map((a) => {
    const r = radiusAt(a)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })

  return Manifold.extrude([profile], pitch * turns, 16 * turns, 360 * turns, 1, false)
}

/* ------------------------------------------------------------------ */
/* Piezas                                                             */
/* ------------------------------------------------------------------ */

function makeBase(w: ManifoldToplevel, p: Params, d: Derived, warnings: string[]): M3 {
  const { Manifold } = w
  const h = p.handle
  const half = p.sleeve.length / 2
  const flangeFace = -half
  const flangeBack = flangeFace - FIXED.flangeThickness
  const bodyBack = flangeBack - d.coneLen
  const bodyOuter = bodyBack - h.length
  const neckOuter = bodyOuter - FIXED.neckLength
  const pommelOuter = neckOuter - FIXED.pommelLength

  const drumStart = flangeFace
  const drumEnd = drumStart + p.roller.length
  const threadStart = drumEnd + 1
  const stemEnd = threadStart + d.threadLen + 2

  if (p.roller.length <= 1) warnings.push('El tambor necesita una longitud positiva.')
  if (h.flangeRadius <= h.radius + 1) warnings.push('La brida del mango debe ser mayor que el cuerpo.')

  const profile: Vec2[] = [
    [0, pommelOuter],
    [d.pommelRadius, pommelOuter],
    [d.pommelRadius, neckOuter],
    [h.radius, bodyOuter],
    [h.radius, bodyBack],
    [h.flangeRadius, flangeBack],
    [h.flangeRadius, flangeFace],
    [p.roller.radius, drumStart],
    [p.roller.radius, drumEnd],
    [d.minor, drumEnd],
    [d.minor, stemEnd],
    [0, stemEnd],
  ]

  const fillet = Math.min(p.finish.fillet, p.roller.length / 6, h.length / 6, d.coneLen / 2)
  let base = Manifold.revolve([roundedProfile(profile, Math.max(0, fillet), false)], p.quality.segments, 360)

  // Rosca exterior del extremo derecho.
  const ext = screw(w, {
    minor: d.minor,
    major: p.thread.majorRadius,
    pitch: p.thread.pitch,
    turns: p.thread.turns,
    toothAngle: FIXED.toothAngle,
    segs: Math.max(32, Math.round(p.quality.segments / 2)),
  }).translate([0, 0, threadStart])
  base = base.add(ext)

  // Nervios de arrastre: sobresalen lo justo para entrar en la ranura interior.
  const ribLen = Math.max(4, p.roller.length - 4)
  for (const sx of [-1, 1]) {
    const rib = Manifold.cube([FIXED.ribProtrusion + 1, FIXED.ribWidth, ribLen], true).translate([
      sx * (p.roller.radius + FIXED.ribProtrusion / 2 - 0.5),
      0,
      drumStart + p.roller.length / 2,
    ])
    base = base.add(rib)
  }

  // Taladro pasante con labio redondeado en el pomo.
  const boreR = Math.min(4.2, d.minor * 0.6)
  const lip = Math.max(0.4, Math.min(1.2, p.finish.fillet))
  const bore = Manifold.revolve(
    [roundedBoreProfile(boreR, lip, pommelOuter - 1, stemEnd + 1)],
    p.quality.segments,
    360,
  )
  base = base.subtract(bore)

  return base
}

function padsForPattern(w: ManifoldToplevel, p: Params, d: Derived): M3 | null {
  const { Manifold } = w
  const s = p.sleeve
  const pat = s.pattern
  const border = Math.max(4, p.finish.fillet + 2.5)
  const band = Math.max(4, s.length - border * 2)
  const rows = Math.max(1, Math.round(pat.rows))
  const step = (Math.PI * 2) / Math.max(3, pat.perRow)
  const height = Math.max(0.3, pat.height)
  const padWidth = Math.min(8, Math.max(1.2, (step * d.outer) * 0.34))
  // Las pastillas deben caber enteras dentro de la banda: si una fila toca el
  // borde del recorte, el canto de la funda queda en zigzag.
  const nominalGap = band / rows
  const padLength = Math.max(3, Math.min(nominalGap * 0.95, band * 0.9))
  const tilt = Math.abs(pat.angle) * DEG
  const padZ = (padLength * Math.cos(tilt) + padWidth * Math.sin(tilt)) / 2
  const usable = Math.max(nominalGap * 0.6, band - 2 * padZ)
  const rowGap = usable / rows
  const startZ = -usable / 2 + rowGap / 2

  let pads: M3 | null = null

  if (pat.type === 'rings') {
    for (let r = 0; r < rows; r++) {
      const z = startZ + r * rowGap
      const ring = Manifold.cylinder(
        Math.max(0.8, rowGap * 0.35),
        d.outer + height,
        d.outer - 0.4,
        p.quality.segments,
        true,
      ).translate([0, 0, z])
      pads = pads ? pads.add(ring) : ring
    }
    return pads
  }

  for (let r = 0; r < rows; r++) {
    const z = startZ + r * rowGap
    for (let i = 0; i < pat.perRow; i++) {
      let angle = i * step
      if (pat.type === 'dots' && r % 2 === 1) angle += step / 2

      let item: M3
      if (pat.type === 'dots') {
        item = Manifold.sphere(
          Math.max(0.6, padWidth / 2.6),
          Math.max(12, Math.round(p.quality.segments / 4)),
        ).translate([d.outer, 0, z])
      } else {
        let tilt = pat.angle
        if (pat.type === 'diamond') tilt = (r % 2 === 0 ? 1 : -1) * pat.angle
        if (pat.type === 'chevron') tilt = (z <= 0 ? -1 : 1) * pat.angle
        const thickness = height + 1.6
        // La cara superior queda justo por debajo de la cáscara de recorte,
        // para que el booleano deje una cara plana y no una lámina tangente.
        const centerX = d.outer + height / 2 - 1.1
        item = Manifold.cube([thickness, padWidth, padLength], true)
          .rotate([tilt, 0, 0])
          .translate([centerX, 0, z])
      }

      const rotated = item.rotate([0, 0, angle / DEG])
      pads = pads ? pads.add(rotated) : rotated
    }
  }
  return pads
}

function makeSleeve(w: ManifoldToplevel, p: Params, d: Derived, warnings: string[]): M3 {
  const { Manifold } = w
  const s = p.sleeve
  const half = s.length / 2
  if (s.wall < FIXED.minWall) {
    warnings.push('Pared de funda al límite: se usa ' + FIXED.minWall.toFixed(1) + ' mm para que no se raje.')
  }

  // Anillo de perfil redondeado: los cantos de la funda quedan curvos.
  const fillet = Math.min(p.finish.fillet, d.wall / 2 - 0.05)
  const ring: Vec2[] = [
    [d.inner, -half],
    [d.outer, -half],
    [d.outer, half],
    [d.inner, half],
  ]
  let sleeve = Manifold.revolve([roundedProfile(ring, Math.max(0, fillet), true)], p.quality.segments, 360)

  const pads = padsForPattern(w, p, d)
  if (pads) {
    const band = Math.max(4, s.length - 2 * Math.max(3, p.finish.fillet + 2))
    const shell = Manifold.cylinder(band, d.outer + Math.max(0.3, s.pattern.height), d.outer + Math.max(0.3, s.pattern.height), p.quality.segments, true).subtract(
      Manifold.cylinder(band + 2, d.outer - 0.3, d.outer - 0.3, p.quality.segments, true),
    )
    sleeve = sleeve.add(pads.intersect(shell))
  }

  // Ranuras de arrastre: ciegas, mecanizadas solo en la cara interior.
  const border = Math.max(3, p.finish.fillet + 2)
  const slotLen = Math.max(4, s.length - border * 2)
  for (const sx of [-1, 1]) {
    const slot = Manifold.cube([FIXED.slotDepth + 1, FIXED.slotWidth, slotLen], true).translate([
      sx * (d.inner + FIXED.slotDepth / 2 - 0.5),
      0,
      0,
    ])
    sleeve = sleeve.subtract(slot)
  }

  return sleeve
}

function makeHandle(w: ManifoldToplevel, p: Params, d: Derived, warnings: string[]): M3 {
  const { Manifold } = w
  const h = p.handle
  const half = p.sleeve.length / 2
  const bottom = half
  const flangeTop = bottom + FIXED.flangeThickness
  const coneTop = flangeTop + d.coneLen
  const bodyTop = coneTop + h.length
  const neckTop = bodyTop + FIXED.neckLength
  const pommelTop = neckTop + FIXED.pommelLength

  if (p.thread.majorRadius <= 2) warnings.push('La rosca necesita un radio positivo.')

  const profile: Vec2[] = [
    [0, bottom],
    [h.flangeRadius, bottom],
    [h.flangeRadius, flangeTop],
    [h.radius, coneTop],
    [h.radius, bodyTop],
    [d.pommelRadius, neckTop],
    [d.pommelRadius, pommelTop],
    [0, pommelTop],
  ]

  const fillet = Math.min(p.finish.fillet, h.length / 6, d.coneLen / 2)
  let handle = Manifold.revolve([roundedProfile(profile, Math.max(0, fillet), false)], p.quality.segments, 360)

  // Rosca interior: misma hélice con holgura en ambos flancos.
  const clearance = p.thread.clearance
  const intThread = screw(w, {
    minor: d.minor + clearance,
    major: p.thread.majorRadius + clearance,
    pitch: p.thread.pitch,
    turns: p.thread.turns,
    toothAngle: FIXED.toothAngle,
    segs: Math.max(32, Math.round(p.quality.segments / 2)),
  }).translate([0, 0, bottom - 1])
  handle = handle.subtract(intThread)

  // Alivio cilíndrico tras la rosca: el orificio es un cilindro recto, sin
  // escalones ni copa. Deja pasar la punta del vástago.
  const reliefR = p.thread.majorRadius + clearance + 0.3
  const reliefStart = bottom + d.threadLen - 0.5
  const reliefEnd = Math.min(pommelTop - 2, bottom + d.threadLen + 8)
  const reliefLen = Math.max(1, reliefEnd - reliefStart)
  const relief = Manifold.cylinder(reliefLen, reliefR, reliefR, p.quality.segments, false).translate([0, 0, reliefStart])
  handle = handle.subtract(relief)

  return handle
}

/* ------------------------------------------------------------------ */
/* Malla                                                              */
/* ------------------------------------------------------------------ */

function toMesh(w: ManifoldToplevel, m: M3): MeshData {
  const mesh = m.getMesh()
  const numProp = mesh.numProp ?? 3
  let positions: Float32Array
  if (numProp === 3) {
    positions = new Float32Array(mesh.vertProperties)
  } else {
    const count = mesh.vertProperties.length / numProp
    positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = mesh.vertProperties[i * numProp]
      positions[i * 3 + 1] = mesh.vertProperties[i * numProp + 1]
      positions[i * 3 + 2] = mesh.vertProperties[i * numProp + 2]
    }
  }
  const indices = new Uint32Array(mesh.triVerts)

  const edges = new Map<number, number>()
  let openEdges = 0
  const n = indices.length / 3
  for (let t = 0; t < n; t++) {
    const a = indices[t * 3]
    const b = indices[t * 3 + 1]
    const c = indices[t * 3 + 2]
    for (const [u0, v0] of [[a, b], [b, c], [c, a]] as const) {
      const key = u0 < v0 ? u0 * 4294967296 + v0 : v0 * 4294967296 + u0
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  for (const count of edges.values()) if (count !== 2) openEdges++

  return { positions, indices, triangles: n, volume: m.volume(), area: m.surfaceArea(), openEdges }
}

function translateMesh(mesh: MeshData, dx: number, dy: number, dz: number): MeshData {
  const positions = new Float32Array(mesh.positions.length)
  for (let i = 0; i < mesh.positions.length; i += 3) {
    positions[i] = mesh.positions[i] + dx
    positions[i + 1] = mesh.positions[i + 1] + dy
    positions[i + 2] = mesh.positions[i + 2] + dz
  }
  return { ...mesh, positions }
}

function boundsOf(mesh: MeshData) {
  let minX = Infinity, minY = Infinity, minZ = Infinity
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i], y = mesh.positions[i + 1], z = mesh.positions[i + 2]
    if (x < minX) minX = x; if (x > maxX) maxX = x
    if (y < minY) minY = y; if (y > maxY) maxY = y
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
  }
  return { min: [minX, minY, minZ] as [number, number, number], max: [maxX, maxY, maxZ] as [number, number, number] }
}

export function build(w: ManifoldToplevel, p: Params): BuildResult {
  const started = performance.now()
  const warnings: string[] = []
  const d = derived(p)

  const baseM = makeBase(w, p, d, warnings)
  const sleeveM = makeSleeve(w, p, d, warnings)
  const handleM = makeHandle(w, p, d, warnings)

  const base = toMesh(w, baseM)
  const sleeve = toMesh(w, sleeveM)
  const handle = toMesh(w, handleM)

  const parts: Record<PartName, MeshData> = { base, sleeve, handle }
  const bounds: Record<PartName, { min: [number, number, number]; max: [number, number, number] }> = {
    base: boundsOf(base),
    sleeve: boundsOf(sleeve),
    handle: boundsOf(handle),
  }

  const gap = 12
  const oriented: Record<PartName, MeshData> = {
    base: translateMesh(base, 0, 0, -bounds.base.min[2]),
    sleeve: translateMesh(sleeve, 0, 0, -bounds.sleeve.min[2]),
    handle: translateMesh(handle, 0, 0, -bounds.handle.min[2]),
  }
  const widths: Record<PartName, number> = {
    base: bounds.base.max[0] - bounds.base.min[0],
    sleeve: bounds.sleeve.max[0] - bounds.sleeve.min[0],
    handle: bounds.handle.max[0] - bounds.handle.min[0],
  }
  const total = widths.base + widths.sleeve + widths.handle + gap * 2
  let cursor = -total / 2
  const plate = {} as Record<PartName, MeshData>
  for (const name of ['base', 'sleeve', 'handle'] as PartName[]) {
    const cx = cursor + widths[name] / 2
    plate[name] = translateMesh(oriented[name], cx, 0, 0)
    cursor += widths[name] + gap
  }

  baseM.delete(); sleeveM.delete(); handleM.delete()

  return { parts, plate, bounds, ms: Math.round(performance.now() - started), warnings }
}

export function assemblyOffset(p: Params) {
  return { half: p.sleeve.length / 2 }
}

