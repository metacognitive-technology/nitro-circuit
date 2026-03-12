import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import type { TrackConfig } from "@/lib/trackGenerator";
import { TRACK_WIDTH } from "@/lib/trackGenerator";
import type { GameState } from "@/pages/RacingGame";

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
}

const ACCELERATION = 18;
const BRAKE_FORCE = 30;
const MAX_SPEED = 28;
const BOOST_MAX_SPEED = 50;
const BOOST_ACCELERATION = 45;
const STEERING_SPEED = 1.8;
const FRICTION = 12;
const BOOST_DURATION = 2.5;
const BOOST_COOLDOWN = 4;

interface CarProps {
  raceStarted: boolean;
  trackConfig: TrackConfig;
  onGameStateUpdate: (update: Partial<GameState>) => void;
  totalLaps: number;
}

export default function Car({ raceStarted, trackConfig, onGameStateUpdate, totalLaps }: CarProps) {
  const carRef = useRef<THREE.Group>(null);
  const velocityRef = useRef(0);
  const yawRef = useRef(0);
  const boostTimerRef = useRef(0);
  const boostCooldownRef = useRef<number[]>([]);
  const lapRef = useRef(0);
  const lastFinishSideRef = useRef<number>(0);
  const elapsedRef = useRef(0);
  const lapStartRef = useRef(0);
  const bestLapRef = useRef<number | null>(null);
  const raceFinishedRef = useRef(false);
  const wheelRotRef = useRef(0);
  const trackConfigRef = useRef(trackConfig);

  const { camera } = useThree();
  const [, getState] = useKeyboardControls<Controls>();

  const wheelFLRef = useRef<THREE.Mesh>(null);
  const wheelFRRef = useRef<THREE.Mesh>(null);
  const wheelBLRef = useRef<THREE.Mesh>(null);
  const wheelBRRef = useRef<THREE.Mesh>(null);

  // Keep track config ref in sync
  useEffect(() => {
    trackConfigRef.current = trackConfig;
  }, [trackConfig]);

  // Reset when race starts or track changes
  useEffect(() => {
    if (raceStarted && carRef.current) {
      const cfg = trackConfigRef.current;
      carRef.current.position.copy(cfg.startPosition);
      yawRef.current = cfg.startYaw;
      velocityRef.current = 0;
      lapRef.current = 0;
      elapsedRef.current = 0;
      lapStartRef.current = 0;
      bestLapRef.current = null;
      raceFinishedRef.current = false;
      boostTimerRef.current = 0;
      boostCooldownRef.current = cfg.boostPads.map(() => 0);

      // Compute initial finish line side
      const side = finishLineSide(carRef.current.position, cfg);
      lastFinishSideRef.current = side;

      // Reset camera
      const backDir = new THREE.Vector3(
        -Math.sin(cfg.startYaw) * 14,
        7,
        -Math.cos(cfg.startYaw) * 14
      );
      camera.position.copy(cfg.startPosition).add(backDir);
      camera.lookAt(cfg.startPosition);
    }
  }, [raceStarted, trackConfig, camera]);

  useFrame((_, delta) => {
    if (!carRef.current || !raceStarted || raceFinishedRef.current) return;

    const cfg = trackConfigRef.current;
    const dt = Math.min(delta, 0.05);
    const controls = getState();
    const boosting = boostTimerRef.current > 0;

    elapsedRef.current += dt;
    lapStartRef.current += dt;
    boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
    boostCooldownRef.current = boostCooldownRef.current.map((cd) => Math.max(0, cd - dt));

    const maxSpd = boosting ? BOOST_MAX_SPEED : MAX_SPEED;
    const accel = boosting ? BOOST_ACCELERATION : ACCELERATION;

    if (controls.forward) {
      velocityRef.current = Math.min(velocityRef.current + accel * dt, maxSpd);
    } else if (controls.back) {
      velocityRef.current = Math.max(velocityRef.current - BRAKE_FORCE * dt, -MAX_SPEED * 0.4);
    } else {
      const frict = FRICTION * dt;
      if (Math.abs(velocityRef.current) < frict) velocityRef.current = 0;
      else velocityRef.current -= Math.sign(velocityRef.current) * frict;
    }

    if (Math.abs(velocityRef.current) > 0.5) {
      const steerDir = velocityRef.current > 0 ? 1 : -1;
      if (controls.left) yawRef.current += STEERING_SPEED * dt * steerDir;
      if (controls.right) yawRef.current -= STEERING_SPEED * dt * steerDir;
    }

    carRef.current.position.x += Math.sin(yawRef.current) * velocityRef.current * dt;
    carRef.current.position.z += Math.cos(yawRef.current) * velocityRef.current * dt;
    carRef.current.rotation.y = yawRef.current;

    // Wall collision
    const pos = carRef.current.position;
    const closest = findClosestPoint(pos, cfg.curve);
    const toCenter = new THREE.Vector3(closest.x - pos.x, 0, closest.z - pos.z);
    const distToCenter = toCenter.length();
    if (distToCenter > TRACK_WIDTH / 2 - 1.5) {
      const push = toCenter.normalize().multiplyScalar(distToCenter - (TRACK_WIDTH / 2 - 1.5));
      carRef.current.position.x += push.x;
      carRef.current.position.z += push.z;
      velocityRef.current *= 0.6;
    }

    // Lap detection via finish line side
    const currentSide = finishLineSide(carRef.current.position, cfg);
    const distToFinish = new THREE.Vector2(
      carRef.current.position.x - cfg.finishLine.center.x,
      carRef.current.position.z - cfg.finishLine.center.z
    ).length();

    if (
      currentSide > 0 &&
      lastFinishSideRef.current < 0 &&
      distToFinish < cfg.finishLine.width
    ) {
      const newLap = lapRef.current + 1;
      lapRef.current = newLap;
      const lapTime = lapStartRef.current;
      lapStartRef.current = 0;
      if (bestLapRef.current === null || lapTime < bestLapRef.current) {
        bestLapRef.current = lapTime;
      }

      if (newLap >= totalLaps) {
        raceFinishedRef.current = true;
        onGameStateUpdate({
          lap: newLap,
          raceFinished: true,
          elapsedTime: elapsedRef.current,
          bestLapTime: bestLapRef.current,
          speed: 0,
          boosting: false,
        });
        return;
      }

      onGameStateUpdate({ lap: newLap, bestLapTime: bestLapRef.current, currentLapTime: 0 });
    }
    lastFinishSideRef.current = currentSide;

    // Boost pads
    for (let i = 0; i < cfg.boostPads.length; i++) {
      if (boostCooldownRef.current[i] > 0) continue;
      const pad = cfg.boostPads[i];
      const dist = new THREE.Vector2(
        carRef.current.position.x - pad.position.x,
        carRef.current.position.z - pad.position.z
      ).length();
      if (dist < 4) {
        boostTimerRef.current = BOOST_DURATION;
        boostCooldownRef.current[i] = BOOST_COOLDOWN;
      }
    }

    // Wheel animation
    wheelRotRef.current += velocityRef.current * dt * 0.5;
    if (wheelFLRef.current) wheelFLRef.current.rotation.x = wheelRotRef.current;
    if (wheelFRRef.current) wheelFRRef.current.rotation.x = wheelRotRef.current;
    if (wheelBLRef.current) wheelBLRef.current.rotation.x = wheelRotRef.current;
    if (wheelBRRef.current) wheelBRRef.current.rotation.x = wheelRotRef.current;

    // Camera follow
    const camBack = new THREE.Vector3(
      Math.sin(yawRef.current) * -14,
      7,
      Math.cos(yawRef.current) * -14
    );
    camera.position.lerp(
      new THREE.Vector3(
        carRef.current.position.x + camBack.x,
        carRef.current.position.y + camBack.y,
        carRef.current.position.z + camBack.z
      ),
      0.1
    );
    camera.lookAt(carRef.current.position.x, carRef.current.position.y + 1, carRef.current.position.z);

    onGameStateUpdate({
      speed: Math.abs(velocityRef.current),
      boosting: boostTimerRef.current > 0,
      elapsedTime: elapsedRef.current,
      currentLapTime: lapStartRef.current,
      lap: lapRef.current,
      bestLapTime: bestLapRef.current,
    });
  });

  return (
    <group ref={carRef} position={trackConfig.startPosition}>
      <mesh castShadow position={[0, 0.4, 0]}>
        <boxGeometry args={[2.2, 0.6, 4]} />
        <meshStandardMaterial color="#e53e3e" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[0, 0.9, -0.2]}>
        <boxGeometry args={[1.8, 0.5, 2.2]} />
        <meshStandardMaterial color="#c53030" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.95, 0.9]}>
        <boxGeometry args={[1.6, 0.45, 0.1]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.6} />
      </mesh>
      <mesh castShadow position={[0, 0.15, 2.1]}>
        <boxGeometry args={[2.4, 0.1, 0.5]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>
      <mesh castShadow position={[0, 1.05, -1.9]}>
        <boxGeometry args={[2.2, 0.1, 0.4]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>
      <mesh ref={wheelFLRef} position={[-1.3, 0, 1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.35, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelFRRef} position={[1.3, 0, 1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.35, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelBLRef} position={[-1.3, 0, -1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.35, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelBRRef} position={[1.3, 0, -1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.35, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <pointLight position={[0.7, 0.4, 2.2]} intensity={4} distance={12} color="#ffffcc" />
      <pointLight position={[-0.7, 0.4, 2.2]} intensity={4} distance={12} color="#ffffcc" />
      <mesh position={[0.7, 0.4, 2.1]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ffffaa" emissive="#ffffaa" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-0.7, 0.4, 2.1]}>
        <sphereGeometry args={[0.15, 8, 8]} />
        <meshStandardMaterial color="#ffffaa" emissive="#ffffaa" emissiveIntensity={2} />
      </mesh>
    </group>
  );
}

function finishLineSide(pos: THREE.Vector3, cfg: TrackConfig): number {
  const toPos = new THREE.Vector3(
    pos.x - cfg.finishLine.center.x,
    0,
    pos.z - cfg.finishLine.center.z
  );
  return toPos.dot(cfg.finishLine.normal);
}

function findClosestPoint(pos: THREE.Vector3, curve: THREE.CatmullRomCurve3): THREE.Vector3 {
  let minDist = Infinity;
  let closest = new THREE.Vector3();
  const samples = 200;
  for (let i = 0; i <= samples; i++) {
    const p = curve.getPoint(i / samples);
    const d = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2;
    if (d < minDist) {
      minDist = d;
      closest = p;
    }
  }
  return closest;
}
