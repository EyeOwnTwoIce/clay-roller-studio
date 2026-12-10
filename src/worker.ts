/// <reference lib="webworker" />
import Module from 'manifold-3d'
import type { ManifoldToplevel } from 'manifold-3d'
import { build } from './lib/geometry'
import type { Params } from './lib/types'

const ctx = self as unknown as DedicatedWorkerGlobalScope

let wasmPromise: Promise<ManifoldToplevel> | null = null
function getWasm() {
  wasmPromise ??= Module().then((w) => {
    w.setup()
    return w
  })
  return wasmPromise
}

ctx.onmessage = async (event: MessageEvent<{ id: number; params: Params }>) => {
  const { id, params } = event.data
  try {
    const w = await getWasm()
    const result = build(w, params)
    const transfers: ArrayBuffer[] = []
    const seen = new Set<ArrayBuffer>()
    for (const group of [result.parts, result.plate]) {
      for (const mesh of Object.values(group)) {
        for (const buffer of [mesh.positions.buffer as ArrayBuffer, mesh.indices.buffer as ArrayBuffer]) {
          if (!seen.has(buffer)) {
            seen.add(buffer)
            transfers.push(buffer)
          }
        }
      }
    }
    ctx.postMessage({ id, ok: true, result }, transfers)
  } catch (error) {
    ctx.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}
