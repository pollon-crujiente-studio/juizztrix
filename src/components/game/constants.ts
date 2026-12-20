import type { FruitId, GameMode } from "@/game/types";
import { type BoardSkin } from "@/components/Board";

export const ALL_FRUITS: FruitId[] = [
  "lemon",
  "orange",
  "lime",
  "grapefruit",
  "watermelon",
  "melon",
  "kiwi",
  "pineapple",
  "peach",
  "banana",
  "mango",
  "avocado",
];

export const SUNSET_DAY_NAMES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

export const SCENARIO_LABELS: Record<Scenario, string> = {
  real: "Real",
  mosaic: "Mosaic",
};

export const BOARD_SKIN_LABELS: Record<BoardSkin, string> = {
  glass: "Cristal",
  wood: "Madera",
  slate: "Pizarra",
};

export const GAME_MODE_LABELS: Record<GameMode, string> = {
  classic: "Sunny Splash",
  rainbow: "Rainbow Sherbet",
  sunset: "Sunset Rush",
  coconut: "Coconut Crush",
};

export type Scenario = "real" | "mosaic";
