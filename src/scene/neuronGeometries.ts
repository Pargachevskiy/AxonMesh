import {
  CatmullRomCurve3,
  LatheGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

/**
 * Generates an organic flask-shaped presynaptic axon terminal (bouton)
 * with a flattened active zone facing +X (toward the synaptic cleft).
 * Oriented along +Y in local space (rotate Z = -PI/2 to point +X).
 */
export function createBoutonGeometry(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.085, -0.58), // axon neck entry
    new Vector2(0.11, -0.46),
    new Vector2(0.22, -0.32),
    new Vector2(0.35, -0.14),
    new Vector2(0.42, 0.04),  // widest bulb
    new Vector2(0.41, 0.2),
    new Vector2(0.35, 0.31),  // active zone shoulder
    new Vector2(0.26, 0.35),  // flattened active zone face
    new Vector2(0.01, 0.36),
  ];
  return new LatheGeometry(pts, 32);
}

/**
 * Generates a realistic mushroom-shaped postsynaptic dendritic spine
 * (narrow spine neck expanding into a broad head with a flat PSD membrane).
 * Oriented along +Y in local space (rotate Z = +PI/2 so flat face looks -X toward cleft).
 */
export function createMushroomSpineGeometry(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.078, -0.6), // dendrite neck
    new Vector2(0.095, -0.42),
    new Vector2(0.16, -0.26),
    new Vector2(0.32, -0.1),
    new Vector2(0.42, 0.08),  // broad mushroom head
    new Vector2(0.43, 0.22),
    new Vector2(0.36, 0.32),  // PSD rim
    new Vector2(0.27, 0.36),  // flat postsynaptic membrane
    new Vector2(0.01, 0.37),
  ];
  return new LatheGeometry(pts, 32);
}

/**
 * Generates a sculpted myelin sheath sleeve with physiological paranodal tapering
 * at both ends (narrowing cleanly toward the Nodes of Ranvier).
 */
export function createMyelinSheathGeometry(
  outerRadius = 0.175,
  halfLength = 0.27,
): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.09, -halfLength),
    new Vector2(0.135, -halfLength * 0.86),
    new Vector2(outerRadius, -halfLength * 0.65),
    new Vector2(outerRadius * 1.04, 0),
    new Vector2(outerRadius, halfLength * 0.65),
    new Vector2(0.135, halfLength * 0.86),
    new Vector2(0.09, halfLength),
  ];
  return new LatheGeometry(pts, 24);
}

/**
 * Generates two-level branching dendritic arbors (primary trunks + thinner secondary twigs)
 * radiating organically from a soma.
 */
export function createDendriticArborGeometries(
  origin: [number, number, number],
  direction: -1 | 1,
): { primary: TubeGeometry[]; secondary: TubeGeometry[] } {
  const [ox, oy, oz] = origin;
  const primarySpecs: [number, number, number][] = [
    [ox + direction * 1.15, oy + 0.84, oz + 0.34],
    [ox + direction * 1.28, oy + 0.32, oz - 0.62],
    [ox + direction * 1.32, oy - 0.18, oz + 0.54],
    [ox + direction * 1.12, oy - 0.78, oz - 0.24],
    [ox + direction * 0.92, oy + 0.96, oz - 0.42],
  ];

  const primary: TubeGeometry[] = [];
  const secondary: TubeGeometry[] = [];

  for (const [tx, ty, tz] of primarySpecs) {
    const start = new Vector3(ox, oy, oz);
    const mid = new Vector3(
      (ox + tx) * 0.5,
      (oy + ty) * 0.5 + (ty > oy ? 0.14 : -0.14),
      (oz + tz) * 0.5,
    );
    const end = new Vector3(tx, ty, tz);
    const curve = new CatmullRomCurve3([start, mid, end]);
    primary.push(new TubeGeometry(curve, 16, 0.044, 10, false));

    // Fork 2 finer secondary twigs from each primary dendrite
    const forkOrigin = curve.getPoint(0.68);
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
    secondary.push(
      new TubeGeometry(
        new CatmullRomCurve3([
          forkOrigin,
          forkOrigin.clone().lerp(twigAEnd, 0.5).add(new Vector3(0, 0.06, 0)),
          twigAEnd,
        ]),
        10,
        0.024,
        8,
        false,
      ),
    );
    secondary.push(
      new TubeGeometry(
        new CatmullRomCurve3([
          forkOrigin,
          forkOrigin.clone().lerp(twigBEnd, 0.5).add(new Vector3(0, -0.05, 0)),
          twigBEnd,
        ]),
        10,
        0.022,
        8,
        false,
      ),
    );
  }

  return { primary, secondary };
}
