import { z } from "zod";

export const onlineFruitSchema = z.enum([
  "orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit",
  "lime", "pineapple", "peach", "banana", "mango", "avocado",
  "dragon", "rainbow", "coconut",
]);

/** A player only states what they want to do. Only the first recipe is playable,
 *  and strict() refuses a client-made board, clock or result. */
export const submitMoveSchema = z.object({
  gameId: z.string().uuid(),
  moveId: z.string().uuid(),
  rotation: z.number().int().min(0).max(3),
  x: z.number().int().min(0).max(6),
  y: z.number().int().min(0).max(6),
  expectedVersion: z.number().int().min(0),
  pieceIndex: z.literal(0).optional(),
}).strict();

/** A match row can be used only once the server has prepared its board. */
export function isPlayableGame(game: { status?: string; state?: unknown } | null | undefined): boolean {
  return !!game?.state && (game.status === "active" || game.status === "pending_fruit");
}

/** One request at a time, and never faster than the regular queue poll. */
export function createQueueGate(interval = 2000) {
  let busy = false;
  let next = 0;
  return {
    enter(now: number) {
      if (busy || now < next) return false;
      busy = true;
      next = now + interval;
      return true;
    },
    release() { busy = false; },
  };
}

export function matchmakingError(error: unknown, online: boolean) {
  if (!online) return "Sin conexión a internet. La búsqueda se reanudará cuando vuelvas a conectarte.";
  const message = error instanceof Error ? error.message : String(error);
  if (/unauthorized|401|jwt|session/i.test(message)) return "Tu sesión ha caducado. Vuelve a iniciar sesión para buscar rival.";
  if (/429|too many|rate limit/i.test(message)) return "El emparejador está recibiendo muchas peticiones. Esperando antes de reintentar…";
  if (/invalid_enum|invalid.*fruit|validation|Zod/i.test(message)) return "No se pudo validar la selección. Vuelve a elegir la fruta y la variante.";
  return "El emparejador no responde por ahora. Volveremos a intentarlo sin perder tu selección.";
}
