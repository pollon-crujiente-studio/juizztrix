import { memo, useEffect, useState } from "react";
import { formatClock } from "@/game/sunsetClock";

interface Props {
  /** Remaining time when the clock last started (ms). */
  baseMs: number;
  /** performance.now() when this player's clock started, or null while stopped. */
  startedAt: number | null;
}

/**
 * Sunset Rush countdown. It ticks on its own, so only this label repaints
 * while the time runs; the board and the rest of the match stay untouched.
 */
const SunsetClock = memo(function SunsetClock({ baseMs, startedAt }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [startedAt]);
  const ms = startedAt === null ? baseMs : baseMs - (performance.now() - startedAt);
  return <>⏱ {formatClock(ms)}</>;
});

export default SunsetClock;
