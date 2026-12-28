import { z } from "zod";

export const onlineFruitSchema = z.enum([
  "orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit",
  "lime", "pineapple", "peach", "banana", "mango", "avocado",
  "dragon", "rainbow", "coconut",
]);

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