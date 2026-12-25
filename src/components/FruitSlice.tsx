import fruitAtlas from "@/assets/juizztrix-wet-fruits.webp.asset.json";
import specialAtlas from "@/assets/juizztrix-special-fruits.webp.asset.json";
import { memo } from "react";
import type { FruitId } from "@/game/types";

interface Props {
  fruit: FruitId;
  size?: number;
  className?: string;
  faded?: boolean;
}

/** `tone` is the fruit's juice colour: glass liquid, recipe tints, halos. */
const STYLES: Record<FruitId, { tone: string; label: string }> = {
  orange: { tone: "var(--fruit-orange)", label: "Naranja" },
  kiwi: { tone: "oklch(0.82 0.16 135)", label: "Kiwi" },
  watermelon: { tone: "var(--fruit-watermelon)", label: "Sandía" },
  lemon: { tone: "var(--fruit-lemon)", label: "Limón" },
  melon: { tone: "oklch(0.88 0.13 140)", label: "Melón" },
  grapefruit: { tone: "var(--fruit-grapefruit)", label: "Pomelo" },
  lime: { tone: "oklch(0.86 0.18 135)", label: "Lima" },
  pineapple: { tone: "oklch(0.9 0.18 95)", label: "Piña" },
  peach: { tone: "oklch(0.86 0.13 50)", label: "Melocotón" },
  banana: { tone: "oklch(0.95 0.1 95)", label: "Plátano" },
  mango: { tone: "oklch(0.85 0.18 75)", label: "Mango" },
  avocado: { tone: "oklch(0.85 0.12 120)", label: "Aguacate" },
  dragon: { tone: "oklch(0.92 0.04 300)", label: "Fruta del Dragón" },
  rainbow: { tone: "oklch(0.92 0.05 320)", label: "Sorbete Arcoíris" },
  coconut: { tone: "oklch(0.97 0.01 80)", label: "Coco" },
};

const CELL = 256;
/** Where each fruit sits in its sheet, in reading order. */
const SHEETS = [
  { url: fruitAtlas.url, cols: 4, rows: 3, fruits: ["lemon", "orange", "lime", "grapefruit", "watermelon", "melon", "kiwi", "pineapple", "peach", "banana", "mango", "avocado"] },
  { url: specialAtlas.url, cols: 2, rows: 2, fruits: ["dragon", "rainbow", "coconut"] },
] as const satisfies readonly { url: string; cols: number; rows: number; fruits: readonly FruitId[] }[];

export function fruitLabel(f: FruitId) {
  return STYLES[f].label;
}

export function fruitColor(f: FruitId) {
  return STYLES[f].tone;
}

/** One cell of a sprite sheet; the sheet is one cached request for every copy. */
export function SheetCell({ url, cols, rows, index, size, className = "", faded = false, label }: {
  url: string; cols: number; rows: number; index: number; size: number; className?: string; faded?: boolean; label?: string;
}) {
  return <svg viewBox={`${(index % cols) * CELL} ${Math.floor(index / cols) * CELL} ${CELL} ${CELL}`} width={size} height={size}
    className={`fruit-art ${className}`} style={{ opacity: faded ? 0.5 : 1, overflow: "hidden" }}
    role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <image href={url} width={cols * CELL} height={rows * CELL}/>
  </svg>;
}

/** The three ice cubes that share the special-fruit sheet. */
export function IceCubes({ size }: { size: number }) {
  return <SheetCell url={specialAtlas.url} cols={2} rows={2} index={3} size={size}/>;
}

/** Wet, sunlit cut fruit. Every fruit, special ones included, is a sheet cell. */
export default memo(function FruitSlice({ fruit, size = 48, className = "", faded }: Props) {
  for (const sheet of SHEETS) {
    const index = (sheet.fruits as readonly FruitId[]).indexOf(fruit);
    if (index >= 0) return <SheetCell url={sheet.url} cols={sheet.cols} rows={sheet.rows} index={index} size={size}
      className={className} faded={faded ?? false} label={STYLES[fruit].label}/>;
  }
  return null;
});
