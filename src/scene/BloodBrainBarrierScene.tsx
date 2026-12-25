import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import { getBbbSubstanceById } from '../data/bbbData';
import { useSimStore } from '../store/useSimStore';

const MOLECULE_COUNT = 18;
const RBC_COUNT = 10;

const GLUT1_POS: readonly [number, number, number] = [0, 1.45, 0.12];
const LAT1_POS: readonly [number, number, number] = [0, 0.7, 0.12];
const PGP_POS: readonly [number, number, number] = [-0.36, -0.08, 0.12];

interface MoleculeSeed {
  readonly offset: number;
  readonly laneY: number;
  readonly laneZ: number;
  readonly speed: number;
}

export function BloodBrainBarrierScene() {
  const selectedBbbSubstance = useSimStore((s) => s.selectedBbbSubstance);
  const showLabels = useSimStore((s) => s.showLabels);
  const substance = getBbbSubstanceById(selectedBbbSubstance);

  const moleculesRef = useRef<InstancedMesh>(null);
  const rbcRef = useRef<InstancedMesh>(null);
  const glut1MatRef = useRef<MeshStandardMaterial>(null);
  const lat1MatRef = useRef<MeshStandardMaterial>(null);
  const pgpMatRef = useRef<MeshStandardMaterial>(null);
  const clockRef = useRef(0);
  const dummy = useMemo(() => new Object3D(), []);

  const { molSeeds, rbcSeeds } = useMemo(() => {
    const mSeeds: MoleculeSeed[] = Array.from(
      { length: MOLECULE_COUNT },
      (_, i) => ({
        offset: i / MOLECULE_COUNT,
        laneY: -0.55 + ((i * 7) % 10) * 0.27,
        laneZ: Math.sin(i * 2.3) * 0.45,
        speed: 0.24 + (i % 4) * 0.04,
      }),
    );

    const rSeeds = Array.from({ length: RBC_COUNT }, (_, i) => ({
      x: -1.35 - (i % 4) * 0.52,
      z: Math.cos(i * 1.9) * 0.7,
      offset: i / RBC_COUNT,
      rotSpeed: 0.4 + (i % 3) * 0.25,
    }));

    return { molSeeds: mSeeds, rbcSeeds: rSeeds };
  }, []);

  useFrame((_, delta) => {
    const store = useSimStore.getState();
    if (store.isPlaying) {
      clockRef.current += Math.min(delta, 0.05) * store.timeScale;
    }
    const t = clockRef.current;
    const sub = getBbbSubstanceById(store.selectedBbbSubstance);

    // Highlight active transporter / efflux pump
    if (glut1MatRef.current) {
      glut1MatRef.current.emissiveIntensity =
        sub.route === 'glut1' ? 2.2 + Math.sin(t * 5) * 0.6 : 0.35;
    }
    if (lat1MatRef.current) {
      lat1MatRef.current.emissiveIntensity =
        sub.route === 'lat1' ? 2.2 + Math.sin(t * 5) * 0.6 : 0.35;
    }
    if (pgpMatRef.current) {
      pgpMatRef.current.emissiveIntensity =
        sub.route === 'efflux_pgp' ? 2.6 + Math.sin(t * 8) * 0.9 : 0.4;
    }

    // Animate slow red blood cells drifting down the capillary lumen (left side)
    if (rbcRef.current) {
      for (let i = 0; i < RBC_COUNT; i += 1) {
        const s = rbcSeeds[i];
        if (!s) continue;
        const y = 2.6 - ((t * 0.14 + s.offset) % 1) * 4.2;
        dummy.position.set(s.x, y, s.z);
        dummy.rotation.set(t * s.rotSpeed, t * 0.5, 0.4);
        dummy.scale.set(1, 0.36, 1);
        dummy.updateMatrix();
        rbcRef.current.setMatrixAt(i, dummy.matrix);
      }
      rbcRef.current.instanceMatrix.needsUpdate = true;
    }

    // Animate test substance molecules based on BBB physical route
    if (moleculesRef.current) {
      for (let i = 0; i < MOLECULE_COUNT; i += 1) {
        const s = molSeeds[i];
        if (!s) continue;
        const p = (t * s.speed + s.offset) % 1;
        let x = -3.0;
        let y = s.laneY;
        let z = s.laneZ;

        if (sub.route === 'passive_diffusion') {
          // Smoothly passes straight through the lipid bilayer into the brain
          x = -3.1 + p * 6.0;
          y = s.laneY + Math.sin(p * Math.PI * 2 + i) * 0.14;
        } else if (sub.route === 'glut1' || sub.route === 'lat1') {
          // Converges into GLUT1 or LAT1 transporter gate, then disperses into brain
          const gate = sub.route === 'glut1' ? GLUT1_POS : LAT1_POS;
          if (p < 0.45) {
            const u = p / 0.45;
            x = -3.0 + u * (gate[0] - 0.15 - -3.0);
            y = s.laneY + (gate[1] - s.laneY) * u * u;
            z = s.laneZ + (gate[2] - s.laneZ) * u;
          } else if (p < 0.58) {
            const u = (p - 0.45) / 0.13;
            x = -0.15 + u * 0.55;
            y = gate[1];
            z = gate[2];
          } else {
            const u = (p - 0.58) / 0.42;
            x = 0.4 + u * 2.6;
            y = gate[1] + (s.laneY - gate[1]) * u * 0.85;
            z = gate[2] + (s.laneZ - gate[2]) * u;
          }
        } else if (sub.route === 'efflux_pgp') {
          // Approaches membrane, gets grabbed by red P-gp pump, and ejected back into blood!
          if (p < 0.45) {
            const u = p / 0.45;
            x = -2.8 + u * (PGP_POS[0] + 0.18 - -2.8);
            y = s.laneY + (PGP_POS[1] - s.laneY) * u;
            z = s.laneZ + (PGP_POS[2] - s.laneZ) * u;
          } else {
            const u = (p - 0.45) / 0.55;
            x = PGP_POS[0] + 0.18 - u * 2.65;
            y = PGP_POS[1] - u * 0.65 + Math.sin(u * Math.PI) * 0.35;
            z = PGP_POS[2] + s.laneZ * u;
          }
        } else {
          // blocked_polar or blocked_size: hits the tight junctions & bounces back into blood
          const stopX = sub.route === 'blocked_size' ? -0.62 : -0.48;
          if (p < 0.48) {
            const u = p / 0.48;
            x = -3.0 + u * (stopX - -3.0);
            y = s.laneY;
          } else {
            const u = (p - 0.48) / 0.52;
            x = stopX - u * 2.2;
            y = s.laneY - u * 0.75 + Math.sin(u * Math.PI) * 0.25;
          }
        }

        dummy.position.set(x, y, z);
        dummy.rotation.set(t + i, t * 0.7, 0);
        dummy.scale.setScalar(sub.particleScale);
        dummy.updateMatrix();
        moleculesRef.current.setMatrixAt(i, dummy.matrix);
      }
      moleculesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[0, 0.1, 0]}>
      {/* ===================== BLOODSTREAM (LEFT) ===================== */}
      <instancedMesh ref={rbcRef} args={[undefined, undefined, RBC_COUNT]}>
        <torusGeometry args={[0.14, 0.055, 10, 20]} />
        <meshStandardMaterial
          color="#991b1b"
          emissive="#7f1d1d"
          emissiveIntensity={0.35}
          transparent
          opacity={0.55}
          roughness={0.4}
        />
      </instancedMesh>

      {/* ===================== BBB ENDOTHELIAL WALL (CENTER) ===================== */}
      <group>
        {/* 3 Stacked Endothelial Cells */}
        {[1.65, 0.68, -0.32].map((cy, idx) => (
          <group key={`endo-${idx}`} position={[0, cy, 0]}>
            <mesh>
              <boxGeometry args={[0.56, 0.86, 2.2]} />
              <meshPhysicalMaterial
                color="#0f2942"
                emissive="#0c4a6e"
                emissiveIntensity={0.22}
                transparent
                opacity={0.48}
                roughness={0.2}
                clearcoat={0.6}
              />
            </mesh>
            {/* Endothelial cell nucleus */}
            <mesh position={[0.04, 0, -0.45]} scale={[0.5, 0.9, 1.3]}>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0284c7"
                emissiveIntensity={0.45}
                transparent
                opacity={0.65}
              />
            </mesh>
          </group>
        ))}

        {/* Tight Junctions (Claudin / Occludin glowing amber seals between cells) */}
        {[1.16, 0.18].map((jy, idx) => (
          <group key={`tj-${idx}`} position={[0, jy, 0]}>
            <mesh>
              <boxGeometry args={[0.62, 0.09, 2.24]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive="#d97706"
                emissiveIntensity={0.95}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* GLUT1 Glucose Transporter Gate (Cyan) */}
        <group position={[...GLUT1_POS]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.72, 16, 1, true]} />
            <meshStandardMaterial
              ref={glut1MatRef}
              color="#22d3ee"
              emissive="#22d3ee"
              emissiveIntensity={0.45}
              side={2}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* LAT1 Amino Acid / L-DOPA Transporter Gate (Emerald) */}
        <group position={[...LAT1_POS]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.72, 16, 1, true]} />
            <meshStandardMaterial
              ref={lat1MatRef}
              color="#34d399"
              emissive="#34d399"
              emissiveIntensity={0.45}
              side={2}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* P-glycoprotein (P-gp) Active Efflux Pump (Red "Bouncer" facing Blood) */}
        <group position={[...PGP_POS]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.19, 0.13, 0.24, 14]} />
            <meshStandardMaterial
              ref={pgpMatRef}
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={0.5}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Astrocyte Endfeet wrapping the Brain-side of the capillary */}
        {[1.4, 0.55, -0.35].map((ay, idx) => (
          <mesh key={`astro-${idx}`} position={[0.48, ay, 0]} scale={[0.35, 0.9, 1.8]}>
            <sphereGeometry args={[0.42, 16, 16]} />
            <meshPhysicalMaterial
              color="#4c1d95"
              emissive="#7c3aed"
              emissiveIntensity={0.28}
              transparent
              opacity={0.34}
              roughness={0.25}
            />
          </mesh>
        ))}
      </group>

      {/* ===================== BRAIN PARENCHYMA TARGET NEURON (RIGHT) ===================== */}
      <group position={[2.65, 0.65, 0]}>
        <mesh>
          <sphereGeometry args={[0.52, 24, 24]} />
          <meshPhysicalMaterial
            color="#059669"
            emissive="#10b981"
            emissiveIntensity={substance.passes ? 0.85 : 0.2}
            transparent
            opacity={0.38}
            roughness={0.2}
            clearcoat={0.6}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.24, 16, 16]} />
          <meshStandardMaterial
            color="#34d399"
            emissive="#34d399"
            emissiveIntensity={substance.passes ? 1.8 : 0.45}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* ===================== ANIMATED TEST SUBSTANCE MOLECULES ===================== */}
      <instancedMesh
        ref={moleculesRef}
        args={[undefined, undefined, MOLECULE_COUNT]}
      >
        <dodecahedronGeometry args={[0.095, 0]} />
        <meshStandardMaterial
          color={substance.colorHex}
          emissive={substance.colorHex}
          emissiveIntensity={2.1}
          toneMapped={false}
        />
      </instancedMesh>

      {/* ===================== CLEAN LABELS ===================== */}
      <Html position={[-1.32, 2.22, 0]} center distanceFactor={6.5} zIndexRange={[5, 0]}>
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-lg border border-red-400/50 bg-slate-950/90 px-2.5 py-1 text-xs font-semibold text-red-200 transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          КРОВЬ (Капилляр)
        </div>
      </Html>

      <Html position={[0, 2.28, 0]} center distanceFactor={6.5} zIndexRange={[5, 0]}>
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-lg border border-amber-400/60 bg-slate-950/90 px-2.5 py-1 text-center text-xs font-semibold text-amber-200 transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div>ГЭБ · Плотные контакты</div>
          <div className="font-mono text-[10px] text-slate-300">
            GLUT1 · LAT1 · Насос P-gp
          </div>
        </div>
      </Html>

      <Html position={[1.42, 2.22, 0]} center distanceFactor={6.5} zIndexRange={[5, 0]}>
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded-lg border border-emerald-400/50 bg-slate-950/90 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition-opacity ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          МОЗГ (Нейроны)
        </div>
      </Html>
    </group>
  );
}
