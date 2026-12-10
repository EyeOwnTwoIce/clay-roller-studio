import type { Params } from './types'

export const defaultParams: Params = {
  drum: {
    radius: 20,
    length: 74.2,
    ribWidth: 3.4,
    ribDepth: 3,
  },
  sleeve: {
    outerRadius: 23.5,
    innerRadius: 20.5,
    length: 76,
    slotWidth: 4.2,
    slotDepth: 4.4,
    pattern: {
      type: 'diamond',
      perRow: 12,
      rows: 7,
      angle: 38,
      padWidth: 4,
      padLength: 11,
      height: 1.4,
      rowGap: 11,
      startZ: -33,
      dotRadius: 1.6,
      ringWidth: 1.4,
      offset: 0,
    },
  },
  handle: {
    pommelRadius: 17,
    pommelLength: 5,
    bodyRadius: 14,
    bodyLength: 40,
    neckLength: 4,
    flangeRadius: 26,
    flangeThickness: 4,
    coneAngle: 45,
  },
  thread: {
    minorRadius: 8.6,
    majorRadius: 9.8,
    pitch: 2.5,
    turns: 6,
    clearance: 0.2,
    toothAngle: 32,
  },
  bore: {
    throughRadius: 4.2,
    counterRadius: 8.9,
    counterDepth: 20,
  },
  quality: {
    segments: 128,
    threadSegments: 64,
  },
}

export type Preset = { id: string; name: string; description: string; params: Params }

const clone = (p: Params): Params => JSON.parse(JSON.stringify(p))

const mini = clone(defaultParams)
mini.sleeve.length = 46
mini.sleeve.outerRadius = 22
mini.sleeve.innerRadius = 19
mini.sleeve.pattern.rows = 4
mini.sleeve.pattern.perRow = 9
mini.sleeve.pattern.startZ = -17
mini.drum.length = 44.2
mini.drum.radius = 18.5
mini.handle.bodyLength = 32
mini.handle.flangeRadius = 24

const fine = clone(defaultParams)
fine.sleeve.pattern.type = 'flutes'
fine.sleeve.pattern.rows = 1
fine.sleeve.pattern.perRow = 24
fine.sleeve.pattern.padLength = 66
fine.sleeve.pattern.padWidth = 2.2
fine.sleeve.pattern.angle = 0

export const presets: Preset[] = [
  { id: 'a1-v12', name: 'Rodillo A1 v12', description: 'El diseño original: 206 mm, 12 lados, 7 filas a 38°.', params: clone(defaultParams) },
  { id: 'mini', name: 'Rodillo mini', description: 'Funda de 46 mm para probar texturas rápido.', params: mini },
  { id: 'flutes', name: 'Rodillo liso acanalado', description: '24 acanaladuras rectas en toda la longitud.', params: fine },
]

export const patternLabels: Record<Params['sleeve']['pattern']['type'], string> = {
  diamond: 'Diamante (chevron alterno)',
  flutes: 'Acanaladuras rectas',
  chevron: 'Chevron convergente',
  dots: 'Puntos (dimples)',
  rings: 'Anillos',
}
