import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { FrontSide, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { getNeurotransmitterById } from '../data/neurotransmitters';
import { getLessonById } from '../data/tutorialLessons';
import { useSimStore } from '../store/useSimStore';
import { BloodBrainBarrierScene } from './BloodBrainBarrierScene';
import { BrainAtlasScene } from './BrainAtlasScene';
import { TwoNeuronSynapse } from './TwoNeuronSynapse';

const initialLesson = getLessonById(1);

function CameraRig({
  controlsRef,
}: {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const activeModule = useSimStore((s) => s.activeModule);
  const tutorialStep = useSimStore((s) => s.tutorialStep);
  const neurotransmitter = useSimStore((s) => s.neurotransmitter);
  const { camera } = useThree();
  const isAnimatingRef = useRef(true);
  const desiredPos = useRef(new Vector3(...initialLesson.cameraPos));
  const desiredTarget = useRef(new Vector3(...initialLesson.cameraTarget));

  useEffect(() => {
    if (activeModule === 'atlas') {
      // Set default overview angle ONLY when entering the Atlas module;
      // never reset the user's camera angle when switching brain regions or detail mode.
      desiredPos.current.set(5.4, 1.65, 4.8);
      desiredTarget.current.set(0, 0.35, 0);
    } else if (activeModule === 'bbb') {
      desiredPos.current.set(0, 1.4, 7.6);
      desiredTarget.current.set(0, 0.75, 0);
    } else if (activeModule === 'biochemistry') {
      const nt = getNeurotransmitterById(neurotransmitter);
      if (nt.usesThirdAxon) {
        desiredPos.current.set(0, 2.35, 7.8);
        desiredTarget.current.set(0, 1.1, 0);
      } else {
        desiredPos.current.set(0, 2.0, 6.8);
        desiredTarget.current.set(0, 0.75, 0);
      }
    } else {
      const lesson = getLessonById(tutorialStep);
      desiredPos.current.set(...lesson.cameraPos);
      desiredTarget.current.set(...lesson.cameraTarget);
    }
    isAnimatingRef.current = true;
  }, [activeModule, tutorialStep, neurotransmitter]);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const stopAnimation = () => {
      isAnimatingRef.current = false;
    };
    ctrl.addEventListener('start', stopAnimation);
    return () => {
      ctrl.removeEventListener('start', stopAnimation);
    };
  }, [controlsRef]);

  useFrame((_, delta) => {
    if (!isAnimatingRef.current) return;
    const ctrl = controlsRef.current;
    const lerpAlpha = Math.min(1, delta * 4.5);
    camera.position.lerp(desiredPos.current, lerpAlpha);
    if (ctrl) {
      ctrl.target.lerp(desiredTarget.current, lerpAlpha);
      ctrl.update();
    }
    if (
      camera.position.distanceTo(desiredPos.current) < 0.04 &&
      (!ctrl || ctrl.target.distanceTo(desiredTarget.current) < 0.04)
    ) {
      isAnimatingRef.current = false;
    }
  });

  return null;
}

export function SceneCanvas() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const activeModule = useSimStore((s) => s.activeModule);
  const atlasSubMode = useSimStore((s) => s.atlasSubMode);
  // Skip EffectComposer + Bloom in Atlas Regions mode (no HDR bloom needed, 2-3x higher FPS & sharper native AA)
  const useBloom = !(activeModule === 'atlas' && atlasSubMode === 'regions');

  return (
    <div className="absolute inset-0 z-0 isolate h-full w-full">
      <Canvas
        dpr={activeModule === 'atlas' ? [1, 1.25] : [1, 1.5]}
        camera={{ position: [...initialLesson.cameraPos], fov: 44, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onPointerMissed={() => useSimStore.getState().selectEntity(null)}
      >
        <color attach="background" args={['#050810']} />
        <fog attach="fog" args={['#050810', 14, 34]} />

        <ambientLight intensity={0.48} />
        <directionalLight position={[6, 10, 8]} intensity={1.0} color="#e0f2fe" />
        <pointLight position={[-5, 3, 4]} intensity={0.55} color="#0284c7" />
        <pointLight position={[5, 3, 4]} intensity={0.55} color="#059669" />

        <Grid
          position={[0, -1.35, 0]}
          args={[32, 32]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#1e293b"
          sectionSize={2.5}
          sectionThickness={1}
          sectionColor="#0f3d5e"
          fadeDistance={24}
          fadeStrength={1.5}
          side={FrontSide}
          infiniteGrid
        />

        {activeModule === 'atlas' ? (
          <Suspense fallback={null}>
            <BrainAtlasScene />
          </Suspense>
        ) : activeModule === 'bbb' ? (
          <BloodBrainBarrierScene />
        ) : (
          <TwoNeuronSynapse />
        )}

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.06}
          minDistance={2.2}
          maxDistance={22}
          minPolarAngle={0.08}
          maxPolarAngle={Math.PI - 0.08}
          target={[...initialLesson.cameraTarget]}
        />

        <CameraRig controlsRef={controlsRef} />

        {useBloom && (
          <EffectComposer multisampling={0}>
            <Bloom
              mipmapBlur
              resolutionScale={0.5}
              luminanceThreshold={1.0}
              intensity={0.78}
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
