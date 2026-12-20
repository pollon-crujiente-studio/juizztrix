import type { AIMove } from "./enemyEngine";
import { computeAIMove, type AIJob, type AIRequest, type AIResponse } from "./aiShared";

type Pending = { job: AIJob; resolve: (m: AIMove | null) => void };

// undefined = not created yet, null = unavailable (use the main thread).
let worker: Worker | null | undefined;
let seq = 0;
const pending = new Map<number, Pending>();

function runHere(job: AIJob): AIMove | null {
  try {
    return computeAIMove(job);
  } catch (err) {
    console.error("EnemyEngine error", err);
    return null;
  }
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    worker = null;
    return worker;
  }
  try {
    const w = new Worker(new URL("./ai.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<AIResponse>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      // A failed search in the worker is retried once on the main thread.
      p.resolve(e.data.error ? runHere(p.job) : e.data.move);
    };
    w.onerror = () => {
      // Worker could not load or crashed: answer everything on the main thread.
      worker = null;
      w.terminate();
      for (const [id, p] of pending) {
        pending.delete(id);
        p.resolve(runHere(p.job));
      }
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

/** Ask the CPU for its move without blocking the screen. */
export function requestAIMove(job: AIJob): Promise<AIMove | null> {
  const w = getWorker();
  if (!w) return Promise.resolve(runHere(job));
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, { job, resolve });
    const req: AIRequest = { ...job, id };
    w.postMessage(req);
  });
}
