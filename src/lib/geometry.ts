import type { Manifold as M3, ManifoldToplevel } from 'manifold-3d'
import type { BuildResult, MeshData, Params, PartName } from './types'

const DEG = Math.PI / 180

type Vec2 = [number, number]

function circleProfile(radius: number, segs: number): Vec2[] {
  const pts: Vec2[] = []
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius])
  }
  return pts
}

/**
 * A screw solid: a full disc whose radius rises to a trapezoidal tooth, extruded
 * with a 360° twist per pitch. Stacking one extrusion per turn gives a continuous
 * helical thread that is watertight by construction.
 */
function screw(
  w: ManifoldToplevel,
  opts: { minor: number; major: number; pitch: number; turns: number; toothAngle: number; segs: number; perTurn?: number },
): M3 {
  const { Manifold } = w
  const { minor, major, pitch, turns, segs } = opts
  const bump = Math.max(2, opts.toothAngle) * DEG
  const ramp = bump * 0.28

  const angles: number[] = []
  for (let i = 0; i < segs; i++) angles.push((i / segs) * Math.PI * 2)
  const extra = 14
  for (let i = 0; i <= extra; i++) {
    const a = -bump / 2 + (bump * i) / extra
    angles.push(a < 0 ? a + Math.PI * 2 : a)
  }
  angles.sort((a, b) => a - b)
  const unique: number[] = []
  for (const a of angles) {
    if (unique.length === 0 || Math.abs(a - unique[unique.length - 1]) > 1e-6) unique.push(a)
  }
  angles.length = 0
  angles.push(...unique)

  const radiusAt = (a: number): number => {
    // signed distance to the tooth center at angle 0 (wrapping)
    let d = a
    if (d > Math.PI) d -= Math.PI * 2
    const ad = Math.abs(d)
    if (ad >= bump / 2) return minor
    if (ad <= bump / 2 - ramp) return major
    const t = (bump / 2 - ad) / ramp
    return minor + (major - minor) * t
  }

  const profile: Vec2[] = angles.map((a) => {
    const r = radiusAt(a)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })

  const perTurn = opts.perTurn ?? 16
  // One twisted extrusion for the whole thread: fewer triangles and no seams.
  return Manifold.extrude([profile], pitch * turns, perTurn * turns, 360 * turns, 1, false)
}

function makeBase(w: ManifoldToplevel, p: Params, warnings: string[]): M3 {
  const { Manifold } = w
  const h = p.handle
  const half = p.sleeve.length / 2
  const flangeFace = -half
  const flangeBack = flangeFace - h.flangeThickness
  const coneLen = (h.flangeRadius - h.bodyRadius) / Math.tan(h.coneAngle * DEG)
  const bodyBack = flangeBack - coneLen
  const bodyOuter = bodyBack - h.bodyLength
  const neckOuter = bodyOuter - h.neckLength
  const pommelOuter = neckOuter - h.pommelLength

  const drumStart = flangeFace
  const drumEnd = drumStart + p.drum.length
  const threadStart = drumEnd + 1
  const threadLen = p.thread.pitch * p.thread.turns
  const stemEnd = threadStart + threadLen + 2

  const profile: Vec2[] = [
    [0, pommelOuter],
    [h.pommelRadius, pommelOuter],
    [h.pommelRadius, neckOuter],
    [h.bodyRadius, bodyOuter],
    [h.bodyRadius, bodyBack],
    [h.flangeRadius, flangeBack],
    [h.flangeRadius, flangeFace],
    [p.drum.radius, drumStart],
    [p.drum.radius, drumEnd],
    [p.thread.minorRadius, drumEnd],
    [p.thread.minorRadius, stemEnd],
    [0, stemEnd],
  ]

  let base = Manifold.revolve([profile], p.quality.segments, 360)

  // External thread on the stem, in the same position the right handle engages.
  const ext = screw(w, {
    minor: p.thread.minorRadius,
    major: p.thread.majorRadius,
    pitch: p.thread.pitch,
    turns: p.thread.turns,
    toothAngle: p.thread.toothAngle,
    segs: p.quality.threadSegments,
  }).translate([0, 0, threadStart])
  base = base.add(ext)

  // Two ribs that key into the sleeve slots.
  const ribLen = Math.max(4, p.drum.length - 2)
  for (const sx of [-1, 1]) {
    const rib = Manifold.cube([p.drum.ribDepth, p.drum.ribWidth, ribLen], true).translate([
      sx * p.drum.radius,
      0,
      drumStart + p.drum.length / 2,
    ])
    base = base.add(rib)
  }

  // Through bore and the matching countersink on the left pommel.
  const boreLen = stemEnd - pommelOuter + 20
  const bore = Manifold.cylinder(boreLen, p.bore.throughRadius, p.bore.throughRadius, p.quality.segments, true).translate([
    0,
    0,
    pommelOuter + boreLen / 2 - 10,
  ])
  base = base.subtract(bore)

  const counter = Manifold.cylinder(p.bore.counterDepth, p.bore.counterRadius, p.bore.counterRadius, p.quality.segments, true).translate([
    0,
    0,
    pommelOuter + p.bore.counterDepth / 2,
  ])
  base = base.subtract(counter)

  if (p.drum.length <= 0) warnings.push('El tambor necesita una longitud positiva.')
  return base
}

function padsForPattern(w: ManifoldToplevel, p: Params): M3 | null {
  const { Manifold } = w
  const s = p.sleeve
  const pat = s.pattern
  const half = s.length / 2
  const step = (Math.PI * 2) / Math.max(3, pat.perRow)
  const rowZs: number[] = []
  for (let r = 0; r < Math.max(1, pat.rows); r++) rowZs.push(pat.startZ + r * pat.rowGap)

  let pads: M3 | null = null

  if (pat.type === 'rings') {
    for (const z of rowZs) {
      const ring = Manifold.cylinder(pat.ringWidth, s.outerRadius + pat.height, s.outerRadius - 0.4, p.quality.segments, true).translate([0, 0, z])
      pads = pads ? pads.add(ring) : ring
    }
    return pads
  }

  for (let r = 0; r < rowZs.length; r++) {
    const z = rowZs[r]
    for (let i = 0; i < pat.perRow; i++) {
      let angle = i * step + pat.offset * DEG
      if (pat.type === 'dots' && r % 2 === 1) angle += step / 2

      let item: M3
      if (pat.type === 'dots') {
        item = Manifold.sphere(pat.dotRadius, Math.max(12, Math.round(p.quality.segments / 4))).translate([s.outerRadius, 0, z])
      } else {
        let tilt = pat.angle
        if (pat.type === 'diamond') tilt = (r % 2 === 0 ? 1 : -1) * pat.angle
        if (pat.type === 'chevron') tilt = (z <= 0 ? -1 : 1) * pat.angle
        const thickness = pat.height + 1.6
        // Keep the pad's top just below the clipping cylinder, so the boolean
        // leaves a flat raised face instead of a tangent sliver.
        const centerX = s.outerRadius + pat.height / 2 - 1.1
        item = Manifold.cube([thickness, pat.padWidth, pat.padLength], true)
          .rotate([tilt, 0, 0])
          .translate([centerX, 0, z])
      }

      const rotated = item.rotate([0, 0, angle / DEG])
      pads = pads ? pads.add(rotated) : rotated
    }
  }
  return pads
}

function makeSleeve(w: ManifoldToplevel, p: Params, warnings: string[]): M3 {
  const { Manifold } = w
  const s = p.sleeve
  const wall = s.outerRadius - s.innerRadius
  if (wall < 1.2) warnings.push('La pared de la funda es muy fina: deja al menos 1,5 mm entre radio exterior e interior.')

  let sleeve = Manifold.cylinder(s.length, s.outerRadius, s.outerRadius, p.quality.segments, true).subtract(
    Manifold.cylinder(s.length + 2, s.innerRadius, s.innerRadius, p.quality.segments, true),
  )

  const pads = padsForPattern(w, p)
  if (pads) {
    const shell = Manifold.cylinder(s.length, s.outerRadius + Math.max(0.2, s.pattern.height), s.outerRadius + Math.max(0.2, s.pattern.height), p.quality.segments, true).subtract(
      Manifold.cylinder(s.length + 2, s.outerRadius - 0.2, s.outerRadius - 0.2, p.quality.segments, true),
    )
    sleeve = sleeve.add(pads.intersect(shell))
  }

  // Internal key slots for the drum ribs.
  const slotLen = s.length + 2
  const slotDepth = Math.max(wall + 1.4, s.slotDepth)
  for (const sx of [-1, 1]) {
    const slot = Manifold.cube([slotDepth, s.slotWidth, slotLen], true).translate([
      sx * (s.innerRadius + slotDepth / 2 - 0.6),
      0,
      0,
    ])
    sleeve = sleeve.subtract(slot)
  }

  return sleeve
}

function makeHandle(w: ManifoldToplevel, p: Params, warnings: string[]): M3 {
  const { Manifold } = w
  const h = p.handle
  const half = p.sleeve.length / 2
  const bottom = half
  const flangeTop = bottom + h.flangeThickness
  const coneLen = (h.flangeRadius - h.bodyRadius) / Math.tan(h.coneAngle * DEG)
  const bodyTop = flangeTop + coneLen + h.bodyLength
  const neckTop = bodyTop + h.neckLength
  const pommelTop = neckTop + h.pommelLength

  const profile: Vec2[] = [
    [0, bottom],
    [h.flangeRadius, bottom],
    [h.flangeRadius, flangeTop],
    [h.bodyRadius, flangeTop + coneLen],
    [h.bodyRadius, bodyTop],
    [h.pommelRadius, neckTop],
    [h.pommelRadius, pommelTop],
    [0, pommelTop],
  ]

  let handle = Manifold.revolve([profile], p.quality.segments, 360)

  // Internal thread engages the stem; clearance is applied on both flanks.
  const clearance = p.thread.clearance
  const intThread = screw(w, {
    minor: p.thread.minorRadius + clearance,
    major: p.thread.majorRadius + clearance,
    pitch: p.thread.pitch,
    turns: p.thread.turns,
    toothAngle: p.thread.toothAngle,
    segs: p.quality.threadSegments,
  }).translate([0, 0, bottom - 1])
  handle = handle.subtract(intThread)

  // Through hole so the stem tip can protrude, like the original v12 handle.
  const holeStart = bottom + 34
  const hole = Manifold.cylinder(pommelTop - holeStart + 10, p.bore.counterRadius, p.bore.counterRadius, p.quality.segments, false).translate([0, 0, holeStart])
  handle = handle.subtract(hole)

  if (p.thread.majorRadius <= p.thread.minorRadius) warnings.push('El diámetro exterior de la rosca debe ser mayor que el núcleo.')

  return handle
}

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

  // Count boundary edges; a closed manifold has every edge in exactly two triangles.
  const edges = new Map<number, number>()
  let openEdges = 0
  const n = indices.length / 3
  for (let t = 0; t < n; t++) {
    const a = indices[t * 3]
    const b = indices[t * 3 + 1]
    const c = indices[t * 3 + 2]
    for (const [u0, v0] of [[a, b], [b, c], [c, a]] as const) {
      const key = u0 < v0 ? u0 * 4294967296 + v0 : v0 * 4294967296 + u0
      const next = (edges.get(key) ?? 0) + 1
      edges.set(key, next)
    }
  }
  for (const count of edges.values()) if (count !== 2) openEdges++

  return {
    positions,
    indices,
    triangles: n,
    volume: m.volume(),
    area: m.surfaceArea(),
    openEdges,
  }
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

  const baseM = makeBase(w, p, warnings)
  const sleeveM = makeSleeve(w, p, warnings)
  const handleM = makeHandle(w, p, warnings)

  const base = toMesh(w, baseM)
  const sleeve = toMesh(w, sleeveM)
  const handle = toMesh(w, handleM)

  const parts: Record<PartName, MeshData> = { base, sleeve, handle }
  const bounds: Record<PartName, { min: [number, number, number]; max: [number, number, number] }> = {
    base: boundsOf(base),
    sleeve: boundsOf(sleeve),
    handle: boundsOf(handle),
  }

  // Lay the three parts on a 256 mm plate, each in its print orientation.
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

  return {
    parts,
    plate,
    bounds,
    ms: Math.round(performance.now() - started),
    warnings,
  }
}

export function assemblyOffset(p: Params) {
  return { half: p.sleeve.length / 2 }
}
