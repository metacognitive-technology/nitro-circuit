import { useMemo } from "react";
import { Stars } from "@react-three/drei";
import Track from "./Track";
import Car from "./Car";
import type { TrackConfig } from "@/lib/trackGenerator";
import type { GameState } from "@/pages/RacingGame";

interface GameSceneProps {
  raceStarted: boolean;
  trackConfig: TrackConfig;
  trackSeed: number;
  onGameStateUpdate: (update: Partial<GameState>) => void;
}

export default function GameScene({ raceStarted, trackConfig, trackSeed, onGameStateUpdate }: GameSceneProps) {
  const activePads = useMemo(() => trackConfig.boostPads.map(() => true), [trackConfig]);

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[50, 80, 30]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={250}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
      />
      <hemisphereLight args={["#aaddff", "#225522", 0.4]} />

      <Stars radius={200} depth={80} count={3000} factor={4} />

      <Track trackConfig={trackConfig} activePads={activePads} seed={trackSeed} />

      <Car
        raceStarted={raceStarted}
        trackConfig={trackConfig}
        onGameStateUpdate={onGameStateUpdate}
        totalLaps={3}
      />

      <fog attach="fog" args={["#1a1a2e", 120, 280]} />
    </>
  );
}
