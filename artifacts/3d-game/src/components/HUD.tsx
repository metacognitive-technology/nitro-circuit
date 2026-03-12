import type { GameState } from "@/types/game";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${m}:${s.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
}

interface HUDProps {
  gameState: GameState;
  onExit?: () => void;
}

export default function HUD({ gameState, onExit }: HUDProps) {
  if (!gameState.raceStarted || gameState.raceFinished) return null;

  // MAX_SPEED = 28 units/s → ~154 mph at full throttle
  const speedMph = Math.round(gameState.speed * 5.5);
  const speedPct = Math.min(100, (gameState.speed / 28) * 100);

  return (
    <div className="absolute inset-0 pointer-events-none">
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4">
        {/* Lap counter */}
        <div className="bg-black/60 backdrop-blur rounded-xl px-5 py-3 border border-white/10">
          <div className="text-white/60 text-xs font-bold uppercase tracking-widest mb-1">Lap</div>
          <div className="text-white text-3xl font-black leading-none">
            {Math.min(gameState.lap + 1, gameState.totalLaps)}
            <span className="text-white/40 text-xl font-normal"> / {gameState.totalLaps}</span>
          </div>
        </div>

        {/* Timer */}
        <div className="bg-black/60 backdrop-blur rounded-xl px-5 py-3 border border-white/10 text-center">
          <div className="text-white/60 text-xs font-bold uppercase tracking-widest mb-1">Time</div>
          <div className="text-white text-2xl font-mono font-black">
            {formatTime(gameState.elapsedTime)}
          </div>
          {gameState.bestLapTime !== null && (
            <div className="text-green-400 text-xs font-mono mt-1">
              Best: {formatTime(gameState.bestLapTime)}
            </div>
          )}
        </div>

        {/* Current lap time */}
        <div className="bg-black/60 backdrop-blur rounded-xl px-5 py-3 border border-white/10">
          <div className="text-white/60 text-xs font-bold uppercase tracking-widest mb-1">Lap Time</div>
          <div className="text-white text-2xl font-mono font-black">
            {formatTime(gameState.currentLapTime)}
          </div>
        </div>
      </div>

      {/* Bottom speedometer */}
      <div className="absolute bottom-6 right-6">
        <div className="bg-black/70 backdrop-blur rounded-2xl p-4 border border-white/10 w-48">
          {gameState.boosting && (
            <div className="text-center mb-3">
              <span className="bg-yellow-400 text-black text-xs font-black px-3 py-1 rounded-full animate-pulse uppercase tracking-wider">
                BOOST!
              </span>
            </div>
          )}

          <div className="text-center mb-3">
            <span className="text-white text-4xl font-black">{speedMph}</span>
            <span className="text-white/50 text-sm ml-1">mph</span>
          </div>

          <div className="relative h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${speedPct}%`,
                background: gameState.boosting
                  ? "linear-gradient(90deg, #f6c90e, #ff6600)"
                  : "linear-gradient(90deg, #4ade80, #22d3ee)",
              }}
            />
          </div>

          <div className="flex justify-between mt-1">
            <span className="text-white/30 text-xs">0</span>
            <span className="text-white/30 text-xs">MAX</span>
          </div>
        </div>
      </div>

      {/* Controls hint */}
      <div className="absolute bottom-6 left-6">
        <div className="bg-black/40 backdrop-blur rounded-xl px-4 py-3 border border-white/10 text-white/50 text-xs space-y-1">
          <div>W / ↑ Accelerate</div>
          <div>S / ↓ Brake</div>
          <div>A / ← &nbsp;D / → Steer</div>
        </div>
      </div>

      {/* Exit race button — pointer-events enabled */}
      {onExit && (
        <div className="absolute top-4 right-4 pointer-events-auto">
          <button
            onClick={onExit}
            className="bg-black/60 backdrop-blur border border-white/20 text-white/60 hover:text-white hover:border-white/50 text-xs font-bold px-3 py-2 rounded-lg transition-all"
          >
            ✕ Exit Race
          </button>
        </div>
      )}
    </div>
  );
}
