import sunshineMosaicV from "@/assets/scenes/monday_vertical_sunshine_mosaic.avif.asset.json";
import sunsetMosaicV from "@/assets/scenes/monday_vertical_sunset_mosaic.avif.asset.json";
import nightMosaicV from "@/assets/scenes/monday_vertical_night_mosaic.avif.asset.json";
import sunshineRealV from "@/assets/scenes/monday_vertical_sunshine_real_v2.avif.asset.json";
import sunsetRealV from "@/assets/scenes/monday_vertical_sunset_real_v2.avif.asset.json";
import nightRealV from "@/assets/scenes/monday_vertical_night_real_v2.avif.asset.json";
import sunshineRealH from "@/assets/scenes/monday_horizontal_sunshine_real_v2.avif.asset.json";
import sunsetRealH from "@/assets/scenes/monday_horizontal_sunset_real_v2.avif.asset.json";
import nightRealH from "@/assets/scenes/monday_horizontal_night_real_v2.avif.asset.json";
import sunshineMosaicH from "@/assets/scenes/monday_horizontal_sunshine_mosaic.avif.asset.json";
import sunsetMosaicH from "@/assets/scenes/monday_horizontal_sunset_mosaic.avif.asset.json";
import nightMosaicH from "@/assets/scenes/monday_horizontal_night_mosaic.avif.asset.json";

export type SceneDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type SceneVariant = "real" | "mosaic";
export type ScenePhase = "sunshine" | "sunset" | "night";
export type SceneOrientation = "vertical" | "horizontal";

export const SCENE_DAY_LABELS: Record<SceneDay, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

/** Mapa: day -> variant -> orientation -> phase -> URL | null */
type Slot = Partial<Record<ScenePhase, string>>;
type DayMap = Record<SceneVariant, Partial<Record<SceneOrientation, Slot>>>;

const SCENES: Partial<Record<SceneDay, DayMap>> = {
  1: {
    real: {
      vertical: {
        sunshine: sunshineRealV.url,
        sunset: sunsetRealV.url,
        night: nightRealV.url,
      },
      horizontal: {
        sunshine: sunshineRealH.url,
        sunset: sunsetRealH.url,
        night: nightRealH.url,
      },
    },
    mosaic: {
      vertical: {
        // NOTE: the uploaded vertical mosaic assets were mislabeled — the file
        // named "sunshine" is actually the dusk image, and the file named
        // "sunset" is the bright daylight image. Swap them at the mapping
        // layer so the visible phase matches the game phase.
        sunshine: sunsetMosaicV.url,
        sunset: sunshineMosaicV.url,
        night: nightMosaicV.url,
      },
      horizontal: {
        sunshine: sunshineMosaicH.url,
        sunset: sunsetMosaicH.url,
        night: nightMosaicH.url,
      },
    },
  },
};

export function getSceneImage(
  day: SceneDay,
  variant: SceneVariant,
  orientation: SceneOrientation,
  phase: ScenePhase,
): string | null {
  return SCENES[day]?.[variant]?.[orientation]?.[phase] ?? null;
}

export const AVAILABLE_SCENE_DAYS: SceneDay[] = [1];

/** Every scenario image of the game, for keeping a copy on the device. */
export function allSceneImages(): string[] {
  const urls = new Set<string>();
  for (const day of Object.values(SCENES)) {
    for (const variant of Object.values(day ?? {})) {
      for (const slot of Object.values(variant)) {
        for (const url of Object.values(slot ?? {})) if (url) urls.add(url);
      }
    }
  }
  return [...urls];
}
/** Colores dominantes (cielo, horizonte, suelo) de cada fase de un día. Se
 *  pintan como degradado mientras la foto del escenario termina de llegar,
 *  para que nunca se vea una pantalla negra. */
const SCENE_COLORS: Partial<Record<SceneDay, Record<ScenePhase, [string, string, string]>>> = {
  1: {
    sunshine: ["#37a3d3", "#90adb4", "#8b7965"],
    sunset: ["#04417a", "#8f6331", "#371409"],
    night: ["#01193f", "#264867", "#121c24"],
  },
};

export function getSceneGradient(day: SceneDay, phase: ScenePhase): string | null {
  const c = SCENE_COLORS[day]?.[phase];
  return c ? `linear-gradient(180deg, ${c[0]} 0%, ${c[1]} 55%, ${c[2]} 100%)` : null;
}

export const SCENE_PHASES: readonly ScenePhase[] = ["sunshine", "sunset", "night"];

export function currentSceneOrientation(): SceneOrientation {
  if (typeof window === "undefined") return "horizontal";
  return window.innerHeight > window.innerWidth ? "vertical" : "horizontal";
}

/* ---------------- Precarga ---------------- */

// Imágenes ya pedidas. Guardar el objeto las mantiene decodificadas en
// memoria, así la partida las pinta en el primer fotograma.
const requested = new Map<string, HTMLImageElement>();
const ready = new Set<string>();

/** true si la imagen ya está descargada y lista para pintarse. */
export function isSceneImageReady(url: string): boolean {
  return ready.has(url);
}

export function markSceneImageReady(url: string): void {
  ready.add(url);
}

function requestImage(url: string, priority: "high" | "low"): void {
  if (typeof window === "undefined" || requested.has(url)) return;
  const img = new Image();
  img.decoding = "async";
  img.fetchPriority = priority;
  img.onload = () => {
    const done = () => ready.add(url);
    if (typeof img.decode === "function") img.decode().then(done, done);
    else done();
  };
  img.src = url;
  requested.set(url, img);
}

/** Descarga por adelantado las imágenes de un escenario. Las fases de
 *  `first` van con prioridad alta; el resto se pide después, cuando el
 *  navegador está libre, para no competir por la conexión. Devuelve una
 *  función que cancela la parte aplazada. */
export function preloadScene(
  day: SceneDay,
  variant: SceneVariant,
  orientation: SceneOrientation,
  first: readonly ScenePhase[],
): () => void {
  if (typeof window === "undefined") return () => {};
  const rest: string[] = [];
  for (const phase of SCENE_PHASES) {
    const url = getSceneImage(day, variant, orientation, phase);
    if (!url) continue;
    if (first.includes(phase)) requestImage(url, "high");
    else rest.push(url);
  }
  if (rest.length === 0) return () => {};
  const timer = window.setTimeout(() => {
    for (const url of rest) requestImage(url, "low");
  }, 1200);
  return () => window.clearTimeout(timer);
}
