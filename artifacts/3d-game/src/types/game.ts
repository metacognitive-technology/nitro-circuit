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

export type TimeOfDay = "day" | "dusk" | "night";
