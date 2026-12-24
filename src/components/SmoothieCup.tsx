import { useId, type CSSProperties } from "react";
import type { Player, FruitId } from "@/game/types";
import FruitSlice, { fruitLabel } from "./FruitSlice";

interface Props {
  player: Player; score: number; max: number; active: boolean;
  fruitColor: string; name: string; fruit: FruitId; compact?: boolean;
}

// One glass, one silhouette: every layer below is drawn from these paths.
const RIM_FRONT = "M27 70A48 9 0 0 0 123 70";
const BODY = `${RIM_FRONT}L110 220A35 7 0 0 1 40 220Z`;
const INNER = "M30.5 71A44.5 8 0 0 0 119.5 71L107.5 211A32.5 6 0 0 1 42.5 211Z";
const BASE = "M42.5 211A32.5 6 0 0 0 107.5 211L110 220A35 7 0 0 1 40 220Z";
// Long straw: rests on the bottom, leans on the rim and bends away from the board.
const STRAW = "M91 207L57 37Q54.5 24 42 21L22 16";
const EMPTY_Y = 198;
const FULL_Y = 84;
const ICE: [number, number, number][] = [[47, -11, -13], [68, -15, 9], [87, -8, -7]];
const BUBBLES: [number, number, number][] = [[52, 22, 1.6], [70, 46, 1.1], [93, 30, 1.4], [61, 74, 1.2], [84, 92, 1.7], [99, 64, 1], [47, 104, 1.1]];
const DROPS: [number, number][] = [[39, 118], [45, 163], [104, 132], [99, 181], [52, 196], [108, 98]];

/** A player's frosted lounge panel. Only the liquid transform moves on score. */
export default function SmoothieCup({player, score, max, active, fruitColor, name, fruit, compact = false}: Props) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const fill = Math.min(1, Math.max(0, score / max));
  const liquidTop = EMPTY_Y - fill * (EMPTY_Y - FULL_Y);
  // The glass narrows towards the base, so the surface narrows with the level.
  const surface = 44.5 - ((liquidTop - 71) / 140) * 12;
  // Player 2 mirrors the straw and the garnish: straw outwards, fruit towards the board.
  const mirror = player === 2 ? "translate(150 0) scale(-1 1)" : undefined;
  const garnish = <g transform="translate(93 35) rotate(14 29 29)"><FruitSlice fruit={fruit} size={58}/></g>;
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
          <linearGradient id={`${id}-sheen`}>
            <stop offset="0" stopColor="white" stopOpacity=".42"/><stop offset=".1" stopColor="white" stopOpacity=".1"/>
            <stop offset=".5" stopColor="white" stopOpacity=".02"/><stop offset=".88" stopColor="white" stopOpacity=".1"/>
            <stop offset="1" stopColor="white" stopOpacity=".36"/>
          </linearGradient>
          <linearGradient id={`${id}-juice`}>
            <stop offset="0" style={{stopColor:`color-mix(in oklab, ${fruitColor} 68%, black)`}}/>
            <stop offset=".24" style={{stopColor:fruitColor}}/>
            <stop offset=".58" style={{stopColor:`color-mix(in oklab, ${fruitColor} 82%, white)`}}/>
            <stop offset="1" style={{stopColor:`color-mix(in oklab, ${fruitColor} 62%, black)`}}/>
          </linearGradient>
          <linearGradient id={`${id}-depth`} x2="0" y2="1">
            <stop offset="0" stopColor="white" stopOpacity=".16"/><stop offset=".25" stopColor="white" stopOpacity="0"/>
            <stop offset="1" stopColor="black" stopOpacity=".26"/>
          </linearGradient>
          <linearGradient id={`${id}-base`} x2="0" y2="1">
            <stop offset="0" stopColor="white" stopOpacity=".62"/><stop offset="1" stopColor="white" stopOpacity=".2"/>
          </linearGradient>
          <linearGradient id={`${id}-ice`} x2="1" y2="1">
            <stop offset="0" stopColor="white" stopOpacity=".95"/><stop offset=".5" stopColor="white" stopOpacity=".28"/>
            <stop offset="1" stopColor="white" stopOpacity=".7"/>
          </linearGradient>
        </defs>
        <ellipse cx="75" cy="229" rx="45" ry="6" fill="black" opacity=".2"/>
        {/* Back wall and the far half of the rim */}
        <path d={BODY} fill="white" opacity=".17"/>
        <ellipse cx="75" cy="70" rx="48" ry="9" fill="white" fillOpacity=".14" stroke="white" strokeOpacity=".6" strokeWidth="1.2"/>
        <ellipse cx="75" cy="70.6" rx="44.5" ry="7.4" fill="none" stroke="white" strokeOpacity=".45" strokeWidth=".9"/>
        {/* Straw: inside the glass, so the drink and the front wall are drawn over it */}
        <g transform={mirror} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={STRAW} strokeWidth="8.4" style={{stroke:`color-mix(in oklab, ${fruitColor} 55%, black)`}}/>
          <path d={STRAW} strokeWidth="6.2" style={{stroke:`color-mix(in oklab, ${fruitColor} 72%, white)`}}/>
          <path d={STRAW} strokeWidth="1.7" stroke="white" strokeOpacity=".8" transform="translate(-1.5 -.4)"/>
          <path d="M53.5 31.5l6-1.6M52.5 27.5l5.6-2.6M50 24l4.6-3.8" strokeWidth="1.1" style={{stroke:`color-mix(in oklab, ${fruitColor} 50%, black)`}} opacity=".7"/>
        </g>
        <g clipPath={`url(#${id}-inner)`}>
          <g style={{transform:`translate3d(0, ${liquidTop}px, 0)`,transition:"transform 650ms cubic-bezier(.2,.8,.2,1)"}}>
            <rect x="20" y="0" width="110" height="160" fill={`url(#${id}-juice)`} opacity=".93"/>
            <rect x="20" y="0" width="110" height="160" fill={`url(#${id}-depth)`}/>
            {BUBBLES.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="white" opacity=".45"/>)}
            <ellipse cx="75" cy="0" rx={surface} ry={surface * 0.17} style={{fill:`color-mix(in oklab, ${fruitColor} 70%, white)`}}/>
            <ellipse cx="75" cy="-.6" rx={surface * 0.8} ry={surface * 0.1} fill="white" opacity=".28"/>
            {ICE.map(([x, y, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${r} 10 9)`}>
              <rect width="20" height="18" rx="4.5" fill={`url(#${id}-ice)`} stroke="white" strokeOpacity=".75" strokeWidth=".9"/>
              <path d="M4 14V6.5Q4 4 6.5 4H14" fill="none" stroke="white" strokeOpacity=".9" strokeWidth="1.2" strokeLinecap="round"/>
            </g>)}
          </g>
        </g>
        {/* Garnish, inner half: seen through the front wall */}
        <g transform={mirror}>{garnish}</g>
        {/* Front wall: one sheen over everything inside */}
        <path d={BODY} fill={`url(#${id}-sheen)`}/>
        <path d={BASE} fill={`url(#${id}-base)`}/>
        <path d="M40 220A35 7 0 0 0 110 220" fill="none" stroke="white" strokeOpacity=".85" strokeWidth="1.4"/>
        <path d="M42.5 211A32.5 6 0 0 0 107.5 211" fill="none" stroke="white" strokeOpacity=".75" strokeWidth="1.1"/>
        <path d="M37 86L46.5 203" fill="none" stroke="white" strokeOpacity=".62" strokeWidth="4" strokeLinecap="round"/>
        <path d="M44.5 84L50 148" fill="none" stroke="white" strokeOpacity=".38" strokeWidth="1.6" strokeLinecap="round"/>
        <path d="M112.5 88L103.5 200" fill="none" stroke="white" strokeOpacity=".24" strokeWidth="3" strokeLinecap="round"/>
        {DROPS.map(([x, y], i) => <g key={i}>
          <ellipse cx={x} cy={y} rx={i % 2 ? 1.6 : 2.2} ry={i % 2 ? 2.4 : 3.2} fill="white" fillOpacity=".22" stroke="white" strokeOpacity=".6" strokeWidth=".5"/>
          <circle cx={x - 0.5} cy={y - 0.9} r=".6" fill="white" opacity=".9"/>
        </g>)}
        <path d={BODY} fill="none" stroke="black" strokeOpacity=".16" strokeWidth="2.8" strokeLinejoin="round"/>
        <path d={BODY} fill="none" stroke="white" strokeOpacity=".88" strokeWidth="1.4" strokeLinejoin="round"/>
        <path d={RIM_FRONT} fill="none" stroke="white" strokeOpacity=".95" strokeWidth="2.1" strokeLinecap="round"/>
        {/* Garnish, outer half: in front of the glass, with the wall cutting into it */}
        <g transform={mirror}>
          <g clipPath={`url(#${id}-outside)`}>{garnish}</g>
          <path d="M123 70L120.2 100" fill="none" stroke="black" strokeOpacity=".28" strokeWidth="2.6" strokeLinecap="round"/>
          <path d="M123 70L120.2 100" fill="none" stroke="white" strokeOpacity=".9" strokeWidth="1.3" strokeLinecap="round"/>
        </g>
      </svg>
    </div>
  </section>;
}
