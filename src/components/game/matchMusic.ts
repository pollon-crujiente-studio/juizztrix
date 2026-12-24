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

/** Track of a pair for the current moment of the match. */
export function pairTrack(id: MusicPairId, time: "day" | "night"): string {
  const pair = MUSIC_PAIRS.find((p) => p.id === id) ?? MUSIC_PAIRS[0]!;
  return time === "night" ? pair.night : pair.day;
}
