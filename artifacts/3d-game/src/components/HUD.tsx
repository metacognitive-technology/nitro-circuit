import { useRef, useEffect } from "react";
import type { GameState } from "@/types/game";
import type { TrackConfig } from "@/lib/trackGenerator";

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
      style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
    >
      {children}
    </button>
  );
}

// ── Bird's-eye minimap ──────────────────────────────────────────────
interface MinimapProps {
  trackConfig: TrackConfig;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  opponentPosRef: React.MutableRefObject<{ x: number; z: number } | null>;
  size?: number;
}

function RacingMinimap({ trackConfig, playerPosRef, opponentPosRef, size = 160 }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const PAD = 14;
    const N = 220;
    const pts = Array.from({ length: N + 1 }, (_, i) => trackConfig.curve.getPoint(i / N));
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const rangeX = maxX - minX || 1;
    const rangeZ = maxZ - minZ || 1;
    const inner = size - PAD * 2;
    const scale = Math.min(inner / rangeX, inner / rangeZ);
    const offX = PAD + (inner - rangeX * scale) / 2;
    const offZ = PAD + (inner - rangeZ * scale) / 2;

    const toC = (wx: number, wz: number) => ({
      x: offX + (wx - minX) * scale,
      y: offZ + (wz - minZ) * scale,
    });

    // Finish-line dot
    const fp = toC(trackConfig.finishLine.center.x, trackConfig.finishLine.center.z);

    const draw = () => {
      ctx.clearRect(0, 0, size, size);

      // Background
      ctx.fillStyle = "rgba(6,6,20,0.80)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(0, 0, size, size, 10);
      else ctx.rect(0, 0, size, size);
      ctx.fill();

      // Track outline (thick, dark)
      ctx.beginPath();
      pts.forEach((p, i) => {
        const { x, y } = toC(p.x, p.z);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = "#3a3a55";
      ctx.lineWidth = 9;
      ctx.lineJoin = "round";
      ctx.stroke();

      // Track surface (thinner, lighter)
      ctx.beginPath();
      pts.forEach((p, i) => {
        const { x, y } = toC(p.x, p.z);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = "#7070a0";
      ctx.lineWidth = 5;
      ctx.stroke();

      // Boost pads (yellow diamonds)
      for (const pad of trackConfig.boostPads) {
        const { x, y } = toC(pad.position.x, pad.position.z);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }

      // Finish line marker
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 4, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Player car (yellow dot with glow)
      const pp = toC(playerPosRef.current.x, playerPosRef.current.z);
      ctx.shadowColor = "#f6c90e";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#f6c90e";
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Opponent car (blue dot)
      const op = opponentPosRef.current;
      if (op) {
        const oC = toC(op.x, op.z);
        ctx.shadowColor = "#4488ff";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(oC.x, oC.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#4488ff";
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Legend dots
      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#f6c90e";
      ctx.beginPath(); ctx.arc(PAD, size - 8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillText("YOU", PAD + 6, size - 4);
      if (op) {
        ctx.fillStyle = "#4488ff";
        ctx.beginPath(); ctx.arc(PAD + 44, size - 8, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.fillText("OPP", PAD + 50, size - 4);
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafRef.current);
  }, [trackConfig, playerPosRef, opponentPosRef, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ display: "block", borderRadius: 10 }}
    />
  );
}

// ── HUD ──────────────────────────────────────────────────────────────
interface HUDProps {
  gameState: GameState;
  isPaused: boolean;
  onPause: () => void;
  onExit?: () => void;
  trackConfig: TrackConfig;
  playerPosRef: React.MutableRefObject<{ x: number; z: number }>;
  opponentPosRef: React.MutableRefObject<{ x: number; z: number } | null>;
  carStyle?: string;
  nearOpponent?: boolean;
  isTowing?: boolean;
  isHitched?: boolean;
  onHitchConnect?: () => void;
  onHitchRelease?: () => void;
}

export default function HUD({
  gameState, isPaused, onPause, onExit,
  trackConfig, playerPosRef, opponentPosRef,
  carStyle, nearOpponent, isTowing, isHitched,
  onHitchConnect, onHitchRelease,
}: HUDProps) {
  if (!gameState.raceStarted || gameState.raceFinished) return null;

  const speedMph = Math.round(gameState.speed * 5.5);
  const speedPct = Math.min(100, (gameState.speed / 28) * 100);

  return (
    <div className="absolute inset-0 pointer-events-none">

      {/* ── Top bar ── */}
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
          <div className="text-white text-2xl font-mono font-black">{formatTime(gameState.elapsedTime)}</div>
          {gameState.bestLapTime !== null && (
            <div className="text-green-400 text-xs font-mono mt-1">Best: {formatTime(gameState.bestLapTime)}</div>
          )}
        </div>

        <div className="bg-black/60 backdrop-blur rounded-xl px-5 py-3 border border-white/10">
          <div className="text-white/60 text-xs font-bold uppercase tracking-widest mb-1">Lap Time</div>
          <div className="text-white text-2xl font-mono font-black">{formatTime(gameState.currentLapTime)}</div>
        </div>
      </div>

      {/* ── Top-right controls ── */}
      <div className="absolute top-4 right-4 flex gap-2 pointer-events-auto">
        <button
          onClick={onPause}
          className="bg-black/60 backdrop-blur border border-white/20 text-white/70
            hover:text-white hover:border-white/50 text-sm font-bold w-10 h-10
            rounded-lg transition-all flex items-center justify-center"
          title="Pause (Esc)"
        >
          {isPaused ? "▶" : "⏸"}
        </button>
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

      {/* ── Minimap (left side, below lap counter) ── */}
      <div className="absolute left-6 top-28">
        <RacingMinimap
          trackConfig={trackConfig}
          playerPosRef={playerPosRef}
          opponentPosRef={opponentPosRef}
          size={160}
        />
      </div>

      {/* ── Bottom-right: speedometer ── */}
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
                  ? "linear-gradient(90deg,#f6c90e,#ff6600)"
                  : "linear-gradient(90deg,#4ade80,#22d3ee)",
              }}
            />
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-white/30 text-xs">0</span>
            <span className="text-white/30 text-xs">MAX</span>
          </div>
        </div>
      </div>

      {/* ── Tow hitch controls (center bottom) ── */}
      {(isHitched || isTowing || (nearOpponent && carStyle === "tow")) && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto">
          {isHitched && (
            <div className="flex items-center gap-2 bg-orange-500/90 backdrop-blur border border-orange-300/50 rounded-2xl px-5 py-3 shadow-lg">
              <span className="text-2xl">🔗</span>
              <div>
                <p className="text-white font-black text-sm leading-none">HITCHED</p>
                <p className="text-orange-200 text-xs mt-0.5">Engine disabled — being towed</p>
              </div>
            </div>
          )}
          {isTowing && (
            <button
              onClick={onHitchRelease}
              className="flex items-center gap-2 bg-red-600/90 hover:bg-red-500/90 backdrop-blur border border-red-400/50 rounded-2xl px-5 py-3 shadow-lg transition-colors"
            >
              <span className="text-2xl">🔓</span>
              <div className="text-left">
                <p className="text-white font-black text-sm leading-none">Release Car</p>
                <p className="text-red-200 text-xs mt-0.5">Disconnect the tow hitch</p>
              </div>
            </button>
          )}
          {nearOpponent && carStyle === "tow" && !isTowing && !isHitched && (
            <button
              onClick={onHitchConnect}
              className="flex items-center gap-2 bg-green-600/90 hover:bg-green-500/90 backdrop-blur border border-green-400/50 rounded-2xl px-5 py-3 shadow-lg transition-colors animate-pulse"
            >
              <span className="text-2xl">🔗</span>
              <div className="text-left">
                <p className="text-white font-black text-sm leading-none">Connect Hitch</p>
                <p className="text-green-200 text-xs mt-0.5">Attach to nearby car</p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* ── Touch controls ── */}
      <div className="absolute bottom-6 left-6 flex gap-3 pointer-events-auto">
        <TouchBtn keyCode="ArrowLeft" className="w-20 h-20 text-3xl">◀</TouchBtn>
        <TouchBtn keyCode="ArrowRight" className="w-20 h-20 text-3xl">▶</TouchBtn>
      </div>
      <div className="absolute bottom-6 flex flex-col gap-3 pointer-events-auto" style={{ right: "11.5rem" }}>
        <TouchBtn keyCode="ArrowUp" className="w-20 h-20 text-3xl">▲</TouchBtn>
        <TouchBtn keyCode="ArrowDown" className="w-16 h-12 text-xl">▼</TouchBtn>
      </div>

    </div>
  );
}
