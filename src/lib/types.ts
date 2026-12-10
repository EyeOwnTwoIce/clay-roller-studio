export type PatternType = 'diamond' | 'flutes' | 'chevron' | 'dots' | 'rings'

/**
 * Parámetros de usuario. Solo lo que cambia el resultado visible:
 * medidas del rodillo, mango, funda, rosca y acabado. El resto se deriva.
 */
export type Params = {
  roller: {
    length: number
    radius: number
  }
  handle: {
    length: number
    radius: number
    flangeRadius: number
  }
  sleeve: {
    length: number
    wall: number
    pattern: {
      type: PatternType
      perRow: number
      rows: number
      height: number
      angle: number
    }
  }
  thread: {
    majorRadius: number
    pitch: number
    turns: number
    clearance: number
  }
  finish: {
    /** Radio de redondeo de aristas y esquinas, en mm. 0 = aristas vivas. */
    fillet: number
  }
  quality: {
    segments: number
  }
}

export type PartName = 'base' | 'sleeve' | 'handle'

export type MeshData = {
  positions: Float32Array
  indices: Uint32Array
  triangles: number
  volume: number
  area: number
  openEdges: number
}

export type BuildResult = {
  parts: Record<PartName, MeshData>
  plate: Record<PartName, MeshData>
  bounds: Record<PartName, { min: [number, number, number]; max: [number, number, number] }>
  ms: number
  warnings: string[]
}

