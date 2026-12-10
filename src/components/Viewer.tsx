import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { BuildResult, MeshData, PartName } from '../lib/types'

type Props = {
  result: BuildResult | null
  visible: Record<PartName, boolean>
  focusToken: number
  wireframe: boolean
}

const COLORS: Record<PartName, number> = {
  base: 0xf472b6,
  sleeve: 0x6ee7b7,
  handle: 0x93c5fd,
}

export default function Viewer({ result, visible, focusToken, wireframe }: Props) {
  const [glError, setGlError] = useState(false)
  const mountRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const groupRef = useRef<THREE.Group | null>(null)
  const meshesRef = useRef<Partial<Record<PartName, THREE.Mesh>>>({})
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const gridRef = useRef<THREE.GridHelper | null>(null)
  const resultRef = useRef<BuildResult | null>(null)
  const fitRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const scene = new THREE.Scene()
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 5000)
    camera.position.set(220, 150, 260)
    cameraRef.current = camera

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setGlError(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    mount.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 40
    controls.maxDistance = 1400
    controls.target.set(0, 0, 0)
    controlsRef.current = controls

    scene.add(new THREE.HemisphereLight(0xffffff, 0x1b2436, 2.1))
    const key = new THREE.DirectionalLight(0xffffff, 2.4)
    key.position.set(180, 260, 160)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.9)
    fill.position.set(-220, 60, -140)
    scene.add(fill)
    const rim = new THREE.DirectionalLight(0xf9a8d4, 0.7)
    rim.position.set(0, -180, 120)
    scene.add(rim)

    const grid = new THREE.GridHelper(520, 26, 0x243049, 0x172033)
    grid.position.y = -110
    scene.add(grid)
    gridRef.current = grid

    const group = new THREE.Group()
    group.rotation.x = -Math.PI / 2
    scene.add(group)
    groupRef.current = group

    const fitView = () => {
      const result = resultRef.current
      if (!result) return
      const box = new THREE.Box3()
      for (const name of ['base', 'sleeve', 'handle'] as PartName[]) {
        const b = result.bounds[name]
        box.expandByPoint(new THREE.Vector3(b.min[0], b.min[2], -b.max[1]))
        box.expandByPoint(new THREE.Vector3(b.max[0], b.max[2], -b.min[1]))
      }
      const center = box.getCenter(new THREE.Vector3())
      const size = box.getSize(new THREE.Vector3())
      const vFov = (camera.fov * Math.PI) / 180
      const fitH = size.y / 2 / Math.tan(vFov / 2)
      const fitW = size.x / 2 / (Math.tan(vFov / 2) * Math.max(0.45, camera.aspect))
      const dist = Math.max(90, Math.max(fitH, fitW) * 1.32)
      const dir = new THREE.Vector3(0.92, 0.42, 1).normalize()
      camera.position.copy(center.clone().add(dir.multiplyScalar(dist)))
      camera.near = Math.max(0.5, dist / 200)
      camera.far = dist * 12
      camera.updateProjectionMatrix()
      controls.target.copy(center)
      controls.update()
      if (gridRef.current) gridRef.current.position.y = result.bounds.base.min[2] - 4
    }
    fitRef.current = fitView

    const resize = () => {
      const w = mount.clientWidth
      const h = mount.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / Math.max(1, h)
      camera.updateProjectionMatrix()
      fitView()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(mount)

    let raf = 0
    const tick = () => {
      controls.update()
      renderer.render(scene, camera)
      raf = requestAnimationFrame(tick)
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      controls.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  useEffect(() => {
    const group = groupRef.current
    if (!group || !result) return
    const prev = meshesRef.current
    for (const name of Object.keys(prev) as PartName[]) {
      const mesh = prev[name]
      if (mesh) {
        group.remove(mesh)
        mesh.geometry.dispose()
        ;(mesh.material as THREE.Material).dispose()
      }
    }
    const next: Partial<Record<PartName, THREE.Mesh>> = {}
    for (const name of ['base', 'sleeve', 'handle'] as PartName[]) {
      const data: MeshData = result.parts[name]
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3))
      geometry.setIndex(new THREE.BufferAttribute(data.indices, 1))
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      const material = new THREE.MeshStandardMaterial({
        color: COLORS[name],
        roughness: 0.52,
        metalness: 0.08,
        flatShading: false,
        wireframe,
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.visible = visible[name]
      mesh.name = name
      group.add(mesh)
      next[name] = mesh
    }
    meshesRef.current = next
  }, [result])

  useEffect(() => {
    for (const name of Object.keys(meshesRef.current) as PartName[]) {
      const mesh = meshesRef.current[name]
      if (mesh) mesh.visible = visible[name]
    }
  }, [visible])

  useEffect(() => {
    for (const name of Object.keys(meshesRef.current) as PartName[]) {
      const mesh = meshesRef.current[name]
      if (mesh) (mesh.material as THREE.MeshStandardMaterial).wireframe = wireframe
    }
  }, [wireframe])

  useEffect(() => {
    resultRef.current = result
  }, [result])

  useEffect(() => {
    fitRef.current?.()
  }, [focusToken, result === null])

  return (
    <div className="viewer">
      <div ref={mountRef} className="viewer-canvas" />
      {glError && (
        <div className="gl-fallback">
          <strong>Vista 3D no disponible</strong>
          <p>Este navegador no puede crear un contexto WebGL. La geometría y las descargas siguen funcionando.</p>
        </div>
      )}
    </div>
  )
}
