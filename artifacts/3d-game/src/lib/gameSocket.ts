export type CarStyle = "formula" | "muscle" | "buggy" | "van" | "sport" | "truck" | "kart" | "pickup" | "tow";

export interface CarConfig {
  color: string;
  style: CarStyle;
}

export type ServerMessage =
  | { type: "room_created"; code: string }
  | {
      type: "room_joined";
      code: string;
      playerId: 1;
      trackIsRandom: boolean;
      trackSeed: number;
      hostCar: CarConfig;
      timeOfDay: string;
      boostPadCount: number;
      maxSpeed: number;
      boostMultiplier: number;
      boostDuration: number;
      totalLaps: number;
    }
  | { type: "player_joined"; car: CarConfig }
  | { type: "race_start" }
  | { type: "opponent_update"; x: number; z: number; yaw: number; speed: number; lap: number }
  | { type: "opponent_finished"; totalTime: number; bestLapTime: number }
  | { type: "opponent_disconnected" }
  | { type: "hitch_connect" }
  | { type: "hitch_release" }
  | { type: "tow_drag"; x: number; z: number; yaw: number }
  | { type: "error"; message: string }
  | { type: "connected" }
  | { type: "disconnected" }
  | { type: "pong" };

type Listener<T> = (msg: T) => void;

class GameSocket {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectDelay = 1000;
  private listeners = new Map<string, Set<Listener<unknown>>>();
  private _connected = false;
  private destroyed = false;

  connect() {
    if (this.destroyed) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${protocol}//${window.location.host}/api/ws`;
    try {
      this.ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this._connected = true;
      this.reconnectDelay = 1000;
      this.emit("connected", { type: "connected" });
      this.pingTimer = setInterval(() => this.send({ type: "ping" }), 25000);
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        this.emit(msg.type, msg);
      } catch {
        // ignore malformed messages
      }
    };

    this.ws.onclose = () => {
      this._connected = false;
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.emit("disconnected", { type: "disconnected" });
      if (!this.destroyed) this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000);
    }, this.reconnectDelay);
  }

  send(msg: object) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  on<T extends ServerMessage>(type: T["type"] | "connected" | "disconnected", fn: Listener<T>): () => void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn as Listener<unknown>);
    return () => this.listeners.get(type)?.delete(fn as Listener<unknown>);
  }

  private emit(type: string, msg: unknown) {
    this.listeners.get(type)?.forEach((fn) => fn(msg));
  }

  get isConnected() {
    return this._connected;
  }

  destroy() {
    this.destroyed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.ws?.close();
  }
}

export const gameSocket = new GameSocket();
