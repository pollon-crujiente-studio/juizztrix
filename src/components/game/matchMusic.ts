import { registerMusic } from "@/lib/sounds";
import gameMusicUrl from "@/assets/sunshine-preparation.mp3";
import nightMusicUrl from "@/assets/sunset-smoothie-jazz.mp3";
import gameMusicUrl002 from "@/assets/sunshine-preparation-002.mp3";
import nightMusicUrl002 from "@/assets/sunset-smoothie-jazz-002.mp3";
import gameMusicUrl003 from "@/assets/sunshine-preparation-003.mp3";
import nightMusicUrl003 from "@/assets/sunset-smoothie-jazz-003.mp3";

/* ---------------- MUSIC PAIRS ---------------- */

export type MusicPairId = "pair1" | "pair2" | "pair3";
export type MusicPairChoice = "auto" | MusicPairId;

export const MUSIC_PAIRS: { id: MusicPairId; label: string; day: string; night: string }[] = [
  { id: "pair1", label: "Pareja 1", day: gameMusicUrl, night: nightMusicUrl },
  { id: "pair2", label: "Pareja 2", day: gameMusicUrl002, night: nightMusicUrl002 },
  { id: "pair3", label: "Pareja 3", day: gameMusicUrl003, night: nightMusicUrl003 },
];

export function randomPairId(exclude?: MusicPairId): MusicPairId {
  const pool = exclude ? MUSIC_PAIRS.filter((p) => p.id !== exclude) : MUSIC_PAIRS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

/**
 * Module-level singletons for match music. We keep them outside the React
 * tree so React 19 StrictMode (double mount in dev) cannot create duplicate
 * tracks playing on top of each other.
 */
export const pairAudioCache = new Map<MusicPairId, { day: HTMLAudioElement; night: HTMLAudioElement }>();
export function getPairAudio(id: MusicPairId): { day: HTMLAudioElement; night: HTMLAudioElement } | null {
  if (typeof window === "undefined") return null;
  let entry = pairAudioCache.get(id);
  if (!entry) {
    const def = MUSIC_PAIRS.find((p) => p.id === id)!;
    const day = new Audio(def.day);
    day.loop = true;
    registerMusic(day);
    const night = new Audio(def.night);
    night.loop = true;
    registerMusic(night);
    entry = { day, night };
    pairAudioCache.set(id, entry);
  }
  return entry;
}
export function stopAllMatchMusic() {
  for (const { day, night } of pairAudioCache.values()) {
    day.pause(); day.currentTime = 0;
    night.pause(); night.currentTime = 0;
  }
}
