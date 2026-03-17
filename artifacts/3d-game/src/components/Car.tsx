import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import type { TrackConfig } from "@/lib/trackGenerator";
import type { GameState } from "@/types/game";
import CarBody from "./CarBody";
import type { CarStyle } from "@/lib/gameSocket";
import { useCarAudio } from "@/lib/useCarAudio";

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
}

const STEERING_SPEED = 1.8;
const FRICTION = 14;
const BOOST_COOLDOWN = 4;

export interface CarSettings {
  maxSpeed: number;        // units/s, default 35
  boostMultiplier: number; // how much faster boost is, default 1.8
  boostDuration: number;   // seconds, default 2.5
}

interface CarProps {
  raceStarted: boolean;
  isPaused: boolean;
  trackConfig: TrackConfig;
  carColor: string;
  carStyle: CarStyle;
  totalLaps: number;
  settings: CarSettings;
  isHitched: boolean;
  towedPosRef: React.MutableRefObject<{ x: number; z: number; yaw: number } | null>;
  onGameStateUpdate: (update: Partial<GameState>) => void;
  onPositionUpdate?: (x: number, z: number, yaw: number, speed: number, lap: number) => void;
}

export default function Car({
  raceStarted,
  isPaused,
  trackConfig,
  carColor,
  carStyle,
  totalLaps,
  settings,
  isHitched,
  towedPosRef,
  onGameStateUpdate,
  onPositionUpdate,
}: CarProps) {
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
  const posUpdateThrottleRef = useRef(0);
  const settingsRef = useRef(settings);
  const isHitchedRef = useRef(isHitched);

  const { camera } = useThree();
  const [, getState] = useKeyboardControls<Controls>();
  const audio = useCarAudio();

  const wheelFLRef = useRef<THREE.Mesh>(null);
  const wheelFRRef = useRef<THREE.Mesh>(null);
  const wheelBLRef = useRef<THREE.Mesh>(null);
  const wheelBRRef = useRef<THREE.Mesh>(null);

  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { trackConfigRef.current = trackConfig; }, [trackConfig]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { isHitchedRef.current = isHitched; }, [isHitched]);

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
      lastFinishSideRef.current = finishLineSide(carRef.current.position, cfg);

      camera.position.copy(cfg.startPosition).add(
        new THREE.Vector3(-Math.sin(cfg.startYaw) * 26, 11, -Math.cos(cfg.startYaw) * 26),
      );
      camera.lookAt(cfg.startPosition);

      audio.start();
    }
    return () => { if (!raceStarted) audio.stop(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raceStarted, trackConfig, camera]);

  useFrame((_, delta) => {
    if (!carRef.current || !raceStarted || raceFinishedRef.current || isPausedRef.current) return;

    const cfg = trackConfigRef.current;
    const s = settingsRef.current;
    const dt = Math.min(delta, 0.05);

    elapsedRef.current += dt;
    lapStartRef.current += dt;

    // ── Towed mode: position overridden by tow truck ─────────────
    if (isHitchedRef.current) {
      velocityRef.current = 0;
      boostTimerRef.current = 0;

      const tp = towedPosRef.current;
      if (tp) {
        carRef.current.position.x = THREE.MathUtils.lerp(carRef.current.position.x, tp.x, 0.35);
        carRef.current.position.z = THREE.MathUtils.lerp(carRef.current.position.z, tp.z, 0.35);
        yawRef.current = THREE.MathUtils.lerp(yawRef.current, tp.yaw, 0.35);
        carRef.current.rotation.y = yawRef.current;
      }

      // Lap detection still works while towed
      const currentSide = finishLineSide(carRef.current.position, cfg);
      const distToFinish = new THREE.Vector2(
        carRef.current.position.x - cfg.finishLine.center.x,
        carRef.current.position.z - cfg.finishLine.center.z,
      ).length();
      if (currentSide > 0 && lastFinishSideRef.current < 0 && distToFinish < cfg.finishLine.width) {
        const newLap = lapRef.current + 1;
        lapRef.current = newLap;
        const lapTime = lapStartRef.current;
        lapStartRef.current = 0;
        if (bestLapRef.current === null || lapTime < bestLapRef.current) bestLapRef.current = lapTime;
        if (newLap >= totalLaps) {
          raceFinishedRef.current = true;
          audio.stop();
          onGameStateUpdate({ lap: newLap, raceFinished: true, elapsedTime: elapsedRef.current, bestLapTime: bestLapRef.current, speed: 0, boosting: false });
          return;
        }
        onGameStateUpdate({ lap: newLap, bestLapTime: bestLapRef.current, currentLapTime: 0 });
      }
      lastFinishSideRef.current = currentSide;

      // Camera and pos reporting still active
      const camBack = new THREE.Vector3(Math.sin(yawRef.current) * -26, 11, Math.cos(yawRef.current) * -26);
      camera.position.lerp(new THREE.Vector3(carRef.current.position.x + camBack.x, carRef.current.position.y + camBack.y, carRef.current.position.z + camBack.z), 0.1);
      camera.lookAt(carRef.current.position.x, carRef.current.position.y + 1, carRef.current.position.z);

      onGameStateUpdate({ speed: 0, boosting: false, elapsedTime: elapsedRef.current, currentLapTime: lapStartRef.current, lap: lapRef.current, bestLapTime: bestLapRef.current });
      posUpdateThrottleRef.current += dt;
      if (posUpdateThrottleRef.current >= 0.05 && onPositionUpdate) {
        posUpdateThrottleRef.current = 0;
        onPositionUpdate(carRef.current.position.x, carRef.current.position.z, yawRef.current, 0, lapRef.current);
      }
      return;
    }

    // ── Normal driving physics ────────────────────────────────────
    const controls = getState();
    const boosting = boostTimerRef.current > 0;

    boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
    boostCooldownRef.current = boostCooldownRef.current.map((cd) => Math.max(0, cd - dt));

    const maxSpd = boosting ? s.maxSpeed * s.boostMultiplier : s.maxSpeed;
    const ACCELERATION = s.maxSpeed * 2.2;
    const BRAKE_FORCE  = s.maxSpeed * 3.5;

    if (controls.forward) {
      velocityRef.current = Math.min(velocityRef.current + ACCELERATION * dt, maxSpd);
    } else if (controls.back) {
      velocityRef.current = Math.max(velocityRef.current - BRAKE_FORCE * dt, -s.maxSpeed * 0.4);
    } else {
      const frict = FRICTION * dt;
      if (Math.abs(velocityRef.current) < frict) velocityRef.current = 0;
      else velocityRef.current -= Math.sign(velocityRef.current) * frict;
    }

    if (Math.abs(velocityRef.current) > 0.5) {
      const steerDir = velocityRef.current > 0 ? 1 : -1;
      if (controls.left)  yawRef.current += STEERING_SPEED * dt * steerDir;
      if (controls.right) yawRef.current -= STEERING_SPEED * dt * steerDir;
    }

    carRef.current.position.x += Math.sin(yawRef.current) * velocityRef.current * dt;
    carRef.current.position.z += Math.cos(yawRef.current) * velocityRef.current * dt;
    carRef.current.rotation.y = yawRef.current;

    // Lap detection
    const currentSide = finishLineSide(carRef.current.position, cfg);
    const distToFinish = new THREE.Vector2(
      carRef.current.position.x - cfg.finishLine.center.x,
      carRef.current.position.z - cfg.finishLine.center.z,
    ).length();

    if (currentSide > 0 && lastFinishSideRef.current < 0 && distToFinish < cfg.finishLine.width) {
      const newLap = lapRef.current + 1;
      lapRef.current = newLap;
      const lapTime = lapStartRef.current;
      lapStartRef.current = 0;
      if (bestLapRef.current === null || lapTime < bestLapRef.current) bestLapRef.current = lapTime;

      if (newLap >= totalLaps) {
        raceFinishedRef.current = true;
        audio.stop();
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
        carRef.current.position.z - pad.position.z,
      ).length();
      if (dist < 8) {
        boostTimerRef.current = s.boostDuration;
        boostCooldownRef.current[i] = BOOST_COOLDOWN;
      }
    }

    // Wheel spin
    wheelRotRef.current += velocityRef.current * dt * 0.5;
    if (wheelFLRef.current) wheelFLRef.current.rotation.x = wheelRotRef.current;
    if (wheelFRRef.current) wheelFRRef.current.rotation.x = wheelRotRef.current;
    if (wheelBLRef.current) wheelBLRef.current.rotation.x = wheelRotRef.current;
    if (wheelBRRef.current) wheelBRRef.current.rotation.x = wheelRotRef.current;

    // Camera follow
    const camBack = new THREE.Vector3(
      Math.sin(yawRef.current) * -26,
      11,
      Math.cos(yawRef.current) * -26,
    );
    camera.position.lerp(
      new THREE.Vector3(
        carRef.current.position.x + camBack.x,
        carRef.current.position.y + camBack.y,
        carRef.current.position.z + camBack.z,
      ),
      0.1,
    );
    camera.lookAt(carRef.current.position.x, carRef.current.position.y + 1, carRef.current.position.z);

    audio.update(
      Math.abs(velocityRef.current),
      maxSpd,
      controls.back && velocityRef.current > 0,
      boosting,
    );

    onGameStateUpdate({
      speed: Math.abs(velocityRef.current),
      boosting,
      elapsedTime: elapsedRef.current,
      currentLapTime: lapStartRef.current,
      lap: lapRef.current,
      bestLapTime: bestLapRef.current,
    });

    // Throttle position update to ~20 Hz
    posUpdateThrottleRef.current += dt;
    if (posUpdateThrottleRef.current >= 0.05 && onPositionUpdate) {
      posUpdateThrottleRef.current = 0;
      onPositionUpdate(
        carRef.current.position.x,
        carRef.current.position.z,
        yawRef.current,
        Math.abs(velocityRef.current),
        lapRef.current,
      );
    }
  });

  return (
    <group ref={carRef} position={trackConfig.startPosition}>
      <CarBody color={carColor} style={carStyle} />

      {/* Wheels */}
      <mesh ref={wheelFLRef} position={[-1.3, -0.1, 1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelFRRef} position={[1.3, -0.1, 1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelBLRef} position={[-1.3, -0.1, -1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>
      <mesh ref={wheelBRRef} position={[1.3, -0.1, -1.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 16]} />
        <meshStandardMaterial color="#222" roughness={1} />
      </mesh>

      {/* Headlights */}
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
  const toPos = new THREE.Vector3(pos.x - cfg.finishLine.center.x, 0, pos.z - cfg.finishLine.center.z);
  return toPos.dot(cfg.finishLine.normal);
}
