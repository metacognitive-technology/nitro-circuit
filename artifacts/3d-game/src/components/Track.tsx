import * as THREE from "three";
import { useMemo } from "react";
import type { TrackConfig } from "@/lib/trackGenerator";
import { TRACK_WIDTH } from "@/lib/trackGenerator";

const SEGMENTS = 200;

function buildTrackGeometry(curve: THREE.CatmullRomCurve3) {
  const geo = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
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

    if (i < SEGMENTS) {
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
}

function buildBarrierGeometry(curve: THREE.CatmullRomCurve3) {
  const geo = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  const normals: number[] = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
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

  for (let i = 0; i < SEGMENTS; i++) {
    const b = i * 4;
    indices.push(b, b + 1, b + 4, b + 1, b + 5, b + 4);
    indices.push(b + 2, b + 3, b + 6, b + 3, b + 7, b + 6);
  }

  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function TrackSegments({ trackConfig }: { trackConfig: TrackConfig }) {
  const { curve } = trackConfig;
  const geometry = useMemo(() => buildTrackGeometry(curve), [curve]);
  const barrierGeo = useMemo(() => buildBarrierGeometry(curve), [curve]);

  return (
    <>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial color="#444455" roughness={0.9} metalness={0.1} />
      </mesh>
      <mesh geometry={barrierGeo}>
        <meshStandardMaterial color="#cc2222" roughness={0.7} />
      </mesh>
      {/* Dashed center line */}
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#ffffff" transparent opacity={0.05} roughness={1} />
      </mesh>
    </>
  );
}

function FinishLine({ trackConfig }: { trackConfig: TrackConfig }) {
  const { finishLine } = trackConfig;
  const yaw = Math.atan2(finishLine.normal.x, finishLine.normal.z);

  return (
    <group position={finishLine.center} rotation={[0, yaw, 0]}>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[(i - 3.5) * 1.75, 0.02, 0]}>
          <boxGeometry args={[0.87, 0.04, 2.5]} />
          <meshStandardMaterial color={i % 2 === 0 ? "#ffffff" : "#111111"} />
        </mesh>
      ))}
      {/* Finish banner poles */}
      <mesh position={[-7, 3, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 6, 8]} />
        <meshStandardMaterial color="#888888" metalness={0.8} />
      </mesh>
      <mesh position={[7, 3, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 6, 8]} />
        <meshStandardMaterial color="#888888" metalness={0.8} />
      </mesh>
      <mesh position={[0, 6.1, 0]}>
        <boxGeometry args={[14.4, 0.3, 0.3]} />
        <meshStandardMaterial color="#888888" metalness={0.8} />
      </mesh>
      {/* Checkered banner */}
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[-6 + i * 2, 5.5 + (i % 2 === 0 ? 0 : 0.5), -0.2]}>
          <boxGeometry args={[2, 1, 0.05]} />
          <meshStandardMaterial color={i % 2 === 0 ? "#ffffff" : "#000000"} />
        </mesh>
      ))}
    </group>
  );
}

function BoostPads({ trackConfig, activePads }: { trackConfig: TrackConfig; activePads: boolean[] }) {
  const { boostPads } = trackConfig;
  return (
    <>
      {boostPads.map((pad, i) => (
        <group key={i} position={pad.position} rotation={[0, pad.rotation, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3, 0.15, TRACK_WIDTH * 0.7]} />
            <meshStandardMaterial
              color={activePads[i] ? "#ffee00" : "#886600"}
              emissive={activePads[i] ? "#ffee00" : "#000000"}
              emissiveIntensity={activePads[i] ? 0.5 : 0}
              roughness={0.3}
              metalness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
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
      <planeGeometry args={[500, 500]} />
      <meshStandardMaterial color="#1a3a1a" roughness={1} />
    </mesh>
  );
}

interface TreeData {
  pos: [number, number, number];
  scale: number;
  variety: number;
}

interface BuildingData {
  pos: [number, number, number];
  w: number;
  h: number;
  d: number;
  color: string;
  windowColor: string;
}

function Decorations({ seed }: { seed: number }) {
  const { trees, buildings } = useMemo(() => {
    // Seeded random
    let s = seed ^ 0xdeadbeef;
    const rand = () => {
      s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0;
      return (s >>> 0) / 4294967296;
    };

    // --- TREES ---
    const trees: TreeData[] = [];
    // Ring 1: tight around track (80-110 units out)
    for (let i = 0; i < 50; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 85 + rand() * 30;
      trees.push({
        pos: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius],
        scale: 0.7 + rand() * 0.8,
        variety: Math.floor(rand() * 3),
      });
    }
    // Ring 2: further out (130-180 units)
    for (let i = 0; i < 40; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 130 + rand() * 50;
      trees.push({
        pos: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius],
        scale: 0.9 + rand() * 1.2,
        variety: Math.floor(rand() * 3),
      });
    }
    // Clusters
    const clusterCenters = [
      [100, 0, 100], [-100, 0, 100], [100, 0, -100], [-100, 0, -100],
      [0, 0, 130], [0, 0, -130],
    ] as [number, number, number][];
    for (const center of clusterCenters) {
      for (let j = 0; j < 8; j++) {
        const r = rand() * 18;
        const a = rand() * Math.PI * 2;
        trees.push({
          pos: [center[0] + Math.cos(a) * r, 0, center[2] + Math.sin(a) * r],
          scale: 0.6 + rand() * 1.4,
          variety: Math.floor(rand() * 3),
        });
      }
    }

    // --- BUILDINGS ---
    const BUILDING_COLORS = [
      "#555566", "#445566", "#556655", "#665555",
      "#334455", "#554433", "#446677", "#667744",
    ];
    const WINDOW_COLORS = ["#ffffcc", "#ccddff", "#ffeeaa", "#aaccff"];
    const buildings: BuildingData[] = [];
    const buildingRing = [
      [120, 0, 0], [-120, 0, 0], [0, 0, 120], [0, 0, -120],
      [90, 0, 90], [-90, 0, 90], [90, 0, -90], [-90, 0, -90],
      [140, 0, 60], [-140, 0, 60], [140, 0, -60], [-140, 0, -60],
      [60, 0, 140], [-60, 0, 140], [60, 0, -140], [-60, 0, -140],
      [160, 0, 0], [-160, 0, 0], [0, 0, 160], [0, 0, -160],
    ] as [number, number, number][];

    for (const center of buildingRing) {
      const count = 2 + Math.floor(rand() * 3);
      for (let j = 0; j < count; j++) {
        const spread = rand() * 22 - 11;
        const spread2 = rand() * 22 - 11;
        const w = 5 + rand() * 8;
        const d = 5 + rand() * 8;
        const h = 8 + rand() * 28;
        buildings.push({
          pos: [center[0] + spread, h / 2, center[2] + spread2],
          w, h, d,
          color: BUILDING_COLORS[Math.floor(rand() * BUILDING_COLORS.length)],
          windowColor: WINDOW_COLORS[Math.floor(rand() * WINDOW_COLORS.length)],
        });
      }
    }

    return { trees, buildings };
  }, [seed]);

  return (
    <>
      {/* Trees */}
      {trees.map(({ pos, scale, variety }, i) => (
        <group key={`tree-${i}`} position={pos} scale={scale}>
          {/* Trunk */}
          <mesh position={[0, 2, 0]} castShadow>
            <cylinderGeometry args={[0.3 + variety * 0.1, 0.4 + variety * 0.1, 4, 7]} />
            <meshStandardMaterial color={variety === 2 ? "#4a2a0a" : "#5a3a1a"} roughness={1} />
          </mesh>
          {/* Foliage */}
          {variety === 0 && (
            <>
              <mesh position={[0, 7, 0]} castShadow>
                <coneGeometry args={[2.8, 5.5, 7]} />
                <meshStandardMaterial color="#1a5a1a" roughness={0.9} />
              </mesh>
              <mesh position={[0, 5.5, 0]} castShadow>
                <coneGeometry args={[2, 3, 7]} />
                <meshStandardMaterial color="#1a6a1a" roughness={0.9} />
              </mesh>
            </>
          )}
          {variety === 1 && (
            <>
              <mesh position={[0, 6.5, 0]} castShadow>
                <sphereGeometry args={[3, 8, 8]} />
                <meshStandardMaterial color="#2a6a2a" roughness={0.9} />
              </mesh>
              <mesh position={[0.5, 5.5, 0.5]} castShadow>
                <sphereGeometry args={[2, 7, 7]} />
                <meshStandardMaterial color="#226022" roughness={0.9} />
              </mesh>
            </>
          )}
          {variety === 2 && (
            <>
              <mesh position={[0, 7, 0]} castShadow>
                <coneGeometry args={[3.5, 7, 6]} />
                <meshStandardMaterial color="#3a7a2a" roughness={0.9} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Buildings */}
      {buildings.map(({ pos, w, h, d, color, windowColor }, i) => (
        <group key={`building-${i}`} position={pos}>
          {/* Main building body */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={color} roughness={0.8} metalness={0.1} />
          </mesh>
          {/* Window rows - front face */}
          {Array.from({ length: Math.floor(h / 4) }).map((_, row) =>
            Array.from({ length: Math.floor(w / 3) }).map((_, col) => (
              <mesh
                key={`w-${row}-${col}`}
                position={[
                  -w / 2 + 1.5 + col * 3,
                  -h / 2 + 2 + row * 4,
                  d / 2 + 0.05,
                ]}
              >
                <boxGeometry args={[1.2, 1.5, 0.1]} />
                <meshStandardMaterial
                  color={windowColor}
                  emissive={windowColor}
                  emissiveIntensity={0.4}
                  roughness={0.1}
                  metalness={0.3}
                />
              </mesh>
            ))
          )}
          {/* Rooftop detail */}
          <mesh position={[0, h / 2 + 0.5, 0]}>
            <boxGeometry args={[w * 0.6, 1, d * 0.6]} />
            <meshStandardMaterial color="#333344" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Streetlights around the track area */}
      {Array.from({ length: 16 }).map((_, i) => {
        const angle = (i / 16) * Math.PI * 2;
        const r = 72;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        return (
          <group key={`light-${i}`} position={[x, 0, z]}>
            <mesh position={[0, 4, 0]}>
              <cylinderGeometry args={[0.1, 0.15, 8, 6]} />
              <meshStandardMaterial color="#888899" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 8.2, 0]}>
              <sphereGeometry args={[0.4, 8, 8]} />
              <meshStandardMaterial
                color="#ffffdd"
                emissive="#ffffdd"
                emissiveIntensity={1.5}
              />
            </mesh>
            <pointLight position={[0, 8, 0]} intensity={6} distance={18} color="#ffffcc" />
          </group>
        );
      })}
    </>
  );
}

interface TrackProps {
  trackConfig: TrackConfig;
  activePads: boolean[];
  seed: number;
}

export default function Track({ trackConfig, activePads, seed }: TrackProps) {
  return (
    <>
      <Terrain />
      <TrackSegments trackConfig={trackConfig} />
      <FinishLine trackConfig={trackConfig} />
      <BoostPads trackConfig={trackConfig} activePads={activePads} />
      <Decorations seed={seed} />
    </>
  );
}
