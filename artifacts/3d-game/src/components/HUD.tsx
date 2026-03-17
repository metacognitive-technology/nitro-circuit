import { useRef } from "react";
import type { GameState } from "@/types/game";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${m}:${s.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
}

function dispatchKey(code: string, type: "keydown" | "keyup") {
  window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
}

interface TouchBtnProps {
  keyCode: string;
  children: React.ReactNode;
  className?: string;
}

function TouchBtn({ keyCode, children, className = "" }: TouchBtnProps) {
  const activeRef = useRef(false);
  const ptrIdRef = useRef<number | null>(null);

  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!activeRef.current) {
      activeRef.current = true;
      ptrIdRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      dispatchKey(keyCode, "keydown");
    }
  };

  const onUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (activeRef.current && (ptrIdRef.current === null || ptrIdRef.current === e.pointerId)) {
      activeRef.current = false;
      ptrIdRef.current = null;
      dispatchKey(keyCode, "keyup");
    }
  };

  return (
    <button
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex items-center justify-center font-black text-white/80 active:text-white
        bg-white/10 active:bg-white/25 border border-white/20 active:border-white/50
        rounded-2xl backdrop-blur transition-colors select-none ${className}`}
      style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none" as React.CSSProperties["userSelect"] }}
    >
      {children}
    </button>
  );
}

interface HUDProps {
  gameState: GameState;
  isPaused: boolean;
  onPause: () => void;
  onExit?: () => void;
}

export default function HUD({ gameState, isPaused, onPause, onExit }: HUDProps) {
  if (!gameState.raceStarted || gameState.raceFinished) return null;

  const speedMph = Math.round(gameState.speed * 5.5);
  const speedPct = Math.min(100, (gameState.speed / 28) * 100);

  return (
    <div className="absolute inset-0 pointer-events-none">

      {/* ── Top bar ───────────────────────────────────────── */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4">
        <div className="bg-black/60 backdrop-blur rounded-xl px-5 py-3 border border-white/10">
          <div className="text-white/60 text-xs font-bold uppercase tracking-widest mb-1">Lap</div>
          <div className="text-white text-3xl font-black leading-none">
            {Math.min(gameState.lap + 1, gameState.totalLaps)}
            <span className="text-white/40 text-xl font-normal"> / {gameState.totalLaps}</span>
          </div>
        </div>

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

        <div className="bg-black/60 backdrop-blur rounded-xl px-5 py-3 border border-white/10">
          <div className="text-white/60 text-xs font-bold uppercase tracking-widest mb-1">Lap Time</div>
          <div className="text-white text-2xl font-mono font-black">
            {formatTime(gameState.currentLapTime)}
          </div>
        </div>
      </div>

      {/* ── Top-right buttons ─────────────────────────────── */}
      <div className="absolute top-4 right-4 flex gap-2 pointer-events-auto">
        {/* Pause button */}
        <button
          onClick={onPause}
          className="bg-black/60 backdrop-blur border border-white/20 text-white/70
            hover:text-white hover:border-white/50 text-sm font-bold w-10 h-10
            rounded-lg transition-all flex items-center justify-center"
          title="Pause (Esc)"
        >
          {isPaused ? "▶" : "⏸"}
        </button>
        {/* Exit */}
        {onExit && (
          <button
            onClick={onExit}
            className="bg-black/60 backdrop-blur border border-white/20 text-white/60
              hover:text-white hover:border-white/50 text-xs font-bold px-3 py-2 rounded-lg transition-all"
          >
            ✕ Exit
          </button>
        )}
      </div>

      {/* ── Bottom-right: speedometer ─────────────────────── */}
      <div className="absolute bottom-6 right-6">
        <div className="bg-black/70 backdrop-blur rounded-2xl p-4 border border-white/10 w-44">
          {gameState.boosting && (
            <div className="text-center mb-2">
              <span className="bg-yellow-400 text-black text-xs font-black px-3 py-1 rounded-full animate-pulse uppercase tracking-wider">
                BOOST!
              </span>
            </div>
          )}
          <div className="text-center mb-2">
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

      {/* ── Touch controls ────────────────────────────────── */}
      {/* Steering: bottom-left */}
      <div className="absolute bottom-6 left-6 flex gap-3 pointer-events-auto">
        <TouchBtn keyCode="ArrowLeft" className="w-20 h-20 text-3xl">◀</TouchBtn>
        <TouchBtn keyCode="ArrowRight" className="w-20 h-20 text-3xl">▶</TouchBtn>
      </div>

      {/* Gas + Brake: above speedometer area */}
      <div className="absolute bottom-6 flex flex-col gap-3 pointer-events-auto" style={{ right: "11.5rem" }}>
        <TouchBtn keyCode="ArrowUp" className="w-20 h-20 text-3xl">▲</TouchBtn>
        <TouchBtn keyCode="ArrowDown" className="w-16 h-12 text-xl">▼</TouchBtn>
      </div>

    </div>
  );
}
