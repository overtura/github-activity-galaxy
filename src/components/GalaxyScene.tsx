import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { type ComponentRef, type RefObject, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ActivityBucket, ActivityKind } from '../activity-data'

type ActivityPointPosition = [number, number, number]

type ActivityOrbit = {
  bucket: ActivityBucket
  pointPositions: ActivityPointPosition[]
}

type GalaxyProps = {
  buckets: readonly ActivityBucket[]
  selectedKind: ActivityKind
  isRotating: boolean
  onSelectKind: (kind: ActivityKind) => void
}

type GalaxySceneProps = GalaxyProps & {
  resetRevision: number
}

type CameraRigProps = {
  controlsRef: RefObject<ComponentRef<typeof OrbitControls> | null>
  resetRevision: number
}

const INITIAL_CAMERA = {
  position: [0, 3.2, 6.2] as [number, number, number],
  fov: 48,
}
const CANVAS_PIXEL_RATIO: [number, number] = [1, 1.75]
const CANVAS_BACKGROUND: [string] = ['#f8fbff']
const ORBIT_LABEL_WIDTH = 72
const ORBIT_LABEL_HEIGHT = 24
const ORBIT_LABEL_PADDING = 12
const orbitLabelPosition = new THREE.Vector3()

const calculateOrbitLabelPosition = (
  object: THREE.Object3D,
  camera: THREE.Camera,
  size: { width: number; height: number },
) => {
  object.getWorldPosition(orbitLabelPosition)
  orbitLabelPosition.project(camera)

  const projectedX = (orbitLabelPosition.x * 0.5 + 0.5) * size.width
  const projectedY = (-orbitLabelPosition.y * 0.5 + 0.5) * size.height

  return [
    THREE.MathUtils.clamp(projectedX, ORBIT_LABEL_WIDTH + ORBIT_LABEL_PADDING, size.width - ORBIT_LABEL_PADDING),
    THREE.MathUtils.clamp(projectedY, ORBIT_LABEL_PADDING, size.height - ORBIT_LABEL_HEIGHT - ORBIT_LABEL_PADDING),
  ]
}

const createActivityPointPosition = (
  bucket: ActivityBucket,
  bucketIndex: number,
  index: number,
): ActivityPointPosition => {
  const angle = (index / bucket.count) * Math.PI * 2 + bucketIndex * 0.7
  const spiral = bucket.radius + index * 0.006

  return [
    Math.cos(angle) * spiral,
    Math.sin(index * 1.7) * 0.22 + bucketIndex * 0.08,
    Math.sin(angle) * spiral,
  ]
}

const createActivityOrbits = (buckets: readonly ActivityBucket[]): ActivityOrbit[] =>
  buckets.map((bucket, bucketIndex) => ({
    bucket,
    pointPositions: Array.from({ length: bucket.count }, (_, index) =>
      createActivityPointPosition(bucket, bucketIndex, index),
    ),
  }))

function Galaxy({ buckets, selectedKind, isRotating, onSelectKind }: GalaxyProps) {
  const groupRef = useRef<THREE.Group>(null)
  const activityOrbits = useMemo(() => createActivityOrbits(buckets), [buckets])

  useFrame((_, delta) => {
    if (groupRef.current && isRotating) groupRef.current.rotation.y += Math.min(delta, 0.1) * 0.08
  })

  return (
    <group ref={groupRef}>
      {activityOrbits.map(({ bucket }) => {
        const isSelected = bucket.kind === selectedKind

        return (
          <mesh key={`${bucket.kind}-orbit`} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[bucket.radius, isSelected ? 0.014 : 0.007, 8, 120]} />
            <meshBasicMaterial color={bucket.color} transparent opacity={isSelected ? 0.58 : 0.18} />
          </mesh>
        )
      })}
      {activityOrbits.flatMap(({ bucket, pointPositions }) => {
        const isSelected = bucket.kind === selectedKind

        return pointPositions.map((position, index) => (
          <mesh key={`${bucket.kind}-${index}`} position={position} scale={isSelected ? 1.38 : 0.82}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshStandardMaterial
              color={bucket.color}
              emissive={bucket.color}
              emissiveIntensity={isSelected ? 0.78 : 0.32}
              transparent
              opacity={isSelected ? 1 : 0.56}
            />
          </mesh>
        ))
      })}
      {activityOrbits.map(({ bucket }, index) => (
        <Html
          key={bucket.kind}
          position={[bucket.radius + 0.2, 0.48 + index * 0.18, 0]}
          calculatePosition={calculateOrbitLabelPosition}
          style={{ pointerEvents: 'none' }}
        >
          <button
            type="button"
            className={`orbit-label${bucket.kind === selectedKind ? ' selected' : ''}`}
            style={{ color: bucket.color }}
            aria-label={`${bucket.label} 궤도 선택, ${bucket.count}개 활동`}
            aria-pressed={bucket.kind === selectedKind}
            onClick={() => onSelectKind(bucket.kind)}
          >
            {bucket.shortLabel} {bucket.count}
          </button>
        </Html>
      ))}
    </group>
  )
}

function CameraRig({ controlsRef, resetRevision }: CameraRigProps) {
  const { camera, size } = useThree()

  useEffect(() => {
    const cameraDistance = size.width <= 560 ? 8.4 : size.width <= 900 ? 7.2 : 6.2
    camera.position.set(0, 3.2, cameraDistance)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    controlsRef.current?.target.set(0, 0, 0)
    controlsRef.current?.update()
    controlsRef.current?.saveState()
  }, [camera, controlsRef, resetRevision, size.width])

  return null
}

export function GalaxyScene({ buckets, selectedKind, isRotating, resetRevision, onSelectKind }: GalaxySceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)

  return (
    <Canvas camera={INITIAL_CAMERA} dpr={CANVAS_PIXEL_RATIO}>
      <color attach="background" args={CANVAS_BACKGROUND} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[0, 4, 4]} intensity={2.2} color="#ffffff" />
      <pointLight position={[0, 4, 2]} intensity={10} color="#7ed8ee" />
      <Galaxy
        buckets={buckets}
        selectedKind={selectedKind}
        isRotating={isRotating}
        onSelectKind={onSelectKind}
      />
      <OrbitControls ref={controlsRef} enablePan={false} minDistance={4} maxDistance={9} />
      <CameraRig controlsRef={controlsRef} resetRevision={resetRevision} />
      <EffectComposer>
        <Bloom intensity={0.24} luminanceThreshold={0.4} luminanceSmoothing={0.3} />
      </EffectComposer>
    </Canvas>
  )
}
