import { useState, useCallback, useEffect, useRef, Suspense } from "react";
import GameScene from "@/components/GameScene";
import type { OpponentInfo, OpponentState } from "@/components/GameScene";
import HUD from "@/components/HUD";
import { generateDefaultTrack, generateRandomTrack } from "@/lib/trackGenerator";
import { gameSocket } from "@/lib/gameSocket";
import { CAR_STYLE_LIST, CAR_STYLES, DEFAULT_COLORS } from "@/lib/carStyles";
import type { CarStyle } from "@/lib/gameSocket";
import type { GameState } from "@/types/game";

export type { GameState };

type Screen = "menu" | "customize" | "lobby" | "racing" | "finished";
type Mode = "solo" | "host" | "join";

const DEFAULT_SEED = 0;
const TOTAL_LAPS = 3;

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 100);
  return `${m}:${ss.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
}

const resetGame = (started: boolean): GameState => ({
  lap: 0,
  totalLaps: TOTAL_LAPS,
  speed: 0,
  boosting: false,
  raceStarted: started,
  raceFinished: false,
  elapsedTime: 0,
  bestLapTime: null,
  currentLapTime: 0,
});

export default function RacingGame() {
  // Screens
  const [screen, setScreen] = useState<Screen>("menu");
  const [mode, setMode] = useState<Mode>("solo");

  // Track
  const [isRandomTrack, setIsRandomTrack] = useState(false);
  const [trackSeed, setTrackSeed] = useState(DEFAULT_SEED);
  const trackConfig = isRandomTrack ? generateRandomTrack(trackSeed) : generateDefaultTrack();

  // Car customization
  const [carColor, setCarColor] = useState("#e53e3e");
  const [carStyle, setCarStyle] = useState<CarStyle>("formula");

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

  const modeRef = useRef(mode);
  const trackSeedRef = useRef(trackSeed);
  const isRandomRef = useRef(isRandomTrack);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { trackSeedRef.current = trackSeed; }, [trackSeed]);
  useEffect(() => { isRandomRef.current = isRandomTrack; }, [isRandomTrack]);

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
        // Adopt host's track
        if (msg.trackIsRandom) {
          setIsRandomTrack(true);
          setTrackSeed(msg.trackSeed);
        } else {
          setIsRandomTrack(false);
          setTrackSeed(DEFAULT_SEED);
        }
        setScreen("lobby");
        setErrorMsg(null);
      }),

      gameSocket.on("race_start", () => {
        setGameState(resetGame(true));
        setOpponentState(null);
        setOpponentFinished(null);
        setScreen("racing");
      }),

      gameSocket.on("opponent_update", (msg) => {
        setOpponentState({ x: msg.x, z: msg.z, yaw: msg.yaw, speed: msg.speed, lap: msg.lap });
      }),

      gameSocket.on("opponent_finished", (msg) => {
        setOpponentFinished({ totalTime: msg.totalTime, bestLapTime: msg.bestLapTime });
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
        // Notify server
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
    if (modeRef.current !== "solo") {
      gameSocket.send({ type: "player_update", x, z, yaw, speed, lap });
    }
  }, []);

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
      carColor: carColor,
      carStyle: carStyle,
      trackIsRandom: isRandomTrack,
      trackSeed: trackSeed,
    });
  };

  const joinRoom = () => {
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      setErrorMsg("Please enter a valid room code.");
      return;
    }
    setErrorMsg(null);
    gameSocket.send({
      type: "join_room",
      code,
      carColor: carColor,
      carStyle: carStyle,
    });
  };

  const startRace = () => {
    setPendingStart(true);
    gameSocket.send({ type: "start_race" });
  };

  const startSolo = () => {
    setGameState(resetGame(true));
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
    setGameState(resetGame(false));
  };

  const restartRace = () => {
    setGameState(resetGame(true));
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
            totalLaps={TOTAL_LAPS}
            onGameStateUpdate={handleGameStateUpdate}
            onPositionUpdate={handlePositionUpdate}
            opponent={opponent}
          />
        </div>
      </Suspense>

      <HUD gameState={gameState} />

      {/* ── MENU ─────────────────────────────────────── */}
      {screen === "menu" && (
        <Overlay>
          <h1 className="text-6xl font-black text-yellow-400 mb-1 tracking-tight">TURBO RACE</h1>
          <p className="text-white/60 text-sm mb-1">
            {isRandomTrack ? `Track: Random #${trackSeed}` : "Track: Classic Oval"}
          </p>
          <p className="text-white/50 text-xs mb-6">
            W/↑ Accel · S/↓ Brake · A/D Steer · Yellow pads = boost
          </p>

          <div className="flex gap-2 mb-4 justify-center">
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
              🎲 Random
            </button>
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
          <button onClick={goMenu} className="absolute top-4 left-4 text-white/50 hover:text-white text-sm">← Back</button>
          <h2 className="text-3xl font-black text-yellow-400 mb-5">
            {mode === "solo" ? "Choose Your Car" : mode === "host" ? "Host a Race" : "Join a Race"}
          </h2>

          {/* Color picker */}
          <div className="mb-5">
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
          <div className="mb-5">
            <p className="text-white/60 text-xs uppercase tracking-widest mb-2">Car Style</p>
            <div className="grid grid-cols-2 gap-2 w-72">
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
              <button onClick={startSolo} className="btn-primary w-56">
                START RACE
              </button>
            )}
            {mode === "host" && (
              <>
                <button onClick={createRoom} disabled={!wsConnected} className="btn-mp w-56 disabled:opacity-40">
                  Create Room
                </button>
                <div className="flex gap-2 mt-1">
                  <button
                    onClick={() => { setIsRandomTrack(false); setTrackSeed(DEFAULT_SEED); }}
                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${!isRandomTrack ? "bg-yellow-400 text-black border-yellow-400" : "bg-white/10 text-white/60 border-white/20"}`}
                  >
                    Classic
                  </button>
                  <button
                    onClick={handleRandomTrack}
                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-all ${isRandomTrack ? "bg-purple-500 text-white border-purple-400" : "bg-white/10 text-white/60 border-white/20"}`}
                  >
                    🎲 Random
                  </button>
                </div>
              </>
            )}
            {mode === "join" && (
              <button onClick={joinRoom} disabled={!wsConnected} className="btn-secondary w-56 disabled:opacity-40">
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
            /* HOST LOBBY */
            <div className="text-center">
              <h2 className="text-3xl font-black text-yellow-400 mb-2">Room Created!</h2>
              <p className="text-white/60 text-sm mb-4">Share this code with your opponent</p>
              <div className="bg-white/10 border border-yellow-400/50 rounded-2xl px-8 py-4 mb-4 inline-block">
                <p className="text-5xl font-black text-yellow-400 tracking-widest font-mono">{roomCode}</p>
              </div>
              <div className="mb-4">
                <p className="text-white/50 text-xs uppercase tracking-widest mb-1">Track</p>
                <p className="text-white/80 text-sm font-bold">
                  {isRandomTrack ? `Random #${trackSeed}` : "Classic Oval"}
                </p>
              </div>

              {!opponentPresent ? (
                <div className="flex items-center justify-center gap-2 mb-5">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                  <p className="text-white/60 text-sm">Waiting for Player 2…</p>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 mb-5">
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
                  className="btn-primary w-56 disabled:opacity-40"
                >
                  {pendingStart ? "Starting…" : "Start Race"}
                </button>
                <button onClick={goMenu} className="btn-ghost w-56 text-sm">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            /* JOIN LOBBY */
            <div className="text-center">
              <h2 className="text-3xl font-black text-yellow-400 mb-2">Joined Room</h2>
              <div className="bg-white/10 border border-white/20 rounded-2xl px-8 py-3 mb-4 inline-block">
                <p className="text-3xl font-black text-white tracking-widest font-mono">{roomCode}</p>
              </div>
              <div className="mb-4">
                <p className="text-white/50 text-xs uppercase tracking-widest mb-1">Track</p>
                <p className="text-white/80 text-sm font-bold">
                  {isRandomTrack ? `Random #${trackSeed}` : "Classic Oval"}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 mb-5">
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
