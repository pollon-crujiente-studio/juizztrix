import sunshineMosaicV from "@/assets/scenes/monday_vertical_sunshine_mosaic.avif.asset.json";
import sunsetMosaicV from "@/assets/scenes/monday_vertical_sunset_mosaic.avif.asset.json";
import sunshineRealH from "@/assets/scenes/monday_horizontal_sunshine_real_monday.png.asset.json";
import sunsetRealH from "@/assets/scenes/monday_horizontal_sunset_real_monday.png.asset.json";
import nightRealH from "@/assets/scenes/monday_horizontal_night_real_monday.png.asset.json";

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
      // Vertical real Monday: imágenes vacías al subir; faltan.
      vertical: {},
      horizontal: {
        sunshine: sunshineRealH.url,
        sunset: sunsetRealH.url,
        night: nightRealH.url,
      },
    },
    mosaic: {
      vertical: {
        sunshine: sunshineMosaicV.url,
        sunset: sunsetMosaicV.url,
        // night mosaic vertical: archivo subido vacío -> falta.
      },
      // horizontal mosaic: faltan todas.
      horizontal: {},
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