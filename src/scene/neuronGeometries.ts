import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Vector2,
  Vector3,
} from 'three';
import {
  createTessellatedLatheGeometry,
  tessellatePNTriangles,
} from './tessellation';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface TaperedTubeOptions {
  readonly tubularSegments?: number;
  readonly radialSegments?: number;
  readonly capStart?: boolean;
  readonly capEnd?: boolean;
  readonly capRings?: number;
  readonly pnSubdivisions?: number;
}

/**
 * Builds a single continuous, watertight, variable-radius lofted tube along a 3D curve
 * with integrated hemispherical end-caps (no separate sphere seams or hollow holes)
 * and optional curved PN-Triangles tessellation.
 */
export function createTaperedTubeGeometry(
  curve: CatmullRomCurve3,
  radiusFn: (t: number) => number,
  options: TaperedTubeOptions = {},
): BufferGeometry {
  const tubularSegments = options.tubularSegments ?? 36;
  const radialSegments = options.radialSegments ?? 18;
  const capStart = options.capStart ?? true;
  const capEnd = options.capEnd ?? true;
  const capRings = options.capRings ?? 5;
  const pnSubdivisions = options.pnSubdivisions ?? 1;

  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const rings: { center: Vector3; normal: Vector3; binormal: Vector3; radius: number }[] = [];

  const startPt = curve.getPointAt(0);
  const startTan = frames.tangents[0]!.clone().normalize();
  const startN = frames.normals[0]!;
  const startB = frames.binormals[0]!;
  const startR = Math.max(0.002, radiusFn(0));

  if (capStart) {
    for (let i = 0; i < capRings; i += 1) {
      // phi from PI/2 (pole) down to ~0 (equator)
      const phi = (Math.PI * 0.5) * (1 - i / capRings);
      const r = Math.max(0.0005, Math.cos(phi) * startR);
      const offset = Math.sin(phi) * startR;
      rings.push({
        center: startPt.clone().addScaledVector(startTan, -offset),
        normal: startN,
        binormal: startB,
        radius: r,
      });
    }
  }

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    rings.push({
      center: curve.getPointAt(t),
      normal: frames.normals[i]!,
      binormal: frames.binormals[i]!,
      radius: Math.max(0.002, radiusFn(t)),
    });
  }

  const endPt = curve.getPointAt(1);
  const endTan = frames.tangents[tubularSegments]!.clone().normalize();
  const endN = frames.normals[tubularSegments]!;
  const endB = frames.binormals[tubularSegments]!;
  const endR = Math.max(0.002, radiusFn(1));

  if (capEnd) {
    for (let i = 1; i <= capRings; i += 1) {
      const phi = (Math.PI * 0.5) * (i / capRings);
      const r = Math.max(0.0005, Math.cos(phi) * endR);
      const offset = Math.sin(phi) * endR;
      rings.push({
        center: endPt.clone().addScaledVector(endTan, offset),
        normal: endN,
        binormal: endB,
        radius: r,
      });
    }
  }

  const ringCount = rings.length;
  const cols = radialSegments + 1;
  const positions = new Float32Array(ringCount * cols * 3);
  const indices: number[] = [];

  let pIdx = 0;
  for (let r = 0; r < ringCount; r += 1) {
    const ring = rings[r]!;
    for (let c = 0; c <= radialSegments; c += 1) {
      const theta = (c / radialSegments) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const x =
        ring.center.x +
        ring.radius * (cosT * ring.normal.x + sinT * ring.binormal.x);
      const y =
        ring.center.y +
        ring.radius * (cosT * ring.normal.y + sinT * ring.binormal.y);
      const z =
        ring.center.z +
        ring.radius * (cosT * ring.normal.z + sinT * ring.binormal.z);

      positions[pIdx] = x;
      positions[pIdx + 1] = y;
      positions[pIdx + 2] = z;
      pIdx += 3;
    }
  }

  for (let r = 0; r < ringCount - 1; r += 1) {
    for (let c = 0; c < radialSegments; c += 1) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = r * cols + (c + 1);
      const e = (r + 1) * cols + (c + 1);

      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geom = new BufferGeometry();
  geom.setAttribute('position', new BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  if (pnSubdivisions > 1) {
    const tess = tessellatePNTriangles(geom, pnSubdivisions);
    geom.dispose();
    return tess;
  }

  return geom;
}

/**
 * Builds a sealed constant-radius tube with integrated smooth hemispherical end-caps.
 */
export function createCappedTubeGeometry(
  curve: CatmullRomCurve3,
  tubularSegments: number,
  radius: number,
  radialSegments: number,
): BufferGeometry {
  return createTaperedTubeGeometry(curve, () => radius, {
    tubularSegments,
    radialSegments,
    capStart: true,
    capEnd: true,
    capRings: Math.max(4, Math.round(radialSegments * 0.45)),
    pnSubdivisions: 1,
  });
}

/**
 * Generates an organic, C2-smooth, PN-triangle tessellated presynaptic axon terminal (bouton)
 * with a tangent-continuous neck at y = -0.58 (exact radius 0.085) matching Axon 1,
 * and a flattened active zone facing +Y in local space (rotate Z = -PI/2 to point +X).
 */
export function createBoutonGeometry(): BufferGeometry {
  const pts: Vector2[] = [
    new Vector2(0.085, -0.58), // exact flush match with Axon 1 (r = 0.085)
    new Vector2(0.085, -0.51), // zero-slope tangent lead-in
    new Vector2(0.105, -0.43),
    new Vector2(0.19, -0.31),
    new Vector2(0.32, -0.15),
    new Vector2(0.415, 0.03),  // widest bulb
    new Vector2(0.415, 0.19),
    new Vector2(0.355, 0.30),  // active zone shoulder
    new Vector2(0.25, 0.352),  // flattened active zone face
    new Vector2(0.002, 0.362),
  ];
  return createTessellatedLatheGeometry(pts, 30, 32, 2);
}

/**
 * Generates an organic, C2-smooth, PN-triangle tessellated mushroom-shaped postsynaptic
 * dendritic spine with a tangent-continuous neck at y = -0.60 (exact radius 0.078)
 * matching Dendrite 2, and a smooth broad PSD head facing +Y (rotate Z = +PI/2 for -X).
 */
export function createMushroomSpineGeometry(): BufferGeometry {
  const pts: Vector2[] = [
    new Vector2(0.078, -0.60), // exact flush match with Dendrite 2 (r = 0.078)
    new Vector2(0.078, -0.52), // zero-slope tangent lead-in
    new Vector2(0.092, -0.43),
    new Vector2(0.165, -0.27),
    new Vector2(0.31, -0.10),
    new Vector2(0.42, 0.08),   // broad mushroom head
    new Vector2(0.43, 0.22),
    new Vector2(0.365, 0.318), // PSD rim
    new Vector2(0.26, 0.362),  // flat postsynaptic membrane
    new Vector2(0.002, 0.372),
  ];
  return createTessellatedLatheGeometry(pts, 30, 32, 2);
}

/**
 * Generates a smooth, PN-triangle tessellated myelin sheath sleeve with physiological
 * paranodal tapering at both ends (narrowing cleanly toward the Nodes of Ranvier).
 */
export function createMyelinSheathGeometry(
  outerRadius = 0.175,
  halfLength = 0.27,
): BufferGeometry {
  const pts: Vector2[] = [
    new Vector2(0.086, -halfLength),
    new Vector2(0.125, -halfLength * 0.85),
    new Vector2(outerRadius, -halfLength * 0.58),
    new Vector2(outerRadius * 1.04, 0),
    new Vector2(outerRadius, halfLength * 0.58),
    new Vector2(0.125, halfLength * 0.85),
    new Vector2(0.086, halfLength),
  ];
  return createTessellatedLatheGeometry(pts, 20, 24, 2);
}

/**
 * Generates a single-mesh organic dendritic spine / side branch that smoothly flares
 * into the parent dendrite at its base (organic fillet) and swells into a rounded
 * bulbous spine head at the tip — zero sharp T-junctions and zero detached spheres.
 */
export function createOrganicSpineBranchGeometry(
  curve: CatmullRomCurve3,
  shaftRadius = 0.032,
  headRadius = 0.068,
): BufferGeometry {
  return createTaperedTubeGeometry(
    curve,
    (t) => {
      // Smooth root fillet flare into the parent dendrite (t in 0..0.22)
      const rootFlare = 1 + 0.85 * (1 - smoothstep(0, 0.22, t));
      // Gentle neck narrowing before the bulbous spine head (t in 0.62..0.82)
      const neckPinch = 1 - 0.14 * Math.sin(smoothstep(0.45, 0.8, t) * Math.PI);
      // Smooth organic expansion into mushroom spine head (t in 0.78..1.0)
      const headBlend = smoothstep(0.76, 0.96, t);
      const baseR = shaftRadius * rootFlare * neckPinch;
      return baseR + (headRadius - baseR) * headBlend;
    },
    {
      tubularSegments: 24,
      radialSegments: 14,
      capStart: false,
      capEnd: true,
      capRings: 6,
      pnSubdivisions: 2,
    },
  );
}

/**
 * Generates two-level organic branching dendritic arbors (primary trunks + thinner secondary twigs)
 * with smooth biological root fillets and natural tapering radiating from a soma.
 */
export function createDendriticArborGeometries(
  origin: [number, number, number],
  direction: -1 | 1,
): { primary: BufferGeometry[]; secondary: BufferGeometry[] } {
  const [ox, oy, oz] = origin;
  const primarySpecs: [number, number, number][] = [
    [ox + direction * 1.15, oy + 0.84, oz + 0.34],
    [ox + direction * 1.28, oy + 0.32, oz - 0.62],
    [ox + direction * 1.32, oy - 0.18, oz + 0.54],
    [ox + direction * 1.12, oy - 0.78, oz - 0.24],
    [ox + direction * 0.92, oy + 0.96, oz - 0.42],
  ];

  const primary: BufferGeometry[] = [];
  const secondary: BufferGeometry[] = [];

  for (const [tx, ty, tz] of primarySpecs) {
    const start = new Vector3(ox, oy, oz);
    const mid = new Vector3(
      (ox + tx) * 0.5,
      (oy + ty) * 0.5 + (ty > oy ? 0.14 : -0.14),
      (oz + tz) * 0.5,
    );
    const end = new Vector3(tx, ty, tz);
    const curve = new CatmullRomCurve3([start, mid, end]);

    // Primary dendrite: flares smoothly out of soma, tapers gently toward rounded tip
    primary.push(
      createTaperedTubeGeometry(
        curve,
        (t) => {
          const somaFlare = 1 + 0.9 * (1 - smoothstep(0, 0.25, t));
          const tipTaper = 1 - 0.42 * smoothstep(0.25, 1, t);
          return 0.044 * somaFlare * tipTaper;
        },
        {
          tubularSegments: 22,
          radialSegments: 12,
          capStart: false,
          capEnd: true,
          capRings: 5,
          pnSubdivisions: 1,
        },
      ),
    );

    // Fork 2 finer secondary twigs with smooth root fillets into the primary dendrite
    const forkOrigin = curve.getPointAt(0.68);
    const twigAEnd = new Vector3(
      tx + direction * 0.45,
      ty + 0.32,
      tz + 0.22,
    );
    const twigBEnd = new Vector3(
      tx + direction * 0.38,
      ty - 0.28,
      tz - 0.24,
    );
    const twigRadius = (base: number) => (t: number) => {
      const forkFlare = 1 + 0.55 * (1 - smoothstep(0, 0.24, t));
      const tipTaper = 1 - 0.45 * smoothstep(0.2, 1, t);
      return base * forkFlare * tipTaper;
    };

    secondary.push(
      createTaperedTubeGeometry(
        new CatmullRomCurve3([
          forkOrigin,
          forkOrigin.clone().lerp(twigAEnd, 0.5).add(new Vector3(0, 0.06, 0)),
          twigAEnd,
        ]),
        twigRadius(0.025),
        {
          tubularSegments: 14,
          radialSegments: 10,
          capStart: false,
          capEnd: true,
          capRings: 4,
          pnSubdivisions: 1,
        },
      ),
    );
    secondary.push(
      createTaperedTubeGeometry(
        new CatmullRomCurve3([
          forkOrigin,
          forkOrigin.clone().lerp(twigBEnd, 0.5).add(new Vector3(0, -0.05, 0)),
          twigBEnd,
        ]),
        twigRadius(0.023),
        {
          tubularSegments: 14,
          radialSegments: 10,
          capStart: false,
          capEnd: true,
          capRings: 4,
          pnSubdivisions: 1,
        },
      ),
    );
  }

  return { primary, secondary };
}
