import type { ReactNode } from "react";
import type { FruitId } from "@/game/types";

interface Props {
  fruit: FruitId;
  size?: number;
  className?: string;
  faded?: boolean;
}

const STYLES: Record<
  FruitId,
  { rind: string; flesh: string; flesh2: string; seed?: string; label: string }
> = {
  orange: { rind: "var(--fruit-orange-dark)", flesh: "var(--fruit-orange)", flesh2: "oklch(0.88 0.14 70)", seed: "oklch(0.95 0.06 80)", label: "Naranja" },
  kiwi: { rind: "oklch(0.4 0.08 95)", flesh: "oklch(0.82 0.16 135)", flesh2: "oklch(0.92 0.04 135)", seed: "oklch(0.2 0.04 240)", label: "Kiwi" },
  watermelon: { rind: "var(--fruit-kiwi-dark)", flesh: "var(--fruit-watermelon)", flesh2: "oklch(0.85 0.18 20)", seed: "oklch(0.2 0.05 260)", label: "Sandía" },
  lemon: { rind: "var(--fruit-lemon-dark)", flesh: "var(--fruit-lemon)", flesh2: "oklch(0.97 0.1 100)", seed: "oklch(0.97 0.08 95)", label: "Limón" },
  melon: { rind: "oklch(0.5 0.14 145)", flesh: "oklch(0.88 0.13 140)", flesh2: "oklch(0.94 0.08 140)", seed: "oklch(0.95 0.05 80)", label: "Melón" },
  grapefruit: { rind: "var(--fruit-grapefruit-dark)", flesh: "var(--fruit-grapefruit)", flesh2: "oklch(0.88 0.12 25)", seed: "oklch(0.95 0.06 30)", label: "Pomelo" },
  lime: { rind: "oklch(0.45 0.13 140)", flesh: "oklch(0.86 0.18 135)", flesh2: "oklch(0.94 0.14 130)", seed: "oklch(0.95 0.05 110)", label: "Lima" },
  pineapple: { rind: "oklch(0.55 0.13 80)", flesh: "oklch(0.9 0.18 95)", flesh2: "oklch(0.95 0.12 95)", label: "Piña" },
  peach: { rind: "oklch(0.55 0.16 35)", flesh: "oklch(0.86 0.13 50)", flesh2: "oklch(0.92 0.1 55)", label: "Melocotón" },
  banana: { rind: "oklch(0.85 0.16 95)", flesh: "oklch(0.95 0.1 95)", flesh2: "oklch(0.97 0.06 95)", label: "Plátano" },
  mango: { rind: "oklch(0.55 0.15 55)", flesh: "oklch(0.85 0.18 75)", flesh2: "oklch(0.92 0.16 85)", label: "Mango" },
  avocado: { rind: "oklch(0.25 0.05 145)", flesh: "oklch(0.85 0.12 120)", flesh2: "oklch(0.92 0.1 115)", label: "Aguacate" },
  dragon: { rind: "oklch(0.45 0.18 350)", flesh: "oklch(0.92 0.04 300)", flesh2: "oklch(0.7 0.22 350)", seed: "oklch(0.2 0.02 280)", label: "Fruta del Dragón" },
  rainbow: { rind: "oklch(0.5 0.05 280)", flesh: "oklch(0.92 0.05 320)", flesh2: "oklch(0.85 0.1 200)", label: "Sorbete Arcoíris" },
  coconut: { rind: "oklch(0.32 0.04 50)", flesh: "oklch(0.97 0.01 80)", flesh2: "oklch(0.92 0.02 80)", label: "Coco" },
};

export function fruitLabel(f: FruitId) {
  return STYLES[f].label;
}

export function fruitColor(f: FruitId) {
  return STYLES[f].flesh;
}

const INK = "var(--comic-ink, oklch(0.23 0.035 245))";
const PAPER = "var(--comic-paper, oklch(0.97 0.035 90))";
const PITH = "oklch(0.97 0.05 95)";

interface ShellProps {
  size: number;
  className?: string | undefined;
  faded?: boolean | undefined;
  label: string;
  children: ReactNode;
}

/**
 * Shared "surf-shop sticker" shell: hard ink shadow, paper die-cut ring,
 * heavy ink outline, cel-shaded crescent with hatching and a comic shine.
 * Fruit art is drawn by `children` in a 100×100 box, disk radius 48.
 * No SVG filters: up to 49 of these are on the board at once.
 */
function Sticker({ size, className, faded, label, children }: ShellProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ opacity: faded ? 0.5 : 1 }}
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id="fs-disk">
          <circle cx="50" cy="50" r="48" />
        </clipPath>
      </defs>
      {/* hard offset shadow + die-cut sticker ring */}
      <circle cx="51.5" cy="51.5" r="46" fill={INK} />
      <circle cx="48" cy="48" r="46" fill={PAPER} stroke={INK} strokeWidth="1.5" />
      <g transform="translate(48 48) scale(0.84) translate(-50 -50)">
        <g clipPath="url(#fs-disk)">
          {children}
          {/* cel shadow: lower-right crescent */}
          <path
            fillRule="evenodd"
            d="M50 2a48 48 0 1 0 0 96a48 48 0 1 0 0-96Z M41-7a48 48 0 1 0 0 96a48 48 0 1 0 0-96Z"
            fill={INK}
            opacity="0.22"
          />
          {/* hatching inside the shadow */}
          <path
            d="M80 68l7-7 M74 79l11-11 M65 88l11-11"
            fill="none"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.5"
          />
          {/* comic shine */}
          <ellipse cx="31" cy="26" rx="11" ry="4.2" transform="rotate(-38 31 26)" fill="white" opacity="0.9" />
          <circle cx="18" cy="43" r="2.6" fill="white" opacity="0.9" />
        </g>
        {/* heavy ink outline + a dry-brush scratch */}
        <circle cx="50" cy="50" r="48" fill="none" stroke={INK} strokeWidth="5" />
        <circle
          cx="50"
          cy="50"
          r="43.5"
          fill="none"
          stroke={INK}
          strokeWidth="1.2"
          strokeDasharray="9 46 4 70 14 200"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>
    </svg>
  );
}

type SpriteProps = { size: number; className?: string | undefined; faded?: boolean | undefined };

export default function FruitSlice({ fruit, size = 48, className = "", faded }: Props) {
  const s = STYLES[fruit];
  const shell = { size, className, faded };
  if (fruit === "dragon") return <DragonFruit {...shell} />;
  if (fruit === "rainbow") return <RainbowSherbet {...shell} />;
  if (fruit === "coconut") return <Coconut {...shell} />;
  if (fruit === "pineapple") return <Pineapple {...shell} />;
  if (fruit === "peach") return <Peach {...shell} />;
  if (fruit === "banana") return <Banana {...shell} />;
  if (fruit === "mango") return <Mango {...shell} />;
  if (fruit === "avocado") return <Avocado {...shell} />;

  /* ---- Kiwi: no stripes, pale heart, ring of black seeds ---- */
  if (fruit === "kiwi") {
    return (
      <Sticker {...shell} label={s.label}>
        <circle cx="50" cy="50" r="48" fill={s.rind} />
        <circle cx="50" cy="50" r="41" fill={s.flesh} stroke={INK} strokeWidth="2" />
        <ellipse cx="50" cy="50" rx="13" ry="10" fill={s.flesh2} stroke={INK} strokeWidth="1.4" />
        {Array.from({ length: 14 }).map((_, i) => {
          const a = (i / 14) * Math.PI * 2;
          const sx = 50 + Math.cos(a) * 22;
          const sy = 50 + Math.sin(a) * 22;
          return (
            <ellipse key={i} cx={sx} cy={sy} rx="2" ry="3.4" fill={INK}
              transform={`rotate(${(a * 180) / Math.PI + 90} ${sx} ${sy})`} />
          );
        })}
      </Sticker>
    );
  }

  /* ---- Watermelon: green rind, pale ring, red flesh, fat seeds ---- */
  if (fruit === "watermelon") {
    return (
      <Sticker {...shell} label={s.label}>
        <circle cx="50" cy="50" r="48" fill={s.rind} />
        <circle cx="50" cy="50" r="41.5" fill="oklch(0.94 0.1 125)" stroke={INK} strokeWidth="1.6" />
        <circle cx="50" cy="50" r="36" fill={s.flesh} stroke={INK} strokeWidth="2" />
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          const sx = 50 + Math.cos(a) * 21;
          const sy = 50 + Math.sin(a) * 21;
          return (
            <ellipse key={i} cx={sx} cy={sy} rx="3" ry="5" fill={INK}
              transform={`rotate(${(a * 180) / Math.PI + 90} ${sx} ${sy})`} />
          );
        })}
      </Sticker>
    );
  }

  /* ---- Melon: melon green with a cream seed cluster ---- */
  if (fruit === "melon") {
    return (
      <Sticker {...shell} label={s.label}>
        <circle cx="50" cy="50" r="48" fill={s.rind} />
        <circle cx="50" cy="50" r="41" fill={s.flesh} stroke={INK} strokeWidth="2" />
        <circle cx="50" cy="50" r="19" fill={s.flesh2} stroke={INK} strokeWidth="1.4" />
        {Array.from({ length: 10 }).map((_, i) => {
          const a = (i / 10) * Math.PI * 2;
          const rr = i % 2 === 0 ? 6 : 12;
          const sx = 50 + Math.cos(a) * rr;
          const sy = 50 + Math.sin(a) * rr;
          return (
            <ellipse key={i} cx={sx} cy={sy} rx="2" ry="3.2" fill={s.seed ?? PITH} stroke={INK} strokeWidth="0.9"
              transform={`rotate(${(a * 180) / Math.PI + 90} ${sx} ${sy})`} />
          );
        })}
      </Sticker>
    );
  }

  /* ---- Citrus (orange, lemon, grapefruit, lime): 8 inked wedges ---- */
  const wedges = [];
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 1) / 8) * Math.PI * 2 - Math.PI / 2;
    const r0 = 8;
    const r1 = 35;
    const p = (a: number, r: number) => `${(50 + Math.cos(a) * r).toFixed(2)},${(50 + Math.sin(a) * r).toFixed(2)}`;
    wedges.push(
      <path
        key={i}
        d={`M${p(a1, r0)} L${p(a1, r1)} A${r1},${r1} 0 0 1 ${p(a2, r1)} L${p(a2, r0)} Z`}
        fill={i % 2 === 0 ? s.flesh : s.flesh2}
        stroke={INK}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />,
    );
  }
  return (
    <Sticker {...shell} label={s.label}>
      <circle cx="50" cy="50" r="48" fill={s.rind} />
      <circle cx="50" cy="50" r="40.5" fill={PITH} stroke={INK} strokeWidth="2" />
      <g>{wedges}</g>
      <circle cx="50" cy="50" r="4" fill={PITH} stroke={INK} strokeWidth="1.2" />
    </Sticker>
  );
}

/* ---------------- DRAGON FRUIT ---------------- */
function DragonFruit(p: SpriteProps) {
  return (
    <Sticker {...p} label="Fruta del Dragón">
      <circle cx="50" cy="50" r="48" fill="oklch(0.7 0.22 350)" />
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const cx = 50 + Math.cos(a) * 40;
        const cy = 50 + Math.sin(a) * 40;
        return (
          <path key={i} d="M0,-13 Q7,-3 0,9 Q-7,-3 0,-13 Z"
            transform={`translate(${cx} ${cy}) rotate(${(a * 180) / Math.PI + 90})`}
            fill="oklch(0.74 0.18 145)" stroke={INK} strokeWidth="1.6" />
        );
      })}
      <circle cx="50" cy="50" r="31" fill="oklch(0.97 0.02 320)" stroke={INK} strokeWidth="2.2" />
      {Array.from({ length: 22 }).map((_, i) => {
        const a = i * 2.399;
        const r = Math.sqrt((i + 0.5) / 22) * 26;
        return <ellipse key={i} cx={50 + Math.cos(a) * r} cy={50 + Math.sin(a) * r} rx="1.7" ry="2.4" fill={INK} />;
      })}
    </Sticker>
  );
}

/* ---------------- RAINBOW SHERBET ---------------- */
function RainbowSherbet(p: SpriteProps) {
  const colors = [
    "oklch(0.74 0.22 25)",
    "oklch(0.83 0.19 60)",
    "oklch(0.92 0.18 98)",
    "oklch(0.82 0.2 145)",
    "oklch(0.76 0.16 230)",
    "oklch(0.72 0.2 305)",
  ];
  const sparkles = [
    { x: 30, y: 34, d: 0 },
    { x: 68, y: 40, d: 0.6 },
    { x: 50, y: 70, d: 1.2 },
    { x: 62, y: 62, d: 0.3 },
  ];
  return (
    <Sticker {...p} label="Sorbete Arcoíris">
      {colors.map((c, i) => {
        const a1 = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const a2 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2;
        const q = (a: number) => `${(50 + Math.cos(a) * 52).toFixed(2)},${(50 + Math.sin(a) * 52).toFixed(2)}`;
        return (
          <path key={i} d={`M50,50 L${q(a1)} A52,52 0 0 1 ${q(a2)} Z`} fill={c} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        );
      })}
      <path d="M22 50 Q36 30 50 50 T78 50" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
      {sparkles.map((sp, i) => (
        <g key={i} transform={`translate(${sp.x} ${sp.y})`}>
          <path d="M0,-6 L1.5,-1.5 L6,0 L1.5,1.5 L0,6 L-1.5,1.5 L-6,0 L-1.5,-1.5 Z" fill="white" stroke={INK} strokeWidth="0.8"
            style={{ animation: `rb-twinkle 1.6s ease-in-out ${sp.d}s infinite`, transformOrigin: "0 0" }} />
        </g>
      ))}
    </Sticker>
  );
}

/* ---------------- COCONUT ---------------- */
function Coconut(p: SpriteProps) {
  return (
    <Sticker {...p} label="Coco">
      <circle cx="50" cy="50" r="48" fill="oklch(0.42 0.07 50)" />
      <g stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity="0.75">
        {Array.from({ length: 14 }).map((_, i) => {
          const a = (i / 14) * Math.PI * 2;
          const r1 = 37 + ((i * 7) % 5);
          return <line key={i} x1={50 + Math.cos(a) * r1} y1={50 + Math.sin(a) * r1} x2={50 + Math.cos(a) * 47} y2={50 + Math.sin(a) * 47} />;
        })}
      </g>
      <circle cx="50" cy="50" r="34" fill="oklch(0.28 0.04 45)" stroke={INK} strokeWidth="1.6" />
      <circle cx="50" cy="50" r="28.5" fill="oklch(0.98 0.01 80)" stroke={INK} strokeWidth="2" />
      <circle cx="42" cy="45" r="3" fill={INK} />
      <circle cx="58" cy="45" r="3" fill={INK} />
      <circle cx="50" cy="59" r="3" fill={INK} />
    </Sticker>
  );
}

/* ---------------- PINEAPPLE ---------------- */
function Pineapple(p: SpriteProps) {
  const lines = [];
  for (let i = -4; i <= 4; i++) {
    lines.push(<line key={`a${i}`} x1={10} y1={50 + i * 10} x2={90} y2={50 + i * 10 + 30} />);
    lines.push(<line key={`b${i}`} x1={10} y1={50 + i * 10 + 30} x2={90} y2={50 + i * 10} />);
  }
  return (
    <Sticker {...p} label="Piña">
      <defs>
        <clipPath id="pn-c">
          <circle cx="50" cy="50" r="40" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill="oklch(0.58 0.13 75)" />
      <circle cx="50" cy="50" r="41" fill="oklch(0.9 0.18 95)" />
      <g clipPath="url(#pn-c)" stroke="oklch(0.5 0.13 65)" strokeWidth="1.8" opacity="0.8">{lines}</g>
      <circle cx="50" cy="50" r="41" fill="none" stroke={INK} strokeWidth="2" />
      <circle cx="50" cy="50" r="9" fill="oklch(0.96 0.1 95)" stroke={INK} strokeWidth="2" />
    </Sticker>
  );
}

/* ---------------- PEACH ---------------- */
function Peach(p: SpriteProps) {
  return (
    <Sticker {...p} label="Melocotón">
      <circle cx="50" cy="50" r="48" fill="oklch(0.84 0.14 48)" />
      {/* blush */}
      <path d="M2 50a48 48 0 0 1 48-48 Q26 26 22 60 Q12 70 2 50Z" fill="oklch(0.7 0.19 25)" opacity="0.75" />
      {/* crease */}
      <path d="M50,2 Q43,28 50,50 Q57,72 50,98" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* pit */}
      <ellipse cx="50" cy="50" rx="14" ry="18" fill="oklch(0.5 0.1 40)" stroke={INK} strokeWidth="2.4" />
      {Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        return (
          <line key={i} x1={50 + Math.cos(a) * 3} y1={50 + Math.sin(a) * 4} x2={50 + Math.cos(a) * 8} y2={50 + Math.sin(a) * 12}
            stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        );
      })}
    </Sticker>
  );
}

/* ---------------- BANANA ---------------- */
function Banana(p: SpriteProps) {
  return (
    <Sticker {...p} label="Plátano">
      <circle cx="50" cy="50" r="48" fill="oklch(0.84 0.17 95)" />
      <circle cx="50" cy="50" r="40.5" fill="oklch(0.96 0.08 95)" stroke={INK} strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <line key={i} x1={50 + Math.cos(a) * 16} y1={50 + Math.sin(a) * 16} x2={50 + Math.cos(a) * 34} y2={50 + Math.sin(a) * 34}
            stroke="oklch(0.8 0.13 90)" strokeWidth="1.6" strokeLinecap="round" />
        );
      })}
      {/* three-lobed heart with its seeds */}
      <path d="M50 37 Q60 47 62 58 Q50 62 38 58 Q40 47 50 37Z" fill="oklch(0.9 0.12 92)" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="50" cy="44" r="2.6" fill={INK} />
      <circle cx="44" cy="55" r="2.6" fill={INK} />
      <circle cx="56" cy="55" r="2.6" fill={INK} />
    </Sticker>
  );
}

/* ---------------- MANGO ---------------- */
function Mango(p: SpriteProps) {
  return (
    <Sticker {...p} label="Mango">
      <circle cx="50" cy="50" r="48" fill="oklch(0.85 0.19 78)" />
      {/* red blush */}
      <path d="M98 50a48 48 0 0 1-48 48 Q70 80 76 58 Q84 40 98 50Z" fill="oklch(0.62 0.22 28)" opacity="0.8" />
      {/* large flat pit */}
      <ellipse cx="50" cy="51" rx="17" ry="22" fill="oklch(0.92 0.07 92)" stroke={INK} strokeWidth="2.4" />
      {Array.from({ length: 5 }).map((_, i) => (
        <line key={i} x1={50} y1={36 + i * 7} x2={50 + (i % 2 ? 11 : -11)} y2={40 + i * 7}
          stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
      ))}
    </Sticker>
  );
}

/* ---------------- AVOCADO ---------------- */
function Avocado(p: SpriteProps) {
  return (
    <Sticker {...p} label="Aguacate">
      <circle cx="50" cy="50" r="48" fill="oklch(0.3 0.06 145)" />
      <circle cx="50" cy="50" r="41.5" fill="oklch(0.82 0.14 122)" stroke={INK} strokeWidth="2" />
      <circle cx="50" cy="50" r="32" fill="oklch(0.92 0.12 112)" />
      <circle cx="50" cy="50" r="17" fill="oklch(0.52 0.12 55)" stroke={INK} strokeWidth="2.6" />
      <ellipse cx="44" cy="44" rx="5" ry="2.6" transform="rotate(-35 44 44)" fill="white" opacity="0.6" />
    </Sticker>
  );
}
