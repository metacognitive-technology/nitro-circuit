import * as THREE from "three";
import { useMemo } from "react";

// Track waypoints - oval circuit with corners
export const TRACK_WAYPOINTS = [
  new THREE.Vector3(0, 0, -40),
  new THREE.Vector3(20, 0, -55),
  new THREE.Vector3(45, 0, -50),
  new THREE.Vector3(60, 0, -35),
  new THREE.Vector3(65, 0, -15),
  new THREE.Vector3(65, 0, 15),
  new THREE.Vector3(60, 0, 35),
  new THREE.Vector3(45, 0, 50),
  new THREE.Vector3(20, 0, 55),
  new THREE.Vector3(0, 0, 40),
  new THREE.Vector3(-20, 0, 55),
  new THREE.Vector3(-45, 0, 50),
  new THREE.Vector3(-60, 0, 35),
  new THREE.Vector3(-65, 0, 15),
  new THREE.Vector3(-65, 0, -15),
  new THREE.Vector3(-60, 0, -35),
  new THREE.Vector3(-45, 0, -50),
  new THREE.Vector3(-20, 0, -55),
];

export const TRACK_WIDTH = 14;
export const FINISH_LINE_Z = -40;
export const FINISH_LINE_X_RANGE: [number, number] = [-8, 8];

// Speed boost pad positions (on track)
export const BOOST_PADS = [
  { position: new THREE.Vector3(63, 0.05, 0), rotation: 0 },
  { position: new THREE.Vector3(-63, 0.05, 0), rotation: 0 },
  { position: new THREE.Vector3(0, 0.05, 52), rotation: Math.PI / 2 },
  { position: new THREE.Vector3(0, 0.05, -52), rotation: Math.PI / 2 },
];

function TrackSegments() {
  const curve = useMemo(() => {
    const pts = [...TRACK_WAYPOINTS, TRACK_WAYPOINTS[0]];
    return new THREE.CatmullRomCurve3(pts, true);
  }, []);

  const segments = 200;
  const trackPoints = useMemo(() => curve.getPoints(segments), [curve]);

  // Build track mesh using tube-like approach with quads
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];
    const uvs: number[] = [];
    const normals: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

      const left = point.clone().addScaledVector(right, -TRACK_WIDTH / 2);
      const right_ = point.clone().addScaledVector(right, TRACK_WIDTH / 2);

      vertices.push(left.x, 0.01, left.z);
      vertices.push(right_.x, 0.01, right_.z);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, t * 20, 1, t * 20);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }, [curve]);

  // Barriers
  const barrierGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];
    const normals: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const point = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

      const sides = [-1, 1];
      for (const side of sides) {
        const base = point.clone().addScaledVector(right, side * (TRACK_WIDTH / 2 + 0.5));
        vertices.push(base.x, 0, base.z);
        vertices.push(base.x, 1.5, base.z);
        normals.push(-side, 0, 0, -side, 0, 0);
      }
    }

    for (let i = 0; i < segments; i++) {
      const b = i * 4;
      // Left barrier
      indices.push(b, b + 1, b + 4, b + 1, b + 5, b + 4);
      // Right barrier
      indices.push(b + 2, b + 3, b + 6, b + 3, b + 7, b + 6);
    }

    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  }, [curve]);

  return (
    <>
      {/* Track surface */}
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial color="#444455" roughness={0.9} metalness={0.1} />
      </mesh>

      {/* Track barriers */}
      <mesh geometry={barrierGeo}>
        <meshStandardMaterial color="#cc2222" roughness={0.7} />
      </mesh>

      {/* Lane markings */}
      <mesh geometry={geometry}>
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.04}
          roughness={1}
        />
      </mesh>
    </>
  );
}

function FinishLine() {
  return (
    <group position={[0, 0.02, FINISH_LINE_Z]}>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[(i - 3.5) * 2, 0, 0]}>
          <boxGeometry args={[1, 0.04, 2]} />
          <meshStandardMaterial color={i % 2 === 0 ? "#ffffff" : "#000000"} />
        </mesh>
      ))}
    </group>
  );
}

function BoostPads({ activePads }: { activePads: boolean[] }) {
  return (
    <>
      {BOOST_PADS.map((pad, i) => (
        <group key={i} position={pad.position} rotation={[0, pad.rotation, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[6, 0.15, 2.5]} />
            <meshStandardMaterial
              color={activePads[i] ? "#ffee00" : "#886600"}
              emissive={activePads[i] ? "#ffee00" : "#000000"}
              emissiveIntensity={activePads[i] ? 0.6 : 0}
              roughness={0.3}
              metalness={0.4}
            />
          </mesh>
          {/* Arrow indicators */}
          <mesh position={[0, 0.15, 0]}>
            <coneGeometry args={[0.5, 1, 3]} />
            <meshStandardMaterial
              color="#ffee00"
              emissive="#ffee00"
              emissiveIntensity={activePads[i] ? 1 : 0.1}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Terrain() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
      <planeGeometry args={[300, 300]} />
      <meshStandardMaterial color="#1a3a1a" roughness={1} />
    </mesh>
  );
}

function Decorations() {
  const treePositions = useMemo(() => [
    [-85, 0, -60], [-80, 0, 0], [-85, 0, 60],
    [85, 0, -60], [80, 0, 0], [85, 0, 60],
    [0, 0, -80], [30, 0, -80], [-30, 0, -80],
    [0, 0, 80], [30, 0, 80], [-30, 0, 80],
  ] as [number, number, number][], []);

  return (
    <>
      {treePositions.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, 2, 0]} castShadow>
            <cylinderGeometry args={[0.4, 0.5, 4, 8]} />
            <meshStandardMaterial color="#5a3a1a" roughness={1} />
          </mesh>
          <mesh position={[0, 6, 0]} castShadow>
            <coneGeometry args={[2.5, 5, 8]} />
            <meshStandardMaterial color="#1a5a1a" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function Track({ activePads }: { activePads: boolean[] }) {
  return (
    <>
      <Terrain />
      <TrackSegments />
      <FinishLine />
      <BoostPads activePads={activePads} />
      <Decorations />
    </>
  );
}
