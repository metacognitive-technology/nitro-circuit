import { useState, useCallback, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import GameScene from "@/components/GameScene";
import HUD from "@/components/HUD";

enum Controls {
  forward = "forward",
  back = "back",
  left = "left",
  right = "right",
}

const keyMap = [
  { name: Controls.forward, keys: ["ArrowUp", "KeyW"] },
  { name: Controls.back, keys: ["ArrowDown", "KeyS"] },
  { name: Controls.left, keys: ["ArrowLeft", "KeyA"] },
  { name: Controls.right, keys: ["ArrowRight", "KeyD"] },
];

export interface GameState {
  lap: number;
  totalLaps: number;
  speed: number;
  boosting: boolean;
  raceStarted: boolean;
  raceFinished: boolean;
  elapsedTime: number;
  bestLapTime: number | null;
  currentLapTime: number;
}

export default function RacingGame() {
  const [gameState, setGameState] = useState<GameState>({
    lap: 0,
    totalLaps: 3,
    speed: 0,
    boosting: false,
    raceStarted: false,
    raceFinished: false,
    elapsedTime: 0,
    bestLapTime: null,
    currentLapTime: 0,
  });

  const [showStart, setShowStart] = useState(true);

  const handleGameStateUpdate = useCallback((update: Partial<GameState>) => {
    setGameState((prev) => ({ ...prev, ...update }));
  }, []);

  const handleStart = () => {
    setShowStart(false);
    setGameState((prev) => ({ ...prev, raceStarted: true }));
  };

  const handleRestart = () => {
    setGameState({
      lap: 0,
      totalLaps: 3,
      speed: 0,
      boosting: false,
      raceStarted: true,
      raceFinished: false,
      elapsedTime: 0,
      bestLapTime: null,
      currentLapTime: 0,
    });
    setShowStart(false);
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-black relative">
      <KeyboardControls map={keyMap}>
        <Canvas
          camera={{ position: [0, 8, 14], fov: 60, near: 0.1, far: 1000 }}
          shadows
          style={{ background: "#1a1a2e" }}
          gl={{ antialias: true }}
          onCreated={({ gl }) => {
            gl.shadowMap.enabled = true;
          }}
        >
          <Suspense fallback={null}>
            <GameScene
              raceStarted={gameState.raceStarted}
              onGameStateUpdate={handleGameStateUpdate}
            />
          </Suspense>
        </Canvas>

        <HUD gameState={gameState} />

        {showStart && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <div className="text-center">
              <h1 className="text-6xl font-black text-yellow-400 mb-2 drop-shadow-lg tracking-tight">
                TURBO RACE
              </h1>
              <p className="text-white/80 text-lg mb-8">3 Laps · Speed Boosts · Full Throttle</p>
              <div className="text-white/60 text-sm mb-8 space-y-1">
                <p>W / ↑ — Accelerate</p>
                <p>S / ↓ — Brake</p>
                <p>A / ← — Turn Left</p>
                <p>D / → — Turn Right</p>
                <p className="text-yellow-300 mt-3">Drive over yellow pads for a speed boost!</p>
              </div>
              <button
                onClick={handleStart}
                className="px-10 py-4 bg-yellow-400 text-black font-black text-xl rounded-full hover:bg-yellow-300 active:scale-95 transition-all shadow-xl"
              >
                START RACE
              </button>
            </div>
          </div>
        )}

        {gameState.raceFinished && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <div className="text-center">
              <h2 className="text-5xl font-black text-yellow-400 mb-4">RACE COMPLETE!</h2>
              <p className="text-white text-2xl mb-2">
                Total Time:{" "}
                <span className="text-yellow-300 font-bold">
                  {formatTime(gameState.elapsedTime)}
                </span>
              </p>
              {gameState.bestLapTime !== null && (
                <p className="text-white/80 text-lg mb-8">
                  Best Lap:{" "}
                  <span className="text-green-400 font-bold">
                    {formatTime(gameState.bestLapTime)}
                  </span>
                </p>
              )}
              <button
                onClick={handleRestart}
                className="px-10 py-4 bg-yellow-400 text-black font-black text-xl rounded-full hover:bg-yellow-300 active:scale-95 transition-all shadow-xl"
              >
                RACE AGAIN
              </button>
            </div>
          </div>
        )}
      </KeyboardControls>
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${m}:${s.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
}
