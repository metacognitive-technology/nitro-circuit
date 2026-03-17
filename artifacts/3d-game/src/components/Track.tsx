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

function buildEdgeMarkings(curve: THREE.CatmullRomCurve3) {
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

    const edgeW = 1.0;
    const halfTrack = TRACK_WIDTH / 2;

    // Left edge strip
    const ll = point.clone().addScaledVector(right, -halfTrack);
    const lr = point.clone().addScaledVector(right, -halfTrack + edgeW);
    // Right edge strip
    const rl = point.clone().addScaledVector(right, halfTrack - edgeW);
    const rr = point.clone().addScaledVector(right, halfTrack);

    vertices.push(ll.x, 0.02, ll.z);
    vertices.push(lr.x, 0.02, lr.z);
    vertices.push(rl.x, 0.02, rl.z);
    vertices.push(rr.x, 0.02, rr.z);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);

    if (i < SEGMENTS) {
      const b = i * 4;
      indices.push(b, b + 1, b + 4, b + 1, b + 5, b + 4);
      indices.push(b + 2, b + 3, b + 6, b + 3, b + 7, b + 6);
    }
  }

  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function TrackSegments({ trackConfig }: { trackConfig: TrackConfig }) {
  const { curve } = trackConfig;
  const geometry = useMemo(() => buildTrackGeometry(curve), [curve]);
  const edgeGeo = useMemo(() => buildEdgeMarkings(curve), [curve]);

  return (
    <>
      {/* Track surface */}
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial color="#3a3a4a" roughness={0.95} metalness={0.05} />
      </mesh>
      {/* Red/white rumble strips */}
      <mesh geometry={edgeGeo}>
        <meshStandardMaterial color="#cc2222" roughness={0.8} />
      </mesh>
    </>
  );
}

function FinishLine({ trackConfig }: { trackConfig: TrackConfig }) {
  const { finishLine } = trackConfig;
  const yaw = Math.atan2(finishLine.normal.x, finishLine.normal.z);

  return (
    <group position={finishLine.center} rotation={[0, yaw, 0]}>
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={i} position={[(i - 7.5) * 1.75, 0.02, 0]}>
          <boxGeometry args={[0.87, 0.04, 2.5]} />
          <meshStandardMaterial color={i % 2 === 0 ? "#ffffff" : "#111111"} />
        </mesh>
      ))}
      {/* Finish banner poles */}
      <mesh position={[-15, 3, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 6, 8]} />
        <meshStandardMaterial color="#888888" metalness={0.8} />
      </mesh>
      <mesh position={[15, 3, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 6, 8]} />
        <meshStandardMaterial color="#888888" metalness={0.8} />
      </mesh>
      <mesh position={[0, 6.1, 0]}>
        <boxGeometry args={[30.6, 0.4, 0.4]} />
        <meshStandardMaterial color="#888888" metalness={0.8} />
      </mesh>
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh key={i} position={[-13 + i * 2, 5.5 + (i % 2 === 0 ? 0 : 0.5), -0.2]}>
          <boxGeometry args={[2, 1, 0.05]} />
          <meshStandardMaterial color={i % 2 === 0 ? "#ffffff" : "#000000"} />
        </mesh>
      ))}
    </group>
  );
}

function BoostPads({ trackConfig, activePads }: { trackConfig: TrackConfig; activePads: boolean[] }) {
  return (
    <>
      {trackConfig.boostPads.map((pad, i) => (
        <group key={i} position={pad.position} rotation={[0, pad.rotation, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3, 0.12, TRACK_WIDTH * 0.65]} />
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
              emissiveIntensity={activePads[i] ? 1 : 0.15}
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
      <planeGeometry args={[5000, 5000]} />
      <meshStandardMaterial color="#1a3a1a" roughness={1} />
    </mesh>
  );
}

interface TreeData { pos: [number, number, number]; scale: number; variety: number }
interface BuildingData { pos: [number, number, number]; w: number; h: number; d: number; color: string; windowColor: string }

function Decorations({ seed }: { seed: number }) {
  const { trees, buildings } = useMemo(() => {
    let s = seed ^ 0xdeadbeef;
    const rand = () => {
      s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0;
      return (s >>> 0) / 4294967296;
    };

    const trees: TreeData[] = [];
    for (let i = 0; i < 100; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 680 + rand() * 280;
      trees.push({ pos: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius], scale: 0.7 + rand() * 0.9, variety: Math.floor(rand() * 3) });
    }
    for (let i = 0; i < 90; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 1080 + rand() * 440;
      trees.push({ pos: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius], scale: 0.9 + rand() * 1.3, variety: Math.floor(rand() * 3) });
    }
    const clusters: [number, number, number][] = [[800,0,800],[-800,0,800],[800,0,-800],[-800,0,-800],[0,0,1040],[0,0,-1040],[1040,0,0],[-1040,0,0]];
    for (const c of clusters) {
      for (let j = 0; j < 9; j++) {
        const r = rand() * 144; const a = rand() * Math.PI * 2;
        trees.push({ pos: [c[0]+Math.cos(a)*r,0,c[2]+Math.sin(a)*r], scale: 0.6+rand()*1.4, variety: Math.floor(rand()*3) });
      }
    }

    const BCOLORS = ["#555566","#445566","#556655","#665555","#334455","#554433","#446677","#667744","#4a4a5a","#5a4a4a"];
    const WCOLORS = ["#ffffcc","#ccddff","#ffeeaa","#aaccff","#ffddaa"];
    const buildings: BuildingData[] = [];
    const bRing: [number,number,number][] = [[960,0,0],[-960,0,0],[0,0,960],[0,0,-960],[720,0,720],[-720,0,720],[720,0,-720],[-720,0,-720],[1120,0,480],[-1120,0,480],[1120,0,-480],[-1120,0,-480],[480,0,1120],[-480,0,1120],[480,0,-1120],[-480,0,-1120],[1320,0,0],[-1320,0,0],[0,0,1320],[0,0,-1320],[960,0,960],[-960,0,960]];
    for (const c of bRing) {
      const cnt = 2 + Math.floor(rand() * 3);
      for (let j = 0; j < cnt; j++) {
        const sp = rand()*24-12; const sp2 = rand()*24-12;
        const w = 5+rand()*9; const d = 5+rand()*9; const h = 8+rand()*32;
        buildings.push({ pos:[c[0]+sp,h/2,c[2]+sp2], w,h,d, color:BCOLORS[Math.floor(rand()*BCOLORS.length)], windowColor:WCOLORS[Math.floor(rand()*WCOLORS.length)] });
      }
    }
    return { trees, buildings };
  }, [seed]);

  return (
    <>
      {trees.map(({ pos, scale, variety }, i) => (
        <group key={`t${i}`} position={pos} scale={scale}>
          <mesh position={[0, 2, 0]} castShadow>
            <cylinderGeometry args={[0.3+variety*0.1, 0.4+variety*0.1, 4, 7]} />
            <meshStandardMaterial color={variety===2?"#4a2a0a":"#5a3a1a"} roughness={1} />
          </mesh>
          {variety===0&&<><mesh position={[0,7,0]} castShadow><coneGeometry args={[2.8,5.5,7]}/><meshStandardMaterial color="#1a5a1a" roughness={0.9}/></mesh><mesh position={[0,5.5,0]} castShadow><coneGeometry args={[2,3,7]}/><meshStandardMaterial color="#1a6a1a" roughness={0.9}/></mesh></>}
          {variety===1&&<><mesh position={[0,6.5,0]} castShadow><sphereGeometry args={[3,8,8]}/><meshStandardMaterial color="#2a6a2a" roughness={0.9}/></mesh><mesh position={[0.5,5.5,0.5]} castShadow><sphereGeometry args={[2,7,7]}/><meshStandardMaterial color="#226022" roughness={0.9}/></mesh></>}
          {variety===2&&<mesh position={[0,7,0]} castShadow><coneGeometry args={[3.5,7,6]}/><meshStandardMaterial color="#3a7a2a" roughness={0.9}/></mesh>}
        </group>
      ))}

      {buildings.map(({ pos, w, h, d, color, windowColor }, i) => (
        <group key={`b${i}`} position={pos}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w,h,d]} />
            <meshStandardMaterial color={color} roughness={0.8} metalness={0.1} />
          </mesh>
          {Array.from({length:Math.floor(h/4)}).map((_,row)=>
            Array.from({length:Math.floor(w/3)}).map((_,col)=>(
              <mesh key={`${row}-${col}`} position={[-w/2+1.5+col*3,-h/2+2+row*4,d/2+0.05]}>
                <boxGeometry args={[1.2,1.5,0.1]}/>
                <meshStandardMaterial color={windowColor} emissive={windowColor} emissiveIntensity={0.4} roughness={0.1} metalness={0.3}/>
              </mesh>
            ))
          )}
          <mesh position={[0,h/2+0.5,0]}><boxGeometry args={[w*0.6,1,d*0.6]}/><meshStandardMaterial color="#333344" roughness={0.9}/></mesh>
        </group>
      ))}

      {Array.from({length:32}).map((_,i)=>{
        const angle=(i/32)*Math.PI*2; const r=580;
        return (
          <group key={`sl${i}`} position={[Math.cos(angle)*r,0,Math.sin(angle)*r]}>
            <mesh position={[0,4,0]}><cylinderGeometry args={[0.1,0.15,8,6]}/><meshStandardMaterial color="#888899" metalness={0.7} roughness={0.3}/></mesh>
            <mesh position={[0,8.2,0]}><sphereGeometry args={[0.4,8,8]}/><meshStandardMaterial color="#ffffdd" emissive="#ffffdd" emissiveIntensity={1.5}/></mesh>
            <pointLight position={[0,8,0]} intensity={6} distance={18} color="#ffffcc"/>
          </group>
        );
      })}
    </>
  );
}

// ── Pit Stop ─────────────────────────────────────────────────────────────────
// A pit lane complex positioned to the right of the start/finish line.
// Player 1 stall = yellow, Player 2 stall = blue.

const PLAYER_COLORS = ["#f6c90e", "#4488ff"];

function PitStop({ trackConfig }: { trackConfig: TrackConfig }) {
  const { finishLine } = trackConfig;

  // forward direction of travel, side = right of track (same as track geometry)
  const fwd = finishLine.normal.clone().normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(fwd, up).normalize(); // right of track

  // Pit complex rotated so local +Z = fwd, local +X = side
  const yaw = Math.atan2(fwd.x, fwd.z);

  // Reference center: finish line, shifted to right side of track
  // In local (group) space everything is axis-aligned.
  // Local X: across track (positive = right / inward into pit area)
  // Local Z: along track (negative = before finish, positive = after)

  const pitLaneStart = -60;   // Z: pit lane starts 60u before finish
  const pitLaneEnd   = 15;    // Z: pit lane ends 15u after finish
  const pitLaneLen   = pitLaneEnd - pitLaneStart;

  const halfTrack   = TRACK_WIDTH / 2;   // = 14
  const wallX       = halfTrack + 0.5;   // pit wall inner edge, right side
  const laneWidth   = 14;                // width of pit lane
  const buildingX   = wallX + laneWidth; // front face of building
  const buildingD   = 14;                // building depth (away from track)
  const roofH       = 6.5;              // top of garage roof
  const boxLen      = pitLaneLen / 2;    // each pit box along Z

  const geoMemo = useMemo(() => {
    // Pit lane asphalt surface
    const lane = new THREE.PlaneGeometry(laneWidth, pitLaneLen);
    lane.rotateX(-Math.PI / 2);
    lane.translate(wallX + laneWidth / 2, 0.03, pitLaneStart + pitLaneLen / 2);
    return lane;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Position group at the finish line center
  const groupPos: [number, number, number] = [
    finishLine.center.x,
    finishLine.center.y,
    finishLine.center.z,
  ];

  return (
    <group position={groupPos} rotation={[0, yaw, 0]}>

      {/* ── Pit lane asphalt ── */}
      <mesh geometry={geoMemo} receiveShadow>
        <meshStandardMaterial color="#2a2a35" roughness={0.9} />
      </mesh>

      {/* ── Pit wall (concrete barrier) ── */}
      <mesh position={[wallX, 0.8, pitLaneStart + pitLaneLen / 2]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 1.6, pitLaneLen]} />
        <meshStandardMaterial color="#c8c8c8" roughness={0.85} />
      </mesh>

      {/* ── Main building back wall ── */}
      <mesh position={[buildingX + buildingD, roofH / 2, pitLaneStart + pitLaneLen / 2]} castShadow receiveShadow>
        <boxGeometry args={[0.6, roofH, pitLaneLen + 2]} />
        <meshStandardMaterial color="#e8e0d8" roughness={0.8} />
      </mesh>

      {/* ── Roof ── */}
      <mesh position={[buildingX + buildingD / 2, roofH, pitLaneStart + pitLaneLen / 2]} receiveShadow>
        <boxGeometry args={[buildingD, 0.5, pitLaneLen + 2]} />
        <meshStandardMaterial color="#556677" roughness={0.7} metalness={0.2} />
      </mesh>

      {/* ── Canopy (overhang toward track) ── */}
      <mesh position={[buildingX - 4, roofH - 0.3, pitLaneStart + pitLaneLen / 2]}>
        <boxGeometry args={[8, 0.3, pitLaneLen + 2]} />
        <meshStandardMaterial color="#445566" roughness={0.6} metalness={0.3} />
      </mesh>
      {/* Canopy pillars */}
      {[pitLaneStart + 5, pitLaneStart + pitLaneLen / 2, pitLaneEnd - 5].map((z, i) => (
        <mesh key={i} position={[buildingX - 0.3, roofH / 2 - 0.5, z]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, roofH - 1, 8]} />
          <meshStandardMaterial color="#888888" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}

      {/* ── Pit boxes: P1 and P2 ── */}
      {PLAYER_COLORS.map((color, pi) => {
        const boxZ = pitLaneStart + pi * boxLen + boxLen / 2;
        return (
          <group key={pi}>
            {/* Colored floor stripe */}
            <mesh position={[wallX + laneWidth / 2, 0.04, boxZ]}>
              <boxGeometry args={[laneWidth - 0.5, 0.04, boxLen - 1]} />
              <meshStandardMaterial color={color} roughness={0.7} opacity={0.35} transparent />
            </mesh>
            {/* Garage bay divider (thin wall between boxes) */}
            {pi === 0 && (
              <mesh position={[buildingX + buildingD / 2, roofH / 2, pitLaneStart + boxLen]} castShadow>
                <boxGeometry args={[buildingD, roofH, 0.3]} />
                <meshStandardMaterial color="#cccccc" roughness={0.8} />
              </mesh>
            )}
            {/* Garage opening dark mesh (simulates open door) */}
            <mesh position={[buildingX + 0.15, roofH / 2 - 1, boxZ]}>
              <boxGeometry args={[0.2, roofH - 2, boxLen - 2]} />
              <meshStandardMaterial color="#111111" roughness={1} />
            </mesh>
            {/* Player number pillar color band */}
            <mesh position={[buildingX - 0.2, 3.5, pitLaneStart + pi * boxLen + 2]} castShadow>
              <boxGeometry args={[0.5, 1.5, 4]} />
              <meshStandardMaterial color={color} roughness={0.5} emissive={color} emissiveIntensity={0.3} />
            </mesh>
            {/* Equipment: tyre stack */}
            {[0, 1, 2].map((ti) => (
              <mesh key={ti} position={[buildingX + 1 + ti * 0.7, 0.5 + ti * 0.4, boxZ + boxLen / 2 - 3]} castShadow>
                <torusGeometry args={[0.55, 0.22, 6, 12]} />
                <meshStandardMaterial color="#222222" roughness={0.95} />
              </mesh>
            ))}
            {/* Fuel rig barrel */}
            <mesh position={[buildingX + 2, 0.8, boxZ - boxLen / 2 + 3]} castShadow>
              <cylinderGeometry args={[0.4, 0.4, 1.6, 10]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          </group>
        );
      })}

      {/* ── "PIT LANE" marker on pit lane surface ── */}
      <mesh position={[wallX + laneWidth / 2, 0.05, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[pitLaneLen * 0.4, 0.02, 2.5]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} opacity={0.5} transparent />
      </mesh>

    </group>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface TrackProps {
  trackConfig: TrackConfig;
  activePads: boolean[];
  seed: number;
  timeOfDay?: string;
}

export default function Track({ trackConfig, activePads, seed }: TrackProps) {
  return (
    <>
      <Terrain />
      <TrackSegments trackConfig={trackConfig} />
      <FinishLine trackConfig={trackConfig} />
      <BoostPads trackConfig={trackConfig} activePads={activePads} />
      <Decorations seed={seed} />
      <PitStop trackConfig={trackConfig} />
    </>
  );
}
