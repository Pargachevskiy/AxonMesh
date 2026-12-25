import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, MeshStandardMaterial } from 'three';
import { useSimStore } from '../store/useSimStore';

/**
 * Step 0 placeholder 3D mesh for verifying React Three Fiber rendering,
 * OrbitControls, and Bloom postprocessing.
 * Reads simulation state directly via useSimStore.getState() inside useFrame
 * to avoid triggering React re-renders at 60 FPS.
 */
export function PlaceholderNeuron() {
  const groupRef = useRef<Group>(null);
  const ringRef = useRef<Group>(null);
  const coreMatRef = useRef<MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    const dtMs = Math.min(delta * 1000, 50);
    const store = useSimStore.getState();

    if (store.isPlaying) {
      store.advanceSimulation(dtMs);

      if (groupRef.current) {
        groupRef.current.rotation.y += delta * 0.35 * store.timeScale;
      }
      if (ringRef.current) {
        ringRef.current.rotation.x += delta * 0.55 * store.timeScale;
        ringRef.current.rotation.z -= delta * 0.25 * store.timeScale;
      }
    }

    if (coreMatRef.current) {
      const normalized = Math.max(0, Math.min(1, (store.voltageMv + 90) / 130));
      coreMatRef.current.emissiveIntensity = 1.4 + normalized * 2.2;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.9, 0]}>
      {/* Soma core (emissive for Bloom verification) */}
      <mesh>
        <icosahedronGeometry args={[0.85, 2]} />
        <meshStandardMaterial
          ref={coreMatRef}
          color="#0ea5e9"
          emissive="#22d3ee"
          emissiveIntensity={1.8}
          roughness={0.25}
          metalness={0.6}
          toneMapped={false}
        />
      </mesh>

      {/* Lipid bilayer wireframe shell */}
      <mesh>
        <icosahedronGeometry args={[1.18, 1]} />
        <meshStandardMaterial
          color="#38bdf8"
          wireframe
          transparent
          opacity={0.28}
        />
      </mesh>

      {/* Placeholder axon / membrane ion orbit ring */}
      <group ref={ringRef}>
        <mesh rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[1.65, 0.022, 16, 96]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>

        {/* Placeholder axon segment */}
        <mesh position={[0, 0, 1.65]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial
            color="#a5f3fc"
            emissive="#67e8f9"
            emissiveIntensity={3.0}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
