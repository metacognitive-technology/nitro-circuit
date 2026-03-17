import { Canvas } from "@react-three/fiber";
import { KeyboardControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import Car from "./Car";
import type { CarSettings } from "./Car";
import Track from "./Track";
import OpponentCar from "./OpponentCar";
import type { TrackConfig } from "@/lib/trackGenerator";
import type { GameState, TimeOfDay } from "@/types/game";
import type { CarStyle } from "@/lib/gameSocket";

const KEYBOARD_MAP = [
  { name: "forward", keys: ["ArrowUp", "KeyW"] },
  { name: "back",    keys: ["ArrowDown", "KeyS"] },
  { name: "left",    keys: ["ArrowLeft", "KeyA"] },
  { name: "right",   keys: ["ArrowRight", "KeyD"] },
];

export interface OpponentState {
  x: number; z: number; yaw: number; speed: number; lap: number;
}

export interface OpponentInfo {
  state: OpponentState | null;
  color: string;
  style: CarStyle;
  visible: boolean;
  finished?: boolean;
  finishTime?: number;
}

// ── Lighting configs per time-of-day ───────────────────────────────
const LIGHTING = {
  day: {
    bg: "#5bb8f5" as const,
    fog: ["#a0cce8", 1400, 4000] as [string, number, number],
    ambient: { intensity: 1.4, color: "#ffffff" },
    sun: { pos: [600, 500, 300] as [number, number, number], intensity: 3.2, color: "#fffce0" },
    stars: false,
    moonTint: null as string | null,
  },
  dusk: {
    bg: "#1a0630" as const,
    fog: ["#4a1a3a", 1000, 3200] as [string, number, number],
    ambient: { intensity: 0.45, color: "#ff9966" },
    sun: { pos: [1400, 80, 400] as [number, number, number], intensity: 1.6, color: "#ff5500" },
    stars: true,
    moonTint: null as string | null,
  },
  night: {
    bg: "#0f0f1e" as const,
    fog: ["#0f0f1e", 1200, 3600] as [string, number, number],
    ambient: { intensity: 0.15, color: "#8899bb" },
    sun: { pos: [400, 600, 400] as [number, number, number], intensity: 0.35, color: "#aabbdd" },
    stars: true,
    moonTint: "#3344ff" as string | null,
  },
} satisfies Record<TimeOfDay, unknown>;

interface SceneProps {
  raceStarted: boolean;
  trackConfig: TrackConfig;
  trackSeed: number;
  carColor: string;
  carStyle: CarStyle;
  totalLaps: number;
  carSettings: CarSettings;
  isPaused: boolean;
  timeOfDay: TimeOfDay;
  opponent: OpponentInfo | null;
  isHitched: boolean;
  towedPosRef: React.MutableRefObject<{ x: number; z: number; yaw: number } | null>;
  onGameStateUpdate: (update: Partial<GameState>) => void;
  onPositionUpdate?: (x: number, z: number, yaw: number, speed: number, lap: number) => void;
}

function Scene({
  raceStarted, trackConfig, trackSeed, carColor, carStyle,
  totalLaps, carSettings, isPaused, timeOfDay,
  onGameStateUpdate, onPositionUpdate, opponent,
  isHitched, towedPosRef,
}: SceneProps) {
  const L = LIGHTING[timeOfDay];

  return (
    <>
      <color attach="background" args={[L.bg]} />
      <fog attach="fog" args={L.fog} />
      <ambientLight intensity={L.ambient.intensity} color={L.ambient.color} />
      <directionalLight
        position={L.sun.pos}
        intensity={L.sun.intensity}
        color={L.sun.color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={4000}
        shadow-camera-left={-1400}
        shadow-camera-right={1400}
        shadow-camera-top={1400}
        shadow-camera-bottom={-1400}
      />
      {L.moonTint && (
        <pointLight position={[-480, 320, -480]} intensity={0.5} color={L.moonTint} />
      )}
      {timeOfDay === "dusk" && (
        <pointLight position={[800, 60, 200]} intensity={1.2} color="#ff4400" distance={2000} />
      )}
      {L.stars && (
        <Stars radius={1800} depth={600} count={timeOfDay === "night" ? 6000 : 1500} factor={8} />
      )}

      <Track
        trackConfig={trackConfig}
        activePads={trackConfig.boostPads.map(() => true)}
        seed={trackSeed}
        timeOfDay={timeOfDay}
      />

      <Car
        raceStarted={raceStarted}
        trackConfig={trackConfig}
        carColor={carColor}
        carStyle={carStyle}
        totalLaps={totalLaps}
        settings={carSettings}
        isPaused={isPaused}
        isHitched={isHitched}
        towedPosRef={towedPosRef}
        onGameStateUpdate={onGameStateUpdate}
        onPositionUpdate={onPositionUpdate}
      />

      {opponent && (
        <OpponentCar
          state={opponent.state}
          color={opponent.color}
          style={opponent.style}
          startPosition={new THREE.Vector3(
            trackConfig.startPosition.x + 2.5,
            0.5,
            trackConfig.startPosition.z,
          )}
          visible={opponent.visible}
          isPaused={isPaused}
        />
      )}
    </>
  );
}

interface GameSceneProps extends SceneProps {}

export default function GameScene(props: GameSceneProps) {
  return (
    <KeyboardControls map={KEYBOARD_MAP}>
      <Canvas
        shadows
        camera={{ position: [0, 10, -18], fov: 65 }}
        gl={{ antialias: true }}
        style={{ width: "100%", height: "100%" }}
      >
        <Scene {...props} />
      </Canvas>
    </KeyboardControls>
  );
}
