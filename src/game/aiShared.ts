import type { GameState, Player } from "./types";
import { getBestMove, type AIMove, type Difficulty } from "./enemyEngine";
import { getBestSunsetMove, type SunsetAILevel } from "./sunsetEnemy";

export type AIJob =
  | { kind: "classic"; state: GameState; player: Player; difficulty: Difficulty }
  | { kind: "sunset"; state: GameState; player: Player; level: SunsetAILevel };

export type AIRequest = AIJob & { id: number };
export type AIResponse = { id: number; move: AIMove | null; error?: string };

/** Pure move search shared by the worker and the main-thread fallback. */
export function computeAIMove(job: AIJob): AIMove | null {
  return job.kind === "sunset"
    ? getBestSunsetMove(job.state, job.level, job.player)
    : getBestMove(job.state, job.difficulty, job.player);
}
