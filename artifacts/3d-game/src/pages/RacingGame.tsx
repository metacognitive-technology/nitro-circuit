import { useState, useCallback, useEffect, useRef, Suspense, useMemo } from "react";
import * as THREE from "three";
import GameScene from "@/components/GameScene";
import type { OpponentInfo, OpponentState } from "@/components/GameScene";
import type { CarSettings } from "@/components/Car";
import HUD from "@/components/HUD";
import { generateDefaultTrack, generateRandomTrack } from "@/lib/trackGenerator";
import type { TrackConfig } from "@/lib/trackGenerator";
import { gameSocket } from "@/lib/gameSocket";
import { CAR_STYLE_LIST, CAR_STYLES, DEFAULT_COLORS } from "@/lib/carStyles";
import type { CarStyle } from "@/lib/gameSocket";
import type { GameState, TimeOfDay } from "@/types/game";

export type { GameState };

type Screen = "menu" | "customize" | "lobby" | "racing" | "finished";
type Mode = "solo" | "host" | "join";

const DEFAULT_SEED = 0;
const DEFAULT_TOTAL_LAPS = 3;

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 100);
  return `${m}:${ss.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
}

const resetGame = (started: boolean, totalLaps: number = DEFAULT_TOTAL_LAPS): GameState => ({
  lap: 0,
  totalLaps,
  speed: 0,
  boosting: false,
  raceStarted: started,
  raceFinished: false,
  elapsedTime: 0,
  bestLapTime: null,
  currentLapTime: 0,
});

// ─── Track minimap SVG ──────────────────────────────────────────
function TrackMinimap({ trackConfig, size = 140 }: { trackConfig: TrackConfig; size?: number }) {
  const PAD = 12;

  const { pathD, boostDots, finishPt } = useMemo(() => {
    const N = 120;
    const pts = Array.from({ length: N + 1 }, (_, i) =>
      trackConfig.curve.getPoint(i / N),
    );

    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const rangeX = maxX - minX || 1;
    const rangeZ = maxZ - minZ || 1;
    const innerSize = size - PAD * 2;
    const scale = Math.min(innerSize / rangeX, innerSize / rangeZ);
    const offX = PAD + (innerSize - rangeX * scale) / 2;
    const offZ = PAD + (innerSize - rangeZ * scale) / 2;

    const toSVG = (p: THREE.Vector3) => ({
      x: offX + (p.x - minX) * scale,
      y: offZ + (p.z - minZ) * scale,
    });

    const pathD =
      pts
        .map((p, i) => {
          const { x, y } = toSVG(p);
          return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(" ") + " Z";

    const boostDots = trackConfig.boostPads.map((b) => toSVG(b.position));
    const finishPt = toSVG(trackConfig.finishLine.center);

    return { pathD, boostDots, finishPt };
  }, [trackConfig, size]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ filter: "drop-shadow(0 0 8px rgba(168,85,247,0.5))" }}
    >
      <rect width={size} height={size} rx={10} fill="#0f0f1e" opacity={0.9} />
      {/* Track outline (wide) */}
      <path
        d={pathD}
        fill="none"
        stroke="#4a4a6a"
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Track surface */}
      <path
        d={pathD}
        fill="none"
        stroke="#7c7c9a"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Boost pads */}
      {boostDots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={3.5} fill="#facc15" opacity={0.9} />
      ))}
      {/* Finish line */}
      <circle
        cx={finishPt.x}
        cy={finishPt.y}
        r={5}
        fill="none"
        stroke="#ffffff"
        strokeWidth={2}
      />
      <circle cx={finishPt.x} cy={finishPt.y} r={2} fill="#ffffff" />
      {/* Legend */}
      <circle cx={PAD + 4} cy={size - PAD + 2} r={3} fill="#facc15" />
      <text x={PAD + 10} y={size - PAD + 6} fontSize="7" fill="#ffffff99" fontFamily="monospace">
        boost
      </text>
    </svg>
  );
}

export default function RacingGame() {
  // Screens
  const [screen, setScreen] = useState<Screen>("menu");
  const [mode, setMode] = useState<Mode>("solo");

  // Car customization
  const [carColor, setCarColor] = useState("#e53e3e");
  const [carStyle, setCarStyle] = useState<CarStyle>("formula");

  // Race settings (declared before trackConfig so useMemo can depend on them)
  const [totalLaps, setTotalLaps] = useState(DEFAULT_TOTAL_LAPS);
  const [boostPadCount, setBoostPadCount] = useState(6);
  const [maxSpeed, setMaxSpeed] = useState(35);
  const [boostMultiplier, setBoostMultiplier] = useState(1.8);
  const [boostDuration, setBoostDuration] = useState(2.5);
  const carSettings: CarSettings = useMemo(
    () => ({ maxSpeed, boostMultiplier, boostDuration }),
    [maxSpeed, boostMultiplier, boostDuration],
  );

  // Track
  const [isRandomTrack, setIsRandomTrack] = useState(false);
  const [trackSeed, setTrackSeed] = useState(DEFAULT_SEED);
  const trackConfig = useMemo(
    () => (isRandomTrack ? generateRandomTrack(trackSeed, boostPadCount) : generateDefaultTrack(boostPadCount)),
    [isRandomTrack, trackSeed, boostPadCount],
  );

  // Time of day
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");

  // Pause
  const [isPaused, setIsPaused] = useState(false);
  const togglePause = useCallback(() => setIsPaused((p) => !p), []);

  // Escape key toggles pause while racing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" && screen === "racing") {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen]);

  // Game state
  const [gameState, setGameState] = useState<GameState>(resetGame(false));

  // Multiplayer
  const [roomCode, setRoomCode] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [opponentCar, setOpponentCar] = useState<{ color: string; style: CarStyle } | null>(null);
  const [opponentState, setOpponentState] = useState<OpponentState | null>(null);
  const [opponentFinished, setOpponentFinished] = useState<{ totalTime: number; bestLapTime: number } | null>(null);
  const [opponentPresent, setOpponentPresent] = useState(false);
  const [playerId, setPlayerId] = useState<0 | 1>(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingStart, setPendingStart] = useState(false);

  // Live car positions for the minimap + 2s sync (refs avoid re-renders)
  const playerPosRef = useRef<{ x: number; z: number; yaw: number; speed: number; lap: number }>({ x: 0, z: 0, yaw: 0, speed: 0, lap: 0 });
  const opponentPosRef = useRef<{ x: number; z: number } | null>(null);

  // Tow hitch state
  const [isTowing, setIsTowing] = useState(false);
  const [isHitched, setIsHitched] = useState(false);
  const [nearOpponent, setNearOpponent] = useState(false);
  const isTowingRef = useRef(false);
  const hitchedPosRef = useRef<{ x: number; z: number; yaw: number } | null>(null);
  useEffect(() => { isTowingRef.current = isTowing; }, [isTowing]);

  const modeRef = useRef(mode);
  useEffect(() => { modeRef.current = mode; }, [mode]);

  const totalLapsRef = useRef(totalLaps);
  useEffect(() => { totalLapsRef.current = totalLaps; }, [totalLaps]);

  // Set up WebSocket listeners once
  useEffect(() => {
    const unsubs = [
      gameSocket.on("connected", () => setWsConnected(true)),
      gameSocket.on("disconnected", () => setWsConnected(false)),

      gameSocket.on("room_created", (msg) => {
        setRoomCode(msg.code);
        setScreen("lobby");
        setErrorMsg(null);
      }),

      gameSocket.on("player_joined", (msg) => {
        setOpponentCar({ color: msg.car.color, style: msg.car.style as CarStyle });
        setOpponentPresent(true);
        setPendingStart(false);
      }),

      gameSocket.on("room_joined", (msg) => {
        setPlayerId(1);
        setOpponentCar({ color: msg.hostCar.color, style: msg.hostCar.style as CarStyle });
        setOpponentPresent(true);
        if (msg.trackIsRandom) {
          setIsRandomTrack(true);
          setTrackSeed(msg.trackSeed);
        } else {
          setIsRandomTrack(false);
          setTrackSeed(DEFAULT_SEED);
        }
        // Sync all host race settings
        if (msg.timeOfDay === "day" || msg.timeOfDay === "dusk" || msg.timeOfDay === "night") {
          setTimeOfDay(msg.timeOfDay);
        }
        if (msg.boostPadCount) setBoostPadCount(msg.boostPadCount);
        if (msg.maxSpeed) setMaxSpeed(msg.maxSpeed);
        if (msg.boostMultiplier) setBoostMultiplier(msg.boostMultiplier);
        if (msg.boostDuration) setBoostDuration(msg.boostDuration);
        if (msg.totalLaps) setTotalLaps(msg.totalLaps);
        setScreen("lobby");
        setErrorMsg(null);
      }),

      gameSocket.on("race_start", () => {
        opponentPosRef.current = null;
        playerPosRef.current = { x: 0, z: 0, yaw: 0, speed: 0, lap: 0 };
        setIsTowing(false); isTowingRef.current = false;
        setIsHitched(false); hitchedPosRef.current = null;
        setGameState(resetGame(true, totalLapsRef.current));
        setOpponentState(null);
        setOpponentFinished(null);
        setScreen("racing");
      }),

      gameSocket.on("opponent_update", (msg) => {
        opponentPosRef.current = { x: msg.x, z: msg.z };
        setOpponentState({ x: msg.x, z: msg.z, yaw: msg.yaw, speed: msg.speed, lap: msg.lap });
      }),

      gameSocket.on("opponent_finished", (msg) => {
        setOpponentFinished({ totalTime: msg.totalTime, bestLapTime: msg.bestLapTime });
      }),

      gameSocket.on("hitch_connect", () => {
        setIsHitched(true);
      }),

      gameSocket.on("hitch_release", () => {
        setIsHitched(false);
        hitchedPosRef.current = null;
      }),

      gameSocket.on("tow_drag", (msg) => {
        hitchedPosRef.current = { x: msg.x, z: msg.z, yaw: msg.yaw };
      }),

      gameSocket.on("opponent_disconnected", () => {
        setOpponentPresent(false);
        setOpponentCar(null);
        setOpponentState(null);
        setErrorMsg("Opponent disconnected.");
      }),

      gameSocket.on("error", (msg) => {
        setErrorMsg(msg.message);
      }),
    ];

    return () => unsubs.forEach((u) => u());
  }, []);

  const handleGameStateUpdate = useCallback((update: Partial<GameState>) => {
    setGameState((prev) => {
      const next = { ...prev, ...update };
      if (update.raceFinished && !prev.raceFinished) {
        gameSocket.send({
          type: "race_finished",
          totalTime: next.elapsedTime,
          bestLapTime: next.bestLapTime,
        });
        setTimeout(() => setScreen("finished"), 300);
      }
      return next;
    });
  }, []);

  const handlePositionUpdate = useCallback((x: number, z: number, yaw: number, speed: number, lap: number) => {
    playerPosRef.current = { x, z, yaw, speed, lap };
    if (modeRef.current !== "solo") {
      gameSocket.send({ type: "player_update", x, z, yaw, speed, lap });
    }
    if (isTowingRef.current) {
      const HITCH_LEN = 8;
      gameSocket.send({
        type: "tow_drag",
        x: x - Math.sin(yaw) * HITCH_LEN,
        z: z - Math.cos(yaw) * HITCH_LEN,
        yaw,
      });
    }
  }, []);

  // ─── Hitch actions ──────────────────────────────────────────────
  const connectHitch = useCallback(() => {
    setIsTowing(true);
    isTowingRef.current = true;
    gameSocket.send({ type: "hitch_connect" });
  }, []);

  const releaseHitch = useCallback(() => {
    setIsTowing(false);
    isTowingRef.current = false;
    gameSocket.send({ type: "hitch_release" });
  }, []);

  // ─── Proximity check: show hitch button when tow truck is close ──
  useEffect(() => {
    if (mode === "solo" || carStyle !== "tow") {
      setNearOpponent(false);
      return;
    }
    const timer = setInterval(() => {
      if (isTowingRef.current || isHitched) {
        setNearOpponent(false);
        return;
      }
      const op = opponentPosRef.current;
      if (op) {
        const dist = Math.hypot(playerPosRef.current.x - op.x, playerPosRef.current.z - op.z);
        setNearOpponent(dist < 10);
      } else {
        setNearOpponent(false);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [mode, carStyle, isHitched]);

  // ─── 2-second forced position sync (guarantee) ──────────────────
  useEffect(() => {
    if (mode === "solo") return;
    const timer = setInterval(() => {
      if (gameState.raceStarted && !gameState.raceFinished) {
        const p = playerPosRef.current;
        gameSocket.send({ type: "player_update", x: p.x, z: p.z, yaw: p.yaw, speed: p.speed, lap: p.lap });
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [mode, gameState.raceStarted, gameState.raceFinished]);

  // ─── Actions ────────────────────────────────────────────────────
  const goSinglePlayer = () => {
    setMode("solo");
    setPlayerId(0);
    setOpponentCar(null);
    setOpponentPresent(false);
    setScreen("customize");
    setErrorMsg(null);
  };

  const goHost = () => {
    setMode("host");
    setPlayerId(0);
    setOpponentCar(null);
    setOpponentPresent(false);
    setScreen("customize");
    setErrorMsg(null);
    gameSocket.connect();
  };

  const goJoin = () => {
    setMode("join");
    setPlayerId(1);
    setOpponentCar(null);
    setOpponentPresent(false);
    setScreen("customize");
    setErrorMsg(null);
    gameSocket.connect();
  };

  const createRoom = () => {
    setErrorMsg(null);
    gameSocket.send({
      type: "create_room",
      carColor,
      carStyle,
      trackIsRandom: isRandomTrack,
      trackSeed,
      timeOfDay,
      boostPadCount,
      maxSpeed,
      boostMultiplier,
      boostDuration,
      totalLaps,
    });
  };

  const joinRoom = () => {
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      setErrorMsg("Please enter a valid room code.");
      return;
    }
    setErrorMsg(null);
    gameSocket.send({ type: "join_room", code, carColor, carStyle });
  };

  const startRace = () => {
    setPendingStart(true);
    gameSocket.send({ type: "start_race" });
  };

  const startSolo = () => {
    setIsPaused(false);
    setGameState(resetGame(true, totalLaps));
    setScreen("racing");
  };

  const handleRandomTrack = () => {
    const seed = Math.floor(Math.random() * 999999) + 1;
    setTrackSeed(seed);
    setIsRandomTrack(true);
  };

  const goMenu = () => {
    setScreen("menu");
    setOpponentPresent(false);
    setOpponentCar(null);
    setOpponentState(null);
    setOpponentFinished(null);
    setRoomCode("");
    setJoinCodeInput("");
    setErrorMsg(null);
    setPendingStart(false);
    setIsTowing(false); isTowingRef.current = false;
    setIsHitched(false); hitchedPosRef.current = null;
    setNearOpponent(false);
    setGameState(resetGame(false, totalLaps));
  };

  const restartRace = () => {
    setIsPaused(false);
    setIsTowing(false); isTowingRef.current = false;
    setIsHitched(false); hitchedPosRef.current = null;
    setGameState(resetGame(true, totalLaps));
    setOpponentState(null);
    setOpponentFinished(null);
    setScreen("racing");
  };

  // ─── Build opponent info ─────────────────────────────────────────
  const opponent: OpponentInfo | null =
    mode !== "solo" && opponentCar
      ? {
          state: opponentState,
          color: opponentCar.color,
          style: opponentCar.style,
          visible: opponentPresent,
          finished: !!opponentFinished,
          finishTime: opponentFinished?.totalTime,
        }
      : null;

  // ─── Render ──────────────────────────────────────────────────────
  return (
    <div className="w-screen h-screen overflow-hidden bg-black relative select-none">
      {/* 3D scene always rendered for perf */}
      <Suspense fallback={null}>
        <div className="absolute inset-0">
          <GameScene
            raceStarted={gameState.raceStarted}
            trackConfig={trackConfig}
            trackSeed={isRandomTrack ? trackSeed : 42}
            carColor={carColor}
            carStyle={carStyle}
            totalLaps={totalLaps}
            carSettings={carSettings}
            isPaused={isPaused}
            timeOfDay={timeOfDay}
            onGameStateUpdate={handleGameStateUpdate}
            onPositionUpdate={handlePositionUpdate}
            opponent={opponent}
            isHitched={isHitched}
            towedPosRef={hitchedPosRef}
          />
        </div>
      </Suspense>

      <HUD
        gameState={gameState}
        isPaused={isPaused}
        onPause={togglePause}
        onExit={goMenu}
        trackConfig={trackConfig}
        playerPosRef={playerPosRef}
        opponentPosRef={opponentPosRef}
        carStyle={carStyle}
        nearOpponent={nearOpponent}
        isTowing={isTowing}
        isHitched={isHitched}
        onHitchConnect={connectHitch}
        onHitchRelease={releaseHitch}
      />

      {/* ── PAUSE OVERLAY ─────────────────────────────── */}
      {screen === "racing" && isPaused && (
        <div className="absolute inset-0 z-40 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative bg-gray-900/90 border border-white/20 rounded-3xl px-12 py-10 shadow-2xl flex flex-col items-center gap-5 min-w-72">
            <div className="text-4xl font-black text-white tracking-widest">⏸ PAUSED</div>
            <p className="text-white/50 text-sm">Press Esc or tap Resume to continue</p>
            <button onClick={togglePause} className="btn-primary w-52">
              ▶ Resume
            </button>
            <button onClick={goMenu} className="btn-ghost w-52 text-sm text-white/60">
              ✕ Exit Race
            </button>
          </div>
        </div>
      )}

      {/* ── MENU ─────────────────────────────────────── */}
      {screen === "menu" && (
        <Overlay>
          <h1 className="text-6xl font-black text-yellow-400 mb-1 tracking-tight">TURBO RACE</h1>
          <p className="text-white/50 text-xs mb-4">
            W/↑ Accel · S/↓ Brake · A/D Steer · Yellow pads = boost
          </p>

          {/* Track selector + minimap */}
          <div className="flex items-center justify-center gap-4 mb-5">
            <div className="flex flex-col gap-2">
              <button
                onClick={() => { setIsRandomTrack(false); setTrackSeed(DEFAULT_SEED); }}
                className={`px-4 py-2 rounded-full text-sm font-bold border transition-all ${!isRandomTrack ? "bg-yellow-400 text-black border-yellow-400" : "bg-white/10 text-white/70 border-white/20 hover:bg-white/20"}`}
              >
                Classic Oval
              </button>
              <button
                onClick={handleRandomTrack}
                className={`px-4 py-2 rounded-full text-sm font-bold border transition-all ${isRandomTrack ? "bg-purple-500 text-white border-purple-400" : "bg-white/10 text-white/70 border-white/20 hover:bg-white/20"}`}
              >
                🎲 New Random
              </button>
              {isRandomTrack && (
                <p className="text-purple-300 text-xs font-mono">Seed #{trackSeed}</p>
              )}
            </div>

            {/* Minimap — shows when random track selected */}
            <div
              className="transition-all duration-300"
              style={{ opacity: isRandomTrack ? 1 : 0.25, transform: isRandomTrack ? "scale(1)" : "scale(0.9)" }}
            >
              <TrackMinimap trackConfig={trackConfig} size={130} />
            </div>
          </div>

          <div className="flex flex-col gap-3 items-center">
            <button onClick={goSinglePlayer} className="btn-primary w-60">
              🏎 Single Player
            </button>
            <button onClick={goHost} className="btn-mp w-60">
              🌐 Host Multiplayer
            </button>
            <button onClick={goJoin} className="btn-secondary w-60">
              🔗 Join Game
            </button>
          </div>
        </Overlay>
      )}

      {/* ── CUSTOMIZE ────────────────────────────────── */}
      {screen === "customize" && (
        <Overlay>
          <button onClick={goMenu} className="absolute top-4 left-4 text-white/50 hover:text-white text-sm">
            ← Back
          </button>
          <h2 className="text-3xl font-black text-yellow-400 mb-4">
            {mode === "solo" ? "Choose Your Car" : mode === "host" ? "Host a Race" : "Join a Race"}
          </h2>

          {/* Color picker */}
          <div className="mb-4">
            <p className="text-white/60 text-xs uppercase tracking-widest mb-2">Car Color</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {DEFAULT_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setCarColor(c)}
                  className="w-8 h-8 rounded-full border-4 transition-all hover:scale-110"
                  style={{
                    backgroundColor: c,
                    borderColor: carColor === c ? "#facc15" : "transparent",
                    boxShadow: carColor === c ? "0 0 0 2px #facc15" : "none",
                  }}
                />
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 mt-2">
              <label className="text-white/50 text-xs">Custom:</label>
              <input
                type="color"
                value={carColor}
                onChange={(e) => setCarColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
              />
              <span className="text-white/40 text-xs font-mono">{carColor}</span>
            </div>
          </div>

          {/* Style picker */}
          <div className="mb-4">
            <p className="text-white/60 text-xs uppercase tracking-widest mb-2">Car Style</p>
            <div className="grid grid-cols-2 gap-2 w-72 mx-auto">
              {CAR_STYLE_LIST.map((s) => (
                <button
                  key={s}
                  onClick={() => setCarStyle(s)}
                  className={`px-3 py-2 rounded-xl text-sm font-bold border-2 transition-all text-left ${carStyle === s ? "bg-yellow-400/20 border-yellow-400 text-yellow-300" : "bg-white/5 border-white/15 text-white/70 hover:border-white/30"}`}
                >
                  <span className="text-xl mr-1">{CAR_STYLES[s].emoji}</span>
                  <span className="block text-xs font-bold">{CAR_STYLES[s].label}</span>
                  <span className="block text-xs text-white/40 font-normal">{CAR_STYLES[s].description}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Time of day */}
          <div className="mb-4">
            <p className="text-white/60 text-xs uppercase tracking-widest mb-2">Lighting</p>
            <div className="flex gap-2 justify-center">
              {(["day", "dusk", "night"] as TimeOfDay[]).map((t) => {
                const icons: Record<TimeOfDay, string> = { day: "☀️", dusk: "🌆", night: "🌙" };
                const labels: Record<TimeOfDay, string> = { day: "Day", dusk: "Dusk", night: "Night" };
                return (
                  <button
                    key={t}
                    onClick={() => setTimeOfDay(t)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold border-2 transition-all ${
                      timeOfDay === t
                        ? "bg-yellow-400/20 border-yellow-400 text-yellow-300"
                        : "bg-white/5 border-white/15 text-white/60 hover:border-white/30"
                    }`}
                  >
                    <span className="text-lg block mb-0.5">{icons[t]}</span>
                    {labels[t]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Race settings — solo + host only */}
          {mode !== "join" && (
            <div className="mb-4 w-72 mx-auto">
              <p className="text-white/60 text-xs uppercase tracking-widest mb-3">Race Settings</p>
              <div className="space-y-3">

                {/* Number of Laps */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60">Laps per Race</span>
                    <span className="text-yellow-400 font-bold font-mono">{totalLaps}</span>
                  </div>
                  <input type="range" min={1} max={10} step={1} value={totalLaps}
                    onChange={(e) => setTotalLaps(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer" />
                  <div className="flex justify-between text-xs text-white/25 mt-0.5">
                    <span>1 lap sprint</span><span>10 lap epic</span>
                  </div>
                </div>

                {/* Max Speed */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60">Max Speed</span>
                    <span className="text-yellow-400 font-bold font-mono">{Math.round(maxSpeed * 5.5)} mph</span>
                  </div>
                  <input type="range" min={10} max={70} step={1} value={maxSpeed}
                    onChange={(e) => setMaxSpeed(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer" />
                  <div className="flex justify-between text-xs text-white/25 mt-0.5">
                    <span>55 mph</span><span>385 mph</span>
                  </div>
                </div>

                {/* Boost Power */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60">Boost Power</span>
                    <span className="text-yellow-400 font-bold font-mono">{boostMultiplier.toFixed(1)}×</span>
                  </div>
                  <input type="range" min={1.2} max={3.0} step={0.1} value={boostMultiplier}
                    onChange={(e) => setBoostMultiplier(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer" />
                  <div className="flex justify-between text-xs text-white/25 mt-0.5">
                    <span>1.2× mild</span><span>3.0× insane</span>
                  </div>
                </div>

                {/* Boost Duration */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60">Boost Duration</span>
                    <span className="text-yellow-400 font-bold font-mono">{boostDuration.toFixed(1)}s</span>
                  </div>
                  <input type="range" min={0.5} max={8} step={0.5} value={boostDuration}
                    onChange={(e) => setBoostDuration(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer" />
                  <div className="flex justify-between text-xs text-white/25 mt-0.5">
                    <span>0.5s quick</span><span>8s long</span>
                  </div>
                </div>

                {/* Boost Pad Count */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60">Boost Pads on Track</span>
                    <span className="text-yellow-400 font-bold font-mono">{boostPadCount}</span>
                  </div>
                  <input type="range" min={1} max={12} step={1} value={boostPadCount}
                    onChange={(e) => setBoostPadCount(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer" />
                  <div className="flex justify-between text-xs text-white/25 mt-0.5">
                    <span>1 rare</span><span>12 everywhere</span>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* Host track selector + minimap */}
          {mode === "host" && (
            <div className="mb-4">
              <p className="text-white/60 text-xs uppercase tracking-widest mb-2">Track</p>
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => { setIsRandomTrack(false); setTrackSeed(DEFAULT_SEED); }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${!isRandomTrack ? "bg-yellow-400 text-black border-yellow-400" : "bg-white/10 text-white/60 border-white/20 hover:bg-white/20"}`}
                  >
                    Classic
                  </button>
                  <button
                    onClick={handleRandomTrack}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${isRandomTrack ? "bg-purple-500 text-white border-purple-400" : "bg-white/10 text-white/60 border-white/20 hover:bg-white/20"}`}
                  >
                    🎲 Random
                  </button>
                  {isRandomTrack && (
                    <p className="text-purple-300 text-xs font-mono text-center">#{trackSeed}</p>
                  )}
                </div>
                <div style={{ opacity: isRandomTrack ? 1 : 0.2, transition: "opacity 0.3s" }}>
                  <TrackMinimap trackConfig={trackConfig} size={100} />
                </div>
              </div>
            </div>
          )}

          {/* Join code for join mode */}
          {mode === "join" && (
            <div className="mb-4">
              <p className="text-white/60 text-xs uppercase tracking-widest mb-1">Room Code</p>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="ENTER CODE"
                maxLength={6}
                className="w-48 text-center bg-white/10 border border-white/30 rounded-xl px-4 py-2 text-white font-mono text-xl tracking-widest focus:outline-none focus:border-yellow-400"
              />
            </div>
          )}

          {errorMsg && <p className="text-red-400 text-sm mb-3">{errorMsg}</p>}

          {!wsConnected && mode !== "solo" && (
            <p className="text-white/40 text-xs mb-2 animate-pulse">Connecting to server…</p>
          )}

          <div className="flex flex-col gap-2 items-center">
            {mode === "solo" && (
              <button onClick={startSolo} className="btn-primary w-56">START RACE</button>
            )}
            {mode === "host" && (
              <button onClick={createRoom} disabled={!wsConnected} className="btn-mp w-56">
                Create Room
              </button>
            )}
            {mode === "join" && (
              <button onClick={joinRoom} disabled={!wsConnected} className="btn-secondary w-56">
                Join Room
              </button>
            )}
          </div>
        </Overlay>
      )}

      {/* ── LOBBY ────────────────────────────────────── */}
      {screen === "lobby" && (
        <Overlay>
          {playerId === 0 ? (
            <div className="text-center">
              <h2 className="text-3xl font-black text-yellow-400 mb-2">Room Created!</h2>
              <p className="text-white/60 text-sm mb-3">Share this code with your opponent</p>
              <div className="bg-white/10 border border-yellow-400/50 rounded-2xl px-8 py-4 mb-3 inline-block">
                <p className="text-5xl font-black text-yellow-400 tracking-widest font-mono">{roomCode}</p>
              </div>

              {/* Minimap in lobby */}
              <div className="flex items-center justify-center gap-4 mb-3">
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-widest mb-1">Track</p>
                  <p className="text-white/80 text-sm font-bold">
                    {isRandomTrack ? `Random #${trackSeed}` : "Classic Oval"}
                  </p>
                </div>
                {isRandomTrack && <TrackMinimap trackConfig={trackConfig} size={90} />}
              </div>

              {!opponentPresent ? (
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                  <p className="text-white/60 text-sm">Waiting for Player 2…</p>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="w-2 h-2 bg-green-400 rounded-full" />
                  <p className="text-green-400 text-sm font-bold">Player 2 connected!</p>
                  {opponentCar && (
                    <span
                      className="inline-block w-4 h-4 rounded-full border border-white/30"
                      style={{ backgroundColor: opponentCar.color }}
                    />
                  )}
                </div>
              )}

              {errorMsg && <p className="text-red-400 text-sm mb-3">{errorMsg}</p>}

              <div className="flex flex-col gap-2 items-center">
                <button
                  onClick={startRace}
                  disabled={!opponentPresent || pendingStart}
                  className="btn-primary w-56"
                >
                  {pendingStart ? "Starting…" : "Start Race"}
                </button>
                <button onClick={goMenu} className="btn-ghost w-56 text-sm">Cancel</button>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <h2 className="text-3xl font-black text-yellow-400 mb-2">Joined Room</h2>
              <div className="bg-white/10 border border-white/20 rounded-2xl px-8 py-3 mb-3 inline-block">
                <p className="text-3xl font-black text-white tracking-widest font-mono">{roomCode}</p>
              </div>

              {/* Host settings summary */}
              <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 mb-3 text-left max-w-xs mx-auto">
                <p className="text-white/40 text-xs uppercase tracking-widest mb-2">Host Race Settings</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <span className="text-white/50">Laps</span>
                  <span className="text-yellow-400 font-bold font-mono">{totalLaps}</span>
                  <span className="text-white/50">Max Speed</span>
                  <span className="text-yellow-400 font-bold font-mono">{Math.round(maxSpeed * 5.5)} mph</span>
                  <span className="text-white/50">Boost Power</span>
                  <span className="text-yellow-400 font-bold font-mono">{boostMultiplier.toFixed(1)}×</span>
                  <span className="text-white/50">Boost Duration</span>
                  <span className="text-yellow-400 font-bold font-mono">{boostDuration.toFixed(1)}s</span>
                  <span className="text-white/50">Boost Pads</span>
                  <span className="text-yellow-400 font-bold font-mono">{boostPadCount}</span>
                  <span className="text-white/50">Lighting</span>
                  <span className="text-yellow-400 font-bold font-mono capitalize">{timeOfDay}</span>
                  <span className="text-white/50">Track</span>
                  <span className="text-yellow-400 font-bold font-mono">{isRandomTrack ? "Random" : "Classic"}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-4 mb-3">
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-widest mb-1">Track</p>
                  <p className="text-white/80 text-sm font-bold">
                    {isRandomTrack ? `Random #${trackSeed}` : "Classic Oval"}
                  </p>
                </div>
                {isRandomTrack && <TrackMinimap trackConfig={trackConfig} size={90} />}
              </div>

              <div className="flex items-center justify-center gap-2 mb-4">
                <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                <p className="text-white/60 text-sm">Waiting for host to start…</p>
              </div>
              {errorMsg && <p className="text-red-400 text-sm mb-3">{errorMsg}</p>}
              <button onClick={goMenu} className="btn-ghost w-56 text-sm">Cancel</button>
            </div>
          )}
        </Overlay>
      )}

      {/* ── FINISHED ─────────────────────────────────── */}
      {screen === "finished" && (
        <Overlay>
          <h2 className="text-5xl font-black text-yellow-400 mb-4">
            {mode !== "solo" && opponentFinished
              ? gameState.elapsedTime < opponentFinished.totalTime
                ? "🏆 YOU WIN!"
                : "😅 SECOND PLACE"
              : "RACE COMPLETE!"}
          </h2>

          <div className="bg-white/10 rounded-2xl px-8 py-4 mb-4 text-left space-y-2 min-w-64">
            <div className="flex justify-between text-sm">
              <span className="text-white/60">Your Time</span>
              <span className="text-yellow-300 font-bold font-mono">{formatTime(gameState.elapsedTime)}</span>
            </div>
            {gameState.bestLapTime !== null && (
              <div className="flex justify-between text-sm">
                <span className="text-white/60">Best Lap</span>
                <span className="text-green-400 font-bold font-mono">{formatTime(gameState.bestLapTime)}</span>
              </div>
            )}
            {opponentFinished && (
              <div className="flex justify-between text-sm border-t border-white/10 pt-2">
                <span className="text-white/60">Opponent</span>
                <span className="text-white/80 font-mono">{formatTime(opponentFinished.totalTime)}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 items-center">
            {mode === "solo" && (
              <button onClick={restartRace} className="btn-primary w-56">Race Again</button>
            )}
            <button onClick={goMenu} className="btn-ghost w-56">Main Menu</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-start justify-center bg-black/75 overflow-y-auto">
      <div className="relative text-center max-w-sm w-full px-4 py-6 my-auto">{children}</div>
    </div>
  );
}
