import { useState, useCallback, Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import GameScene from "@/components/GameScene";
import HUD from "@/components/HUD";
import { generateDefaultTrack, generateRandomTrack } from "@/lib/trackGenerator";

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

const DEFAULT_SEED = 0;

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
  const [trackSeed, setTrackSeed] = useState(DEFAULT_SEED);
  const [isRandomTrack, setIsRandomTrack] = useState(false);

  const trackConfig = useMemo(() => {
    if (!isRandomTrack) return generateDefaultTrack();
    return generateRandomTrack(trackSeed);
  }, [isRandomTrack, trackSeed]);

  const handleGameStateUpdate = useCallback((update: Partial<GameState>) => {
    setGameState((prev) => ({ ...prev, ...update }));
  }, []);

  const resetGameState = (started: boolean) => ({
    lap: 0,
    totalLaps: 3,
    speed: 0,
    boosting: false,
    raceStarted: started,
    raceFinished: false,
    elapsedTime: 0,
    bestLapTime: null,
    currentLapTime: 0,
  });

  const handleStart = () => {
    setShowStart(false);
    setGameState(resetGameState(true));
  };

  const handleRestart = () => {
    setGameState(resetGameState(true));
    setShowStart(false);
  };

  const handleRandomTrack = () => {
    const seed = Math.floor(Math.random() * 999999) + 1;
    setTrackSeed(seed);
    setIsRandomTrack(true);
    setGameState(resetGameState(false));
    setShowStart(true);
  };

  const handleDefaultTrack = () => {
    setTrackSeed(DEFAULT_SEED);
    setIsRandomTrack(false);
    setGameState(resetGameState(false));
    setShowStart(true);
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-black relative">
      <KeyboardControls map={keyMap}>
        <Canvas
          camera={{ position: [0, 8, 14], fov: 60, near: 0.1, far: 1000 }}
          shadows
          style={{ background: "#1a1a2e" }}
          gl={{ antialias: true }}
        >
          <Suspense fallback={null}>
            <GameScene
              raceStarted={gameState.raceStarted}
              trackConfig={trackConfig}
              trackSeed={isRandomTrack ? trackSeed : 42}
              onGameStateUpdate={handleGameStateUpdate}
            />
          </Suspense>
        </Canvas>

        <HUD gameState={gameState} />

        {showStart && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <div className="text-center max-w-md px-4">
              <h1 className="text-6xl font-black text-yellow-400 mb-2 drop-shadow-lg tracking-tight">
                TURBO RACE
              </h1>
              <p className="text-white/80 text-lg mb-6">3 Laps · Speed Boosts · Full Throttle</p>

              {/* Track badge */}
              <div className="mb-6 inline-block bg-white/10 rounded-xl px-4 py-2 border border-white/20">
                <span className="text-white/60 text-xs uppercase tracking-widest mr-2">Track:</span>
                <span className="text-yellow-300 font-bold text-sm">
                  {isRandomTrack ? `Random #${trackSeed}` : "Classic Oval"}
                </span>
              </div>

              <div className="text-white/60 text-sm mb-6 space-y-1">
                <p>W / ↑ — Accelerate &nbsp; S / ↓ — Brake</p>
                <p>A / ← — Turn Left &nbsp; D / → — Turn Right</p>
                <p className="text-yellow-300 mt-2">Drive over yellow pads for a speed boost!</p>
              </div>

              <div className="flex flex-col gap-3 items-center">
                <button
                  onClick={handleStart}
                  className="w-64 py-4 bg-yellow-400 text-black font-black text-xl rounded-full hover:bg-yellow-300 active:scale-95 transition-all shadow-xl"
                >
                  START RACE
                </button>
                <button
                  onClick={handleRandomTrack}
                  className="w-64 py-3 bg-purple-600 text-white font-bold text-base rounded-full hover:bg-purple-500 active:scale-95 transition-all shadow-lg border border-purple-400"
                >
                  🎲 Random Track
                </button>
                {isRandomTrack && (
                  <button
                    onClick={handleDefaultTrack}
                    className="w-64 py-3 bg-white/10 text-white/80 font-medium text-sm rounded-full hover:bg-white/20 active:scale-95 transition-all border border-white/20"
                  >
                    Back to Classic Oval
                  </button>
                )}
              </div>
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
                <p className="text-white/80 text-lg mb-6">
                  Best Lap:{" "}
                  <span className="text-green-400 font-bold">
                    {formatTime(gameState.bestLapTime)}
                  </span>
                </p>
              )}
              <div className="flex flex-col gap-3 items-center">
                <button
                  onClick={handleRestart}
                  className="w-56 py-4 bg-yellow-400 text-black font-black text-xl rounded-full hover:bg-yellow-300 active:scale-95 transition-all shadow-xl"
                >
                  RACE AGAIN
                </button>
                <button
                  onClick={handleRandomTrack}
                  className="w-56 py-3 bg-purple-600 text-white font-bold text-base rounded-full hover:bg-purple-500 active:scale-95 transition-all shadow-lg border border-purple-400"
                >
                  🎲 New Random Track
                </button>
              </div>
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
