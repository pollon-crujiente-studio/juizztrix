import glassAsset from "@/assets/juizztrix-tumbler.webp.asset.json";
import strawAsset from "@/assets/juizztrix-paper-straw.webp.asset.json";
import { useId, type CSSProperties } from "react";
import type { Player, FruitId } from "@/game/types";
import FruitSlice, { fruitLabel, IceCubes } from "./FruitSlice";

interface Props {
  player: Player; score: number; max: number; active: boolean;
  fruitColor: string; name: string; fruit: FruitId; compact?: boolean;
}

// The glass is ONE picture. Everything below is measured on that picture, so
// the drink, the straw and the garnish sit inside it instead of beside it.
const GLASS = { x: 26, y: 50, w: 98, h: 191.7 };
/** Front half of the rim, left to right. */
const RIM_FRONT = "M26 57A48.9 6.6 0 0 0 123.8 57";
/** Outline of the glass below the front rim. */
const BODY = `${RIM_FRONT}L107 236Q75 246 43 236Z`;
/** Hollow of the glass: inside the walls, above the thick base. */
const INNER = "M28.3 57A46.6 6.2 0 0 1 121.5 57L105 215.4A30.2 4 0 0 1 44.8 215.4Z";
/** Everything above the front rim: what sticks out of the glass is drawn here. */
const ABOVE_RIM = "M-60 -60H210V57H123.8A48.9 6.6 0 0 1 26 57H-60Z";
const EMPTY_Y = 203;
const FULL_Y = 78;
const BUBBLES: [number, number, number][] = [[52, 22, 1.6], [70, 46, 1.1], [93, 30, 1.4], [61, 74, 1.2], [84, 92, 1.7], [99, 64, 1], [57, 104, 1.1]];
// Paper straw: its picture is 38x840 px inside a 46 px wide half of the sheet.
const STRAW = { w: 10.9, h: 199, x: 42.5, y: 14.8, lean: -15 };

/** A player's frosted lounge panel. Only the liquid transform moves on score. */
export default function SmoothieCup({player, score, max, active, fruitColor, name, fruit, compact = false}: Props) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const fill = Math.min(1, Math.max(0, score / max));
  const liquidTop = EMPTY_Y - fill * (EMPTY_Y - FULL_Y);
  // The glass narrows towards the base, so the surface narrows with the level.
  const surface = 46.6 - (liquidTop - 57) * 0.1035;
  const level: CSSProperties = {transform:`translate3d(0, ${liquidTop}px, 0)`,transition:"transform 650ms cubic-bezier(.2,.8,.2,1)"};
  // Player 2 mirrors the straw and the garnish: straw outwards, fruit towards the board.
  const mirror = player === 2 ? "translate(150 0) scale(-1 1)" : undefined;
  const half = (side: 0 | 1) => <svg x={-STRAW.w / 2} y="0" width={STRAW.w} height={STRAW.h} viewBox={`${side * 46} 0 46 840`} preserveAspectRatio="none">
    <image href={strawAsset.url} width="92" height="840"/>
  </svg>;
  // White paper with its own shading, then the stripes dyed with the fruit colour.
  const straw = <g transform={`translate(${STRAW.x} ${STRAW.y}) rotate(${STRAW.lean})`}>
    {half(0)}
    <rect x={-STRAW.w / 2} y="0" width={STRAW.w} height={STRAW.h} mask={`url(#${id}-stripes)`}
      style={{fill:`color-mix(in oklab, ${fruitColor} 86%, oklch(.42 .12 50))`, mixBlendMode:"multiply"}}/>
  </g>;
  const garnish = <g transform="translate(97 27) rotate(14 27 27)"><FruitSlice fruit={fruit} size={54}/></g>;
  return <section className="lounge-player" data-active={active} data-compact={compact} data-player={player}
    style={{"--fruit-tone":fruitColor} as CSSProperties} aria-label={`${name}: ${score} de ${max} smoothies`}>
    <div className="lounge-player-heading">
      <div className="lounge-medallion"><FruitSlice fruit={fruit} size={44}/></div>
      <div className="min-w-0"><div className="lounge-player-name text-display" title={name}>{name}</div><div className="lounge-player-fruit">{fruitLabel(fruit)}</div></div>
    </div>
    <div className="lounge-player-turn" aria-hidden={!active}>{active ? "TURNO ACTUAL" : "\u00a0"}</div>
    <div className="lounge-cup-art">
      <svg viewBox="0 0 150 250" className="smoothie-glass" role="img" aria-label={`Vaso de ${fruitLabel(fruit)}`}>
        <defs>
          <clipPath id={`${id}-inner`}><path d={INNER}/></clipPath>
          <clipPath id={`${id}-outside`}><path clipRule="evenodd" d={`M-60 -60H210V310H-60Z${BODY}`}/></clipPath>
          <clipPath id={`${id}-above`}><path d={ABOVE_RIM}/></clipPath>
          <mask id={`${id}-stripes`} maskUnits="userSpaceOnUse" x={-STRAW.w / 2} y="0" width={STRAW.w} height={STRAW.h}>{half(1)}</mask>
          <linearGradient id={`${id}-juice`}>
            <stop offset="0" style={{stopColor:`color-mix(in oklab, ${fruitColor} 66%, black)`}}/>
            <stop offset=".22" style={{stopColor:fruitColor}}/>
            <stop offset=".56" style={{stopColor:`color-mix(in oklab, ${fruitColor} 84%, white)`}}/>
            <stop offset="1" style={{stopColor:`color-mix(in oklab, ${fruitColor} 60%, black)`}}/>
          </linearGradient>
          <linearGradient id={`${id}-depth`} x2="0" y2="1">
            <stop offset="0" stopColor="white" stopOpacity=".2"/><stop offset=".22" stopColor="white" stopOpacity="0"/>
            <stop offset="1" stopColor="black" stopOpacity=".3"/>
          </linearGradient>
        </defs>
        <ellipse cx="75" cy="241" rx="40" ry="5" fill="black" opacity=".22"/>
        {/* The drink */}
        <g clipPath={`url(#${id}-inner)`}>
          <g style={level}>
            <rect x="20" y="0" width="110" height="170" fill={`url(#${id}-juice)`}/>
            <rect x="20" y="0" width="110" height="170" fill={`url(#${id}-depth)`}/>
            <ellipse cx="75" cy="0" rx={surface} ry={surface * 0.13} style={{fill:`color-mix(in oklab, ${fruitColor} 72%, white)`}}/>
            <ellipse cx="75" cy="-.5" rx={surface * 0.78} ry={surface * 0.075} fill="white" opacity=".3"/>
          </g>
        </g>
        {/* Straw: standing in the drink, behind the front of the glass */}
        <g transform={mirror}>{straw}</g>
        <g clipPath={`url(#${id}-inner)`}>
          <g style={level}>
            {/* The drink in front of the straw tints the part that is under the surface */}
            <path d={`M${75 - surface} 0A${surface} ${surface * 0.13} 0 0 0 ${75 + surface} 0V170H${75 - surface}Z`} fill={`url(#${id}-juice)`} opacity=".62"/>
            {BUBBLES.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="white" opacity=".5"/>)}
            <g transform="translate(55 -17)" opacity=".92"><IceCubes size={40}/></g>
          </g>
        </g>
        {/* Garnish, inner half: seen through the glass */}
        <g transform={mirror}>{garnish}</g>
        <image href={glassAsset.url} x={GLASS.x} y={GLASS.y} width={GLASS.w} height={GLASS.h} preserveAspectRatio="none"/>
        {/* What sticks out over the rim sits in front of the far side of the glass */}
        <g transform={mirror}>
          <g clipPath={`url(#${id}-above)`}>{straw}</g>
          <g clipPath={`url(#${id}-outside)`}>{garnish}</g>
        </g>
      </svg>
    </div>
  </section>;
}
