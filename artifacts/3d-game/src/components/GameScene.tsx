import { useMemo } from "react";
import { Stars } from "@react-three/drei";
import Track, { BOOST_PADS } from "./Track";
import Car from "./Car";
import type { GameState } from "@/pages/RacingGame";

interface GameSceneProps {
  raceStarted: boolean;
  onGameStateUpdate: (update: Partial<GameState>) => void;
}

export default function GameScene({ raceStarted, onGameStateUpdate }: GameSceneProps) {
  const activePads = useMemo(() => BOOST_PADS.map(() => true), []);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[50, 80, 30]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={200}
        shadow-camera-left={-100}
        shadow-camera-right={100}
        shadow-camera-top={100}
        shadow-camera-bottom={-100}
      />
      <hemisphereLight args={["#aaddff", "#225522", 0.4]} />

      {/* Stars in sky */}
      <Stars radius={200} depth={80} count={3000} factor={4} />

      {/* Track */}
      <Track activePads={activePads} />

      {/* Player Car */}
      <Car
        raceStarted={raceStarted}
        onGameStateUpdate={onGameStateUpdate}
        totalLaps={3}
      />

      {/* Fog */}
      <fog attach="fog" args={["#1a1a2e", 100, 250]} />
    </>
  );
}
