import type { CarStyle } from "./gameSocket";

export interface StyleDef {
  label: string;
  emoji: string;
  description: string;
}

export const CAR_STYLES: Record<CarStyle, StyleDef> = {
  formula: { label: "Formula",  emoji: "🏎️", description: "Low-slung F1 racer" },
  muscle:  { label: "Muscle",   emoji: "🚗", description: "Classic American muscle" },
  buggy:   { label: "Buggy",    emoji: "🚙", description: "Chunky off-road buggy" },
  van:     { label: "Van",      emoji: "🚐", description: "Speedy box van" },
  sport:   { label: "Sport GT", emoji: "🏁", description: "Sleek mid-engine GT" },
  truck:   { label: "Truck",    emoji: "🚛", description: "Heavy big-rig cab" },
  kart:    { label: "Kart",     emoji: "🛺", description: "Nimble go-kart" },
  pickup:  { label: "Pickup",   emoji: "🛻", description: "Rugged pickup truck" },
  tow:     { label: "Tow Truck",emoji: "🏗️", description: "Hook & boom with beacon" },
};

export const CAR_STYLE_LIST: CarStyle[] = [
  "formula", "muscle", "buggy", "van", "sport", "truck", "kart", "pickup", "tow",
];

export const DEFAULT_COLORS = [
  "#e53e3e", "#3b82f6", "#22c55e", "#f59e0b",
  "#a855f7", "#ec4899", "#14b8a6", "#f97316",
  "#ffffff", "#1e293b",
];
