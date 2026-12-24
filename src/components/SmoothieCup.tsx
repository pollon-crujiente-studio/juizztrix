import glassAsset from "@/assets/juizztrix-crystal-glass.webp.asset.json";
import { useId, type CSSProperties } from "react";
import type { Player, FruitId } from "@/game/types";
import FruitSlice, { fruitLabel } from "./FruitSlice";

interface Props {
  player: Player; score: number; max: number; active: boolean;
  fruitColor: string; name: string; fruit: FruitId; compact?: boolean;
}
/** A player's frosted lounge panel. Only the liquid transform moves on score. */
export default function SmoothieCup({player, score, max, active, fruitColor, name, fruit, compact = false}: Props) {
  const id=useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const glass="M29 69Q75 58 121 69L109 221Q75 235 41 221Z";
  const liquidTop=220-Math.min(1,Math.max(0,score/max))*136;
  const straw=player===1 ? "M82 219L70 36Q68 23 55 20L26 13" : "M68 219L80 36Q82 23 95 20L124 13";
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
          <clipPath id={`${id}-body`}><path d={glass}/></clipPath>
          <linearGradient id={`${id}-glass`}><stop stopColor="oklch(.98 .025 200 / .6)"/><stop offset=".15" stopColor="oklch(.95 .035 200 / .18)"/><stop offset=".5" stopColor="oklch(1 0 0 / .08)"/><stop offset=".85" stopColor="oklch(.88 .07 200 / .28)"/><stop offset="1" stopColor="oklch(1 0 0 / .65)"/></linearGradient>
          <linearGradient id={`${id}-juice`}><stop stopColor={fruitColor}/><stop offset=".4" stopColor={fruitColor}/><stop offset="1" stopColor="oklch(.38 .07 65)" stopOpacity=".85"/></linearGradient>
          <linearGradient id={`${id}-ice`} x2="1" y2="1"><stop stopColor="oklch(1 0 0 / .9)"/><stop offset=".45" stopColor="oklch(.98 .025 200 / .14)"/><stop offset="1" stopColor="oklch(.88 .05 200 / .6)"/></linearGradient>
          <linearGradient id={`${id}-straw`}><stop stopColor={fruitColor}/><stop offset=".45" stopColor="oklch(.98 .02 95)"/><stop offset="1" stopColor={fruitColor}/></linearGradient>
        </defs>
        <ellipse cx="75" cy="233" rx="47" ry="7" fill="oklch(.13 .03 220 / .18)"/>
        <path d={glass} fill={`url(#${id}-glass)`} stroke="oklch(.98 .02 200 / .65)" strokeWidth="1.4"/>
        <path d={straw} fill="none" stroke="oklch(.3 .04 180 / .25)" strokeWidth="9" strokeLinecap="round"/>
        <path d={straw} fill="none" stroke={`url(#${id}-straw)`} strokeWidth="6" strokeLinecap="round"/>
        <g clipPath={`url(#${id}-body)`}>
          <g style={{transform:`translate3d(0, ${liquidTop}px, 0)`,transition:"transform 650ms cubic-bezier(.2,.8,.2,1)"}}>
            <path d="M22 0Q48 -6 75 0T128 0V230H22Z" fill={`url(#${id}-juice)`}/>
            <ellipse cx="75" cy="0" rx="45" ry="7" fill={fruitColor}/>
            <ellipse cx="75" cy="0" rx="42" ry="5" fill="oklch(1 0 0 / .3)"/>
            {Array.from({length:22},(_,i)=><circle key={i} cx={38+i*17%70} cy={12+i*29%126} r={i%3 ? 1.1 : 1.7} fill="oklch(1 0 0 / .38)"/>)}
          </g>
          {[[42,82,-14],[72,77,17],[87,103,-8],[47,113,12]].map(([x,y,r],i)=><g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><rect width="27" height="25" rx="6" fill={`url(#${id}-ice)`} stroke="oklch(1 0 0 / .5)" strokeWidth="1"/><path d="M4 20V7Q4 4 8 4H20M7 8l10 10" fill="none" stroke="oklch(1 0 0 / .55)" strokeWidth="1.3"/></g>)}
          <path d="M34 73L45 215Q75 227 105 215L116 73" fill="none" stroke="oklch(1 0 0 / .45)" strokeWidth="2"/>
          <path d="M41 88L48 199M48 86L51 136" fill="none" stroke="oklch(1 0 0 / .7)" strokeWidth="3" strokeLinecap="round"/>
          <path d="M99 83L95 207" fill="none" stroke="oklch(.98 .025 200 / .35)" strokeWidth="5"/>
          {[ [55,141],[97,151],[45,176],[83,190],[99,119],[64,208] ].map(([x,y],i)=><g key={i}><ellipse cx={x} cy={y} rx={i%2 ? 2 : 2.8} ry={i%2 ? 3 : 4} fill="oklch(.98 .02 200 / .2)" stroke="oklch(1 0 0 / .65)" strokeWidth=".6"/><circle cx={x-0.5} cy={y-1} r=".7" fill="oklch(1 0 0 / .85)"/></g>)}
        </g>
        <image href={glassAsset.url} x="28" y="60" width="94" height="172" preserveAspectRatio="none"/>
        <ellipse cx="75" cy="69" rx="46" ry="9" fill="none" stroke="oklch(1 0 0 / .8)" strokeWidth="2.2"/>
        <ellipse cx="75" cy="224" rx="34" ry="7" fill={`url(#${id}-glass)`} stroke="oklch(1 0 0 / .7)" strokeWidth="1.5"/>
        <g transform={`translate(${player===1 ? 86 : 5} 38)`}><FruitSlice fruit={fruit} size={59}/></g>
      </svg>
    </div>
  </section>;
}
