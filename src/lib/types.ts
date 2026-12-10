export type PatternType = 'diamond' | 'flutes' | 'chevron' | 'dots' | 'rings'

export type Params = {
  drum: {
    radius: number
    length: number
    ribWidth: number
    ribDepth: number
  }
  sleeve: {
    outerRadius: number
    innerRadius: number
    length: number
    slotWidth: number
    slotDepth: number
    pattern: {
      type: PatternType
      perRow: number
      rows: number
      angle: number
      padWidth: number
      padLength: number
      height: number
      rowGap: number
      startZ: number
      dotRadius: number
      ringWidth: number
      offset: number
    }
  }
  handle: {
    pommelRadius: number
    pommelLength: number
    bodyRadius: number
    bodyLength: number
    neckLength: number
    flangeRadius: number
    flangeThickness: number
    coneAngle: number
  }
  thread: {
    minorRadius: number
    majorRadius: number
    pitch: number
    turns: number
    clearance: number
    toothAngle: number
  }
  bore: {
    throughRadius: number
    counterRadius: number
    counterDepth: number
  }
  quality: {
    segments: number
    threadSegments: number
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
