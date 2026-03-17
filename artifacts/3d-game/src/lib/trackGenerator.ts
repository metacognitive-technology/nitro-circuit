import * as THREE from "three";

export const TRACK_WIDTH = 28;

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

// Default track: ~2× the lap distance of the old oval.
// 26 waypoints — a wide oval with a bottom chicane and gently flared corners.
export function generateDefaultTrack(boostPadCount = 6): TrackConfig {
  const waypoints = [
    // ── Start / Finish at top-centre, clockwise ──────────────────────
    new THREE.Vector3(  0,   0, -560),

    // Top-right arc
    new THREE.Vector3(200,   0, -720),
    new THREE.Vector3(440,   0, -760),
    new THREE.Vector3(660,   0, -700),
    new THREE.Vector3(800,   0, -540),

    // Right straight
    new THREE.Vector3(860,   0, -300),
    new THREE.Vector3(860,   0,    0),
    new THREE.Vector3(860,   0,  300),

    // Bottom-right arc
    new THREE.Vector3(800,   0,  540),
    new THREE.Vector3(660,   0,  700),

    // Bottom chicane — S-bends add lap distance
    new THREE.Vector3(380,   0,  740),
    new THREE.Vector3(200,   0,  640),   // kink inward
    new THREE.Vector3(  0,   0,  740),
    new THREE.Vector3(-200,  0,  640),   // kink inward
    new THREE.Vector3(-380,  0,  740),

    // Bottom-left arc
    new THREE.Vector3(-660,  0,  700),
    new THREE.Vector3(-800,  0,  540),

    // Left straight
    new THREE.Vector3(-860,  0,  300),
    new THREE.Vector3(-860,  0,    0),
    new THREE.Vector3(-860,  0, -300),

    // Top-left arc
    new THREE.Vector3(-800,  0, -540),
    new THREE.Vector3(-660,  0, -700),
    new THREE.Vector3(-440,  0, -760),
    new THREE.Vector3(-200,  0, -720),
  ];

  return buildTrackConfig(waypoints, boostPadCount);
}

// Random track: 14-22 waypoints, larger radius, more angular variation.
export function generateRandomTrack(seed: number, boostPadCount = 6): TrackConfig {
  const rand = seededRandom(seed);

  // More points = more corners
  const numPoints = Math.floor(rand() * 9) + 14;   // 14–22 (was 8–12)
  const baseRadius = 440 + rand() * 260;            // 440–700 (was 320–480)

  // Evenly spaced base angles, each nudged ±20% to vary corner spacing
  const angles: number[] = [];
  for (let i = 0; i < numPoints; i++) {
    const base = -Math.PI / 2 + (2 * Math.PI * i) / numPoints;
    const jitter = ((rand() - 0.5) * 0.4 * 2 * Math.PI) / numPoints;
    angles.push(base + jitter);
  }
  // Ensure they stay sorted (prevents self-intersections)
  angles.sort((a, b) => a - b);

  const waypoints = angles.map((angle) => {
    // Vary radius ±30% for tight and wide corners
    const radial = baseRadius + (rand() - 0.35) * baseRadius * 0.55;
    return new THREE.Vector3(
      Math.cos(angle) * radial,
      0,
      Math.sin(angle) * radial,
    );
  });

  return buildTrackConfig(waypoints, boostPadCount);
}

function buildTrackConfig(waypoints: THREE.Vector3[], padCount: number): TrackConfig {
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

  const startPosition = finishCenter.clone().addScaledVector(tangentAtStart, -10);
  startPosition.y = 0.5;

  const startYaw = Math.atan2(tangentAtStart.x, tangentAtStart.z);

  const boostPads: BoostPad[] = [];
  const count = Math.max(1, padCount);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    boostPads.push({ position: new THREE.Vector3(pt.x, 0.05, pt.z), rotation: yaw });
  }

  return { waypoints, curve, boostPads, finishLine, startPosition, startYaw };
}
