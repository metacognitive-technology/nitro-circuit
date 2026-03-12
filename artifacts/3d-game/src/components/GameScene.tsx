import { Canvas } from "@react-three/fiber";
import { KeyboardControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import Car from "./Car";
import Track from "./Track";
import OpponentCar from "./OpponentCar";
import type { TrackConfig } from "@/lib/trackGenerator";
import type { GameState } from "@/types/game";
import type { CarStyle } from "@/lib/gameSocket";

const KEYBOARD_MAP = [
  { name: "forward", keys: ["ArrowUp", "KeyW"] },
  { name: "back", keys: ["ArrowDown", "KeyS"] },
  { name: "left", keys: ["ArrowLeft", "KeyA"] },
  { name: "right", keys: ["ArrowRight", "KeyD"] },
];

export interface OpponentState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  lap: number;
}

export interface OpponentInfo {
  state: OpponentState | null;
  color: string;
  style: CarStyle;
  visible: boolean;
  finished?: boolean;
  finishTime?: number;
}

interface SceneProps {
  raceStarted: boolean;
  trackConfig: TrackConfig;
  trackSeed: number;
  carColor: string;
  carStyle: CarStyle;
  totalLaps: number;
  onGameStateUpdate: (update: Partial<GameState>) => void;
  onPositionUpdate?: (x: number, z: number, yaw: number, speed: number, lap: number) => void;
  opponent: OpponentInfo | null;
}

function Scene({
  raceStarted,
  trackConfig,
  trackSeed,
  carColor,
  carStyle,
  totalLaps,
  onGameStateUpdate,
  onPositionUpdate,
  opponent,
}: SceneProps) {
  return (
    <>
      <color attach="background" args={["#0f0f1e"]} />
      <fog attach="fog" args={["#0f0f1e", 600, 1800]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[200, 320, 200]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={2000}
        shadow-camera-left={-700}
        shadow-camera-right={700}
        shadow-camera-top={700}
        shadow-camera-bottom={-700}
      />
      <pointLight position={[-240, 160, -240]} intensity={0.5} color="#3344ff" />
      <Stars radius={900} depth={300} count={5000} factor={6} />

      <Track
        trackConfig={trackConfig}
        activePads={trackConfig.boostPads.map(() => true)}
        seed={trackSeed}
      />

      <Car
        raceStarted={raceStarted}
        trackConfig={trackConfig}
        carColor={carColor}
        carStyle={carStyle}
        totalLaps={totalLaps}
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
