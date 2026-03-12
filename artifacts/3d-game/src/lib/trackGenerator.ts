import * as THREE from "three";

export const TRACK_WIDTH = 28; // doubled from 14

export interface BoostPad {
  position: THREE.Vector3;
  rotation: number;
}

export interface FinishLine {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
}

export interface TrackConfig {
  waypoints: THREE.Vector3[];
  curve: THREE.CatmullRomCurve3;
  boostPads: BoostPad[];
  finishLine: FinishLine;
  startPosition: THREE.Vector3;
  startYaw: number;
}

// Seeded pseudo-random number generator (Mulberry32)
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDefaultTrack(): TrackConfig {
  // Original coords × 4
  const waypoints = [
    new THREE.Vector3(0, 0, -160),
    new THREE.Vector3(80, 0, -220),
    new THREE.Vector3(180, 0, -200),
    new THREE.Vector3(240, 0, -140),
    new THREE.Vector3(260, 0, -60),
    new THREE.Vector3(260, 0, 60),
    new THREE.Vector3(240, 0, 140),
    new THREE.Vector3(180, 0, 200),
    new THREE.Vector3(80, 0, 220),
    new THREE.Vector3(0, 0, 160),
    new THREE.Vector3(-80, 0, 220),
    new THREE.Vector3(-180, 0, 200),
    new THREE.Vector3(-240, 0, 140),
    new THREE.Vector3(-260, 0, 60),
    new THREE.Vector3(-260, 0, -60),
    new THREE.Vector3(-240, 0, -140),
    new THREE.Vector3(-180, 0, -200),
    new THREE.Vector3(-80, 0, -220),
  ];
  return buildTrackConfig(waypoints);
}

export function generateRandomTrack(seed: number): TrackConfig {
  const rand = seededRandom(seed);

  const numPoints = Math.floor(rand() * 5) + 8; // 8–12 points
  const baseRadius = 160 + rand() * 80; // 4× original (40–60 → 160–240)

  const angles: number[] = [];
  angles.push(-Math.PI / 2);
  for (let i = 1; i < numPoints; i++) {
    angles.push(-Math.PI / 2 + (2 * Math.PI * i) / numPoints);
  }

  const waypoints = angles.map((angle) => {
    const radial = baseRadius + (rand() - 0.3) * 100; // 4× original variation
    return new THREE.Vector3(
      Math.cos(angle) * radial,
      0,
      Math.sin(angle) * radial,
    );
  });

  return buildTrackConfig(waypoints);
}

function buildTrackConfig(waypoints: THREE.Vector3[]): TrackConfig {
  const curve = new THREE.CatmullRomCurve3(
    [...waypoints, waypoints[0]],
    true,
    "catmullrom",
    0.5,
  );

  const finishCenter = curve.getPoint(0).clone();
  finishCenter.y = 0;
  const tangentAtStart = curve.getTangent(0).normalize();
  tangentAtStart.y = 0;
  tangentAtStart.normalize();

  const finishLine: FinishLine = {
    center: finishCenter,
    normal: tangentAtStart,
    width: TRACK_WIDTH * 0.9,
  };

  // Start position: behind the finish line
  const startPosition = finishCenter.clone().addScaledVector(tangentAtStart, -10);
  startPosition.y = 0.5;

  const startYaw = Math.atan2(tangentAtStart.x, tangentAtStart.z);

  // 6 boost pads spread across the course (more pads for bigger track)
  const boostPads: BoostPad[] = [];
  const padCount = 6;
  for (let i = 0; i < padCount; i++) {
    const t = (i + 0.5) / padCount;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    boostPads.push({
      position: new THREE.Vector3(pt.x, 0.05, pt.z),
      rotation: yaw,
    });
  }

  return { waypoints, curve, boostPads, finishLine, startPosition, startYaw };
}
