import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";

interface CarConfig {
  color: string;
  style: string;
}

interface Player {
  ws: WebSocket;
  id: 0 | 1;
  car: CarConfig;
}

interface Room {
  code: string;
  players: Player[];
  trackIsRandom: boolean;
  trackSeed: number;
  timeOfDay: string;
  boostPadCount: number;
  maxSpeed: number;
  boostMultiplier: number;
  boostDuration: number;
  totalLaps: number;
  raceStarted: boolean;
  createdAt: number;
}

const rooms = new Map<string, Room>();

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateCode() : code;
}

function safeSend(ws: WebSocket, msg: object) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function setupGameServer(server: Server) {
  const wss = new WebSocketServer({ server, path: "/api/ws" });

  console.log("[GameServer] WebSocket server ready at /api/ws");

  wss.on("connection", (ws: WebSocket) => {
    let currentRoom: Room | null = null;
    let playerId: 0 | 1 = 0;

    ws.on("message", (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      switch (msg.type) {
        case "create_room": {
          const code = generateCode();
          const room: Room = {
            code,
            players: [
              {
                ws,
                id: 0,
                car: {
                  color: (msg.carColor as string) || "#e53e3e",
                  style: (msg.carStyle as string) || "formula",
                },
              },
            ],
            trackIsRandom: !!(msg.trackIsRandom as boolean),
            trackSeed: (msg.trackSeed as number) || 0,
            timeOfDay: (msg.timeOfDay as string) || "day",
            boostPadCount: Number(msg.boostPadCount) || 6,
            maxSpeed: Number(msg.maxSpeed) || 35,
            boostMultiplier: Number(msg.boostMultiplier) || 1.8,
            boostDuration: Number(msg.boostDuration) || 2.5,
            totalLaps: Number(msg.totalLaps) || 3,
            raceStarted: false,
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          currentRoom = room;
          playerId = 0;
          safeSend(ws, { type: "room_created", code });
          console.log(`[GameServer] Room created: ${code}`);
          break;
        }

        case "join_room": {
          const code = String(msg.code || "").toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            safeSend(ws, { type: "error", message: "Room not found. Check the code and try again." });
            return;
          }
          if (room.players.length >= 2) {
            safeSend(ws, { type: "error", message: "This room is already full." });
            return;
          }
          const joiner: Player = {
            ws,
            id: 1,
            car: {
              color: (msg.carColor as string) || "#3b82f6",
              style: (msg.carStyle as string) || "muscle",
            },
          };
          room.players.push(joiner);
          currentRoom = room;
          playerId = 1;

          safeSend(ws, {
            type: "room_joined",
            code: room.code,
            playerId: 1,
            trackIsRandom: room.trackIsRandom,
            trackSeed: room.trackSeed,
            timeOfDay: room.timeOfDay,
            boostPadCount: room.boostPadCount,
            maxSpeed: room.maxSpeed,
            boostMultiplier: room.boostMultiplier,
            boostDuration: room.boostDuration,
            totalLaps: room.totalLaps,
            hostCar: { color: room.players[0].car.color, style: room.players[0].car.style },
          });

          safeSend(room.players[0].ws, {
            type: "player_joined",
            car: { color: joiner.car.color, style: joiner.car.style },
          });

          console.log(`[GameServer] Player 2 joined room: ${code}`);
          break;
        }

        case "start_race": {
          if (!currentRoom || playerId !== 0) return;
          currentRoom.raceStarted = true;
          for (const p of currentRoom.players) {
            safeSend(p.ws, { type: "race_start" });
          }
          console.log(`[GameServer] Race started in room: ${currentRoom.code}`);
          break;
        }

        case "player_update": {
          if (!currentRoom) return;
          const opponent = currentRoom.players.find((p) => p.id !== playerId);
          if (opponent) {
            safeSend(opponent.ws, {
              type: "opponent_update",
              x: msg.x,
              z: msg.z,
              yaw: msg.yaw,
              speed: msg.speed,
              lap: msg.lap,
            });
          }
          break;
        }

        case "race_finished": {
          if (!currentRoom) return;
          const opponent = currentRoom.players.find((p) => p.id !== playerId);
          if (opponent) {
            safeSend(opponent.ws, {
              type: "opponent_finished",
              totalTime: msg.totalTime,
              bestLapTime: msg.bestLapTime,
            });
          }
          break;
        }

        case "hitch_connect":
        case "hitch_release":
        case "tow_drag": {
          if (!currentRoom) return;
          const opponent = currentRoom.players.find((p) => p.id !== playerId);
          if (opponent) safeSend(opponent.ws, msg);
          break;
        }

        case "ping":
          safeSend(ws, { type: "pong" });
          break;
      }
    });

    ws.on("close", () => {
      if (!currentRoom) return;
      const opponent = currentRoom.players.find((p) => p.id !== playerId);
      if (opponent) {
        safeSend(opponent.ws, { type: "opponent_disconnected" });
      }
      currentRoom.players = currentRoom.players.filter((p) => p.id !== playerId);
      if (currentRoom.players.length === 0) {
        rooms.delete(currentRoom.code);
        console.log(`[GameServer] Room deleted: ${currentRoom.code}`);
      }
      currentRoom = null;
    });
  });

  // Purge stale rooms (older than 1 hour)
  setInterval(
    () => {
      const cutoff = Date.now() - 60 * 60 * 1000;
      for (const [code, room] of rooms) {
        if (room.createdAt < cutoff || room.players.every((p) => p.ws.readyState !== WebSocket.OPEN)) {
          rooms.delete(code);
        }
      }
    },
    10 * 60 * 1000,
  );
}
