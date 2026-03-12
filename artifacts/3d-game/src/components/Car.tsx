import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { TRACK_WAYPOINTS, TRACK_WIDTH, BOOST_PADS, FINISH_LINE_Z, FINISH_LINE_X_RANGE } from "./Track";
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
  onGameStateUpdate: (update: Partial<GameState>) => void;
  totalLaps: number;
}

export default function Car({ raceStarted, onGameStateUpdate, totalLaps }: CarProps) {
  const carRef = useRef<THREE.Group>(null);
  const velocityRef = useRef(0); // forward speed
  const yawRef = useRef(Math.PI); // car's rotation around Y axis
  const boostTimerRef = useRef(0);
  const boostCooldownRef = useRef<number[]>(BOOST_PADS.map(() => 0));
  const lapRef = useRef(0);
  const lastFinishSideRef = useRef<number>(0); // which side of finish line car was on
  const elapsedRef = useRef(0);
  const lapStartRef = useRef(0);
  const bestLapRef = useRef<number | null>(null);
  const raceFinishedRef = useRef(false);
  const wheelRotRef = useRef(0);

  const { camera } = useThree();
  const [, getState] = useKeyboardControls<Controls>();

  // Wheel refs
  const wheelFLRef = useRef<THREE.Mesh>(null);
  const wheelFRRef = useRef<THREE.Mesh>(null);
  const wheelBLRef = useRef<THREE.Mesh>(null);
  const wheelBRRef = useRef<THREE.Mesh>(null);

  // Reset car position when race starts
  useEffect(() => {
    if (raceStarted && carRef.current) {
      carRef.current.position.set(0, 0.5, -44);
      yawRef.current = Math.PI;
      velocityRef.current = 0;
      lapRef.current = 0;
      elapsedRef.current = 0;
      lapStartRef.current = 0;
      bestLapRef.current = null;
      raceFinishedRef.current = false;
      lastFinishSideRef.current = 1; // start behind finish line
      boostTimerRef.current = 0;
      boostCooldownRef.current = BOOST_PADS.map(() => 0);
    }
  }, [raceStarted]);

  useFrame((_, delta) => {
    if (!carRef.current || !raceStarted || raceFinishedRef.current) return;

    const dt = Math.min(delta, 0.05);
    const controls = getState();
    const boosting = boostTimerRef.current > 0;

    // Timers
    elapsedRef.current += dt;
    lapStartRef.current += dt;
    boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
    boostCooldownRef.current = boostCooldownRef.current.map((cd) => Math.max(0, cd - dt));

    // Movement
    const maxSpd = boosting ? BOOST_MAX_SPEED : MAX_SPEED;
    const accel = boosting ? BOOST_ACCELERATION : ACCELERATION;

    if (controls.forward) {
      velocityRef.current = Math.min(velocityRef.current + accel * dt, maxSpd);
    } else if (controls.back) {
      velocityRef.current = Math.max(velocityRef.current - BRAKE_FORCE * dt, -MAX_SPEED * 0.4);
    } else {
      // Friction
      const frict = FRICTION * dt;
      if (Math.abs(velocityRef.current) < frict) velocityRef.current = 0;
      else velocityRef.current -= Math.sign(velocityRef.current) * frict;
    }

    // Steering (only when moving)
    if (Math.abs(velocityRef.current) > 0.5) {
      const steerDir = velocityRef.current > 0 ? 1 : -1;
      if (controls.left) yawRef.current += STEERING_SPEED * dt * steerDir;
      if (controls.right) yawRef.current -= STEERING_SPEED * dt * steerDir;
    }

    // Move car
    const dx = Math.sin(yawRef.current) * velocityRef.current * dt;
    const dz = Math.cos(yawRef.current) * velocityRef.current * dt;
    carRef.current.position.x += dx;
    carRef.current.position.z += dz;
    carRef.current.rotation.y = yawRef.current;

    // Collision with track walls (keep car on track)
    const pos = carRef.current.position;
    const curve = buildCurve();
    const closest = findClosestPoint(pos, curve);
    const toCenter = new THREE.Vector3(closest.x - pos.x, 0, closest.z - pos.z);
    const distToCenter = toCenter.length();
    if (distToCenter > TRACK_WIDTH / 2 - 1.5) {
      const push = toCenter.normalize().multiplyScalar(distToCenter - (TRACK_WIDTH / 2 - 1.5));
      carRef.current.position.x += push.x;
      carRef.current.position.z += push.z;
      velocityRef.current *= 0.6;
    }

    // Lap detection
    const carX = carRef.current.position.x;
    const carZ = carRef.current.position.z;
    const currentSide = carZ < FINISH_LINE_Z ? -1 : 1;
    if (
      currentSide === -1 &&
      lastFinishSideRef.current === 1 &&
      carX >= FINISH_LINE_X_RANGE[0] &&
      carX <= FINISH_LINE_X_RANGE[1]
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

      onGameStateUpdate({
        lap: newLap,
        bestLapTime: bestLapRef.current,
        currentLapTime: 0,
      });
    }
    lastFinishSideRef.current = currentSide;

    // Boost pad detection
    for (let i = 0; i < BOOST_PADS.length; i++) {
      if (boostCooldownRef.current[i] > 0) continue;
      const pad = BOOST_PADS[i];
      const dist = new THREE.Vector2(
        carRef.current.position.x - pad.position.x,
        carRef.current.position.z - pad.position.z
      ).length();
      if (dist < 4) {
        boostTimerRef.current = BOOST_DURATION;
        boostCooldownRef.current[i] = BOOST_COOLDOWN;
      }
    }

    // Wheel rotation
    wheelRotRef.current += velocityRef.current * dt * 0.5;
    if (wheelFLRef.current) wheelFLRef.current.rotation.x = wheelRotRef.current;
    if (wheelFRRef.current) wheelFRRef.current.rotation.x = wheelRotRef.current;
    if (wheelBLRef.current) wheelBLRef.current.rotation.x = wheelRotRef.current;
    if (wheelBRRef.current) wheelBRRef.current.rotation.x = wheelRotRef.current;

    // Camera follow
    const camOffset = new THREE.Vector3(
      Math.sin(yawRef.current) * -14,
      7,
      Math.cos(yawRef.current) * -14
    );
    camera.position.lerp(
      new THREE.Vector3(
        carRef.current.position.x + camOffset.x,
        carRef.current.position.y + camOffset.y,
        carRef.current.position.z + camOffset.z
      ),
      0.1
    );
    camera.lookAt(
      carRef.current.position.x,
      carRef.current.position.y + 1,
      carRef.current.position.z
    );

    // Update game state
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
    <group ref={carRef} position={[0, 0.5, -44]}>
      {/* Car body */}
      <mesh castShadow position={[0, 0.4, 0]}>
        <boxGeometry args={[2.2, 0.6, 4]} />
        <meshStandardMaterial color="#e53e3e" metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Cabin */}
      <mesh castShadow position={[0, 0.9, -0.2]}>
        <boxGeometry args={[1.8, 0.5, 2.2]} />
        <meshStandardMaterial color="#c53030" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Windshield */}
      <mesh position={[0, 0.95, 0.9]}>
        <boxGeometry args={[1.6, 0.45, 0.1]} />
        <meshStandardMaterial color="#aaddff" transparent opacity={0.6} />
      </mesh>

      {/* Front spoiler */}
      <mesh castShadow position={[0, 0.15, 2.1]}>
        <boxGeometry args={[2.4, 0.1, 0.5]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>

      {/* Rear spoiler */}
      <mesh castShadow position={[0, 1.05, -1.9]}>
        <boxGeometry args={[2.2, 0.1, 0.4]} />
        <meshStandardMaterial color="#333" roughness={0.8} />
      </mesh>

      {/* Wheels */}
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

// Build a catmull-rom curve from waypoints
function buildCurve() {
  return new THREE.CatmullRomCurve3([...TRACK_WAYPOINTS, TRACK_WAYPOINTS[0]], true);
}

// Find closest point on curve to position
function findClosestPoint(pos: THREE.Vector3, curve: THREE.CatmullRomCurve3): THREE.Vector3 {
  let minDist = Infinity;
  let closest = new THREE.Vector3();
  const samples = 200;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPoint(t);
    const d = new THREE.Vector2(pos.x - p.x, pos.z - p.z).lengthSq();
    if (d < minDist) {
      minDist = d;
      closest = p;
    }
  }
  return closest;
}
