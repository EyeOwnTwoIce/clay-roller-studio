import type { Params } from './types'

export const defaultParams: Params = {
  roller: {
    length: 74.2,
    radius: 20,
  },
  handle: {
    length: 40,
    radius: 14,
    flangeRadius: 26,
  },
  sleeve: {
    length: 76,
    wall: 3,
    pattern: {
      type: 'diamond',
      perRow: 12,
      rows: 7,
      height: 1.4,
      angle: 38,
    },
  },
  thread: {
    majorRadius: 9.8,
    pitch: 2.5,
    turns: 6,
    clearance: 0.2,
  },
  finish: {
    fillet: 1.5,
  },
  quality: {
    segments: 128,
  },
}

export type Preset = { id: string; name: string; description: string; params: Params }

const clone = (p: Params): Params => JSON.parse(JSON.stringify(p))

const mini = clone(defaultParams)
mini.sleeve.length = 46
mini.sleeve.pattern.rows = 4
mini.sleeve.pattern.perRow = 9
mini.roller.length = 44.2
mini.roller.radius = 18.5
mini.handle.length = 32
mini.handle.flangeRadius = 24

const flutes = clone(defaultParams)
flutes.sleeve.pattern.type = 'flutes'
flutes.sleeve.pattern.rows = 1
flutes.sleeve.pattern.perRow = 24
flutes.sleeve.pattern.angle = 0

export const presets: Preset[] = [
  { id: 'a1-v12', name: 'Rodillo A1 v12', description: 'El diseño original: 206 mm, 12 lados, 7 filas a 38°.', params: clone(defaultParams) },
  { id: 'mini', name: 'Rodillo mini', description: 'Funda de 46 mm para probar texturas rápido.', params: mini },
  { id: 'flutes', name: 'Rodillo liso acanalado', description: '24 acanaladuras rectas en toda la longitud.', params: flutes },
]

export const patternLabels: Record<Params['sleeve']['pattern']['type'], string> = {
  diamond: 'Diamante (chevron alterno)',
  flutes: 'Acanaladuras rectas',
  chevron: 'Chevron convergente',
  dots: 'Puntos (dimples)',
  rings: 'Anillos',
}

export type { Params }

