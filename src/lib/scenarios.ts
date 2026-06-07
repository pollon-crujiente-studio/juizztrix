import sunshineMosaicV from "@/assets/scenes/monday_vertical_sunshine_mosaic.avif.asset.json";
import sunsetMosaicV from "@/assets/scenes/monday_vertical_sunset_mosaic.avif.asset.json";
import nightMosaicV from "@/assets/scenes/monday_vertical_night_mosaic.avif.asset.json";
import sunshineRealV from "@/assets/scenes/monday_vertical_sunshine_real.avif.asset.json";
import sunsetRealV from "@/assets/scenes/monday_vertical_sunset_real.avif.asset.json";
import nightRealV from "@/assets/scenes/monday_vertical_night_real.avif.asset.json";
import sunshineRealH from "@/assets/scenes/monday_horizontal_sunshine_real.png.asset.json";
import sunsetRealH from "@/assets/scenes/monday_horizontal_sunset_real.png.asset.json";
import nightRealH from "@/assets/scenes/monday_horizontal_night_real.png.asset.json";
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