import {
  BufferAttribute,
  BufferGeometry,
  LatheGeometry,
  SplineCurve,
  Vector2,
  Vector3,
} from 'three';

/**
 * Curved PN-Triangles (Point-Normal Triangles, Vlachos et al. 2001) surface tessellation.
 *
 * Subdivides every triangle of a BufferGeometry into `subdivisions^2` curved micro-triangles
 * evaluated on a cubic Bézier surface patch reconstructed from vertex positions and smooth
 * normals, plus quadratic Bézier normal interpolation. Eliminates polygonal faceting on
 * organic biological meshes while running once at build time (zero per-frame CPU overhead).
 */
export function tessellatePNTriangles(
  source: BufferGeometry,
  subdivisions = 2,
): BufferGeometry {
  const k = Math.max(1, Math.min(4, Math.floor(subdivisions)));
  if (k <= 1) {
    return source.clone();
  }

  // Work on a copy with guaranteed smooth vertex normals
  const geom = source.clone();
  if (!geom.getAttribute('normal')) {
    geom.computeVertexNormals();
  }

  const posAttr = geom.getAttribute('position');
  const normAttr = geom.getAttribute('normal');
  const indexAttr = geom.getIndex();

  const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;
  const subTrisPerTri = k * k;
  const totalVerts = triCount * subTrisPerTri * 3;

  const outPositions = new Float32Array(totalVerts * 3);
  const outNormals = new Float32Array(totalVerts * 3);

  // Reusable scratch vectors (zero allocations inside inner loop)
  const p1 = new Vector3();
  const p2 = new Vector3();
  const p3 = new Vector3();
  const n1 = new Vector3();
  const n2 = new Vector3();
  const n3 = new Vector3();

  // Cubic Bézier surface control points (10 per triangle)
  const b210 = new Vector3();
  const b120 = new Vector3();
  const b021 = new Vector3();
  const b012 = new Vector3();
  const b102 = new Vector3();
  const b201 = new Vector3();
  const b111 = new Vector3();
  const tmpE = new Vector3();
  const tmpV = new Vector3();
  const tmpDiff = new Vector3();

  // Quadratic Bézier normal control points (6 per triangle)
  const n110 = new Vector3();
  const n011 = new Vector3();
  const n101 = new Vector3();

  // Grid of evaluated points/normals for one triangle: (k+1)*(k+2)/2 samples
  const rowStride = k + 1;
  const gridP: Vector3[] = Array.from({ length: rowStride * rowStride }, () => new Vector3());
  const gridN: Vector3[] = Array.from({ length: rowStride * rowStride }, () => new Vector3());

  const projectEdgePoint = (
    out: Vector3,
    pa: Vector3,
    pb: Vector3,
    na: Vector3,
  ) => {
    tmpDiff.subVectors(pb, pa);
    const w = tmpDiff.dot(na);
    out.set(
      (2 * pa.x + pb.x - w * na.x) / 3,
      (2 * pa.y + pb.y - w * na.y) / 3,
      (2 * pa.z + pb.z - w * na.z) / 3,
    );
  };

  const computeMidNormal = (
    out: Vector3,
    pa: Vector3,
    pb: Vector3,
    na: Vector3,
    nb: Vector3,
  ) => {
    tmpDiff.subVectors(pb, pa);
    const lenSq = tmpDiff.lengthSq();
    out.addVectors(na, nb);
    if (lenSq > 1e-10) {
      const v = (2 * tmpDiff.dot(out)) / lenSq;
      out.addScaledVector(tmpDiff, -v);
    }
    if (out.lengthSq() > 1e-10) {
      out.normalize();
    } else {
      out.copy(na);
    }
  };

  let outOffset = 0;

  const emitVertex = (p: Vector3, n: Vector3) => {
    outPositions[outOffset] = p.x;
    outPositions[outOffset + 1] = p.y;
    outPositions[outOffset + 2] = p.z;
    outNormals[outOffset] = n.x;
    outNormals[outOffset + 1] = n.y;
    outNormals[outOffset + 2] = n.z;
    outOffset += 3;
  };

  for (let t = 0; t < triCount; t += 1) {
    const i1 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i3 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    p1.fromBufferAttribute(posAttr, i1);
    p2.fromBufferAttribute(posAttr, i2);
    p3.fromBufferAttribute(posAttr, i3);

    n1.fromBufferAttribute(normAttr, i1).normalize();
    n2.fromBufferAttribute(normAttr, i2).normalize();
    n3.fromBufferAttribute(normAttr, i3).normalize();

    // 6 tangent-plane edge control points
    projectEdgePoint(b210, p1, p2, n1);
    projectEdgePoint(b120, p2, p1, n2);
    projectEdgePoint(b021, p2, p3, n2);
    projectEdgePoint(b012, p3, p2, n3);
    projectEdgePoint(b102, p3, p1, n3);
    projectEdgePoint(b201, p1, p3, n1);

    // Center control point b111 = E + (E - V) / 2
    tmpE
      .copy(b210)
      .add(b120)
      .add(b021)
      .add(b012)
      .add(b102)
      .add(b201)
      .multiplyScalar(1 / 6);
    tmpV.copy(p1).add(p2).add(p3).multiplyScalar(1 / 3);
    b111.copy(tmpE).addScaledVector(tmpDiff.subVectors(tmpE, tmpV), 0.5);

    // Quadratic normal edge control points
    computeMidNormal(n110, p1, p2, n1, n2);
    computeMidNormal(n011, p2, p3, n2, n3);
    computeMidNormal(n101, p3, p1, n3, n1);

    // Evaluate cubic PN surface and quadratic normals on triangular barycentric grid
    for (let i = 0; i <= k; i += 1) {
      for (let j = 0; j <= k - i; j += 1) {
        const u = i / k;
        const v = j / k;
        const w = 1 - u - v;

        const u2 = u * u;
        const v2 = v * v;
        const w2 = w * w;
        const u3 = u2 * u;
        const v3 = v2 * v;
        const w3 = w2 * w;

        const idx = i * rowStride + j;
        const gp = gridP[idx]!;
        gp.set(0, 0, 0)
          .addScaledVector(p1, w3)
          .addScaledVector(p2, u3)
          .addScaledVector(p3, v3)
          .addScaledVector(b210, 3 * w2 * u)
          .addScaledVector(b120, 3 * w * u2)
          .addScaledVector(b201, 3 * w2 * v)
          .addScaledVector(b021, 3 * u2 * v)
          .addScaledVector(b102, 3 * w * v2)
          .addScaledVector(b012, 3 * u * v2)
          .addScaledVector(b111, 6 * w * u * v);

        const gn = gridN[idx]!;
        gn.set(0, 0, 0)
          .addScaledVector(n1, w2)
          .addScaledVector(n2, u2)
          .addScaledVector(n3, v2)
          .addScaledVector(n110, w * u)
          .addScaledVector(n011, u * v)
          .addScaledVector(n101, w * v);
        if (gn.lengthSq() > 1e-10) {
          gn.normalize();
        } else {
          gn.copy(n1);
        }
      }
    }

    // Stitch sub-triangles in consistent CCW winding
    for (let i = 0; i < k; i += 1) {
      for (let j = 0; j < k - i; j += 1) {
        const a = i * rowStride + j;
        const b = (i + 1) * rowStride + j;
        const c = i * rowStride + (j + 1);
        emitVertex(gridP[a]!, gridN[a]!);
        emitVertex(gridP[b]!, gridN[b]!);
        emitVertex(gridP[c]!, gridN[c]!);

        if (j + 1 < k - i) {
          const d = (i + 1) * rowStride + (j + 1);
          emitVertex(gridP[b]!, gridN[b]!);
          emitVertex(gridP[d]!, gridN[d]!);
          emitVertex(gridP[c]!, gridN[c]!);
        }
      }
    }
  }

  geom.dispose();

  const result = new BufferGeometry();
  result.setAttribute('position', new BufferAttribute(outPositions, 3));
  result.setAttribute('normal', new BufferAttribute(outNormals, 3));
  return result;
}

/**
 * Generates a C2-smooth, PN-triangle tessellated LatheGeometry from sparse 2D profile
 * control points by resampling through a SplineCurve first, then applying curved
 * PN-triangles tessellation. Eliminates all polygonal silhouette kinks.
 */
export function createTessellatedLatheGeometry(
  controlPoints: readonly Vector2[],
  profileSamples = 32,
  radialSegments = 36,
  pnSubdivisions = 2,
): BufferGeometry {
  const spline = new SplineCurve([...controlPoints]);
  const smoothPts = spline.getPoints(profileSamples).map((p) => {
    // Clamp radius >= 0 so lathe never inverts across the symmetry axis
    return new Vector2(Math.max(0.001, p.x), p.y);
  });
  const baseLathe = new LatheGeometry(smoothPts, radialSegments);
  baseLathe.computeVertexNormals();

  if (pnSubdivisions <= 1) {
    return baseLathe;
  }

  const tessellated = tessellatePNTriangles(baseLathe, pnSubdivisions);
  baseLathe.dispose();
  return tessellated;
}
