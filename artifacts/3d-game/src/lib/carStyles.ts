import type { CarStyle } from "./gameSocket";

export interface StyleDef {
  label: string;
  emoji: string;
  description: string;
}

export const CAR_STYLES: Record<CarStyle, StyleDef> = {
  formula: { label: "Formula", emoji: "🏎️", description: "Low-slung F1 racer" },
  muscle: { label: "Muscle", emoji: "🚗", description: "Classic American muscle" },
  buggy: { label: "Buggy", emoji: "🚙", description: "Chunky off-road buggy" },
  van: { label: "Van", emoji: "🚐", description: "Speedy box van" },
};

export const CAR_STYLE_LIST: CarStyle[] = ["formula", "muscle", "buggy", "van"];

export const DEFAULT_COLORS = [
  "#e53e3e", "#3b82f6", "#22c55e", "#f59e0b",
  "#a855f7", "#ec4899", "#14b8a6", "#f97316",
  "#ffffff", "#1e293b",
];
