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

export function generateDefaultTrack(boostPadCount = 6): TrackConfig {
  // 8× the original (4× from last update × 2× for "twice as long")
  const waypoints = [
    new THREE.Vector3(0, 0, -320),
    new THREE.Vector3(160, 0, -440),
    new THREE.Vector3(360, 0, -400),
    new THREE.Vector3(480, 0, -280),
    new THREE.Vector3(520, 0, -120),
    new THREE.Vector3(520, 0, 120),
    new THREE.Vector3(480, 0, 280),
    new THREE.Vector3(360, 0, 400),
    new THREE.Vector3(160, 0, 440),
    new THREE.Vector3(0, 0, 320),
    new THREE.Vector3(-160, 0, 440),
    new THREE.Vector3(-360, 0, 400),
    new THREE.Vector3(-480, 0, 280),
    new THREE.Vector3(-520, 0, 120),
    new THREE.Vector3(-520, 0, -120),
    new THREE.Vector3(-480, 0, -280),
    new THREE.Vector3(-360, 0, -400),
    new THREE.Vector3(-160, 0, -440),
  ];
  return buildTrackConfig(waypoints, boostPadCount);
}

export function generateRandomTrack(seed: number, boostPadCount = 6): TrackConfig {
  const rand = seededRandom(seed);

  const numPoints = Math.floor(rand() * 5) + 8;
  const baseRadius = 320 + rand() * 160; // 8× original

  const angles: number[] = [];
  angles.push(-Math.PI / 2);
  for (let i = 1; i < numPoints; i++) {
    angles.push(-Math.PI / 2 + (2 * Math.PI * i) / numPoints);
  }

  const waypoints = angles.map((angle) => {
    const radial = baseRadius + (rand() - 0.3) * 200;
    return new THREE.Vector3(Math.cos(angle) * radial, 0, Math.sin(angle) * radial);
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
