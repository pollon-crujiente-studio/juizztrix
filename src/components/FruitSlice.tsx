import fruitAtlas from "@/assets/juizztrix-real-fruits.webp.asset.json";
import { memo, useId } from "react";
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

/** Lit cut-fruit illustrations. Gradients and deterministic pulp detail, no
 * SVG filters or raster requests per cell; every instance has unique paint IDs. */
export default memo(function FruitSlice({ fruit, size = 48, className = "", faded }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const s = STYLES[fruit];
  const sprites: FruitId[] = ["lemon","orange","lime","grapefruit","watermelon","melon","kiwi","pineapple","peach","banana","mango","avocado"];
  const sprite=sprites.indexOf(fruit);
  if(sprite>=0) return <svg viewBox={`${sprite%4*256} ${Math.floor(sprite/4)*256} 256 256`} width={size} height={size}
    className={`fruit-art ${className}`} style={{opacity:faded ? .5 : 1, overflow:"hidden"}} role="img" aria-label={s.label}>
    <image href={fruitAtlas.url} width="1024" height="768"/>
  </svg>;
  const paint = (key: string) => `url(#${id}-${key})`;
  const citrus = ["orange", "lemon", "lime", "grapefruit"].includes(fruit);
  const wedge = fruit === "watermelon" || fruit === "melon";
  const pear = fruit === "avocado";
  const oval = fruit === "mango";
  const outline = wedge ? "M8 30 Q50 -1 92 30 L51 91 Z" : pear ? "M50 4 C66 4 65 25 78 41 C105 80 82 97 50 97 C18 97 -5 80 22 41 C35 25 34 4 50 4Z" : oval ? "M26 10 C60 -7 97 14 96 45 C97 73 66 99 35 96 C3 92 -7 39 26 10Z" : "M50 3a47 47 0 1 0 0 94a47 47 0 1 0 0-94Z";
  return <svg viewBox="0 0 100 100" width={size} height={size} className={`fruit-art ${className}`}
    style={{ opacity: faded ? 0.5 : 1 }} role="img" aria-label={s.label}>
    <defs>
      <radialGradient id={`${id}-flesh`} cx="34%" cy="28%" r="76%">
        <stop stopColor={s.flesh2}/><stop offset=".45" stopColor={s.flesh}/><stop offset="1" stopColor={s.rind}/>
      </radialGradient>
      <linearGradient id={`${id}-rind`} x2=".8" y2="1"><stop stopColor={s.flesh}/><stop offset=".6" stopColor={s.rind}/><stop offset="1" stopColor={s.rind}/></linearGradient>
      <radialGradient id={`${id}-pit`} cx="30%" cy="24%"><stop stopColor="oklch(.7 .12 60)"/><stop offset=".6" stopColor="oklch(.45 .11 45)"/><stop offset="1" stopColor="oklch(.27 .055 40)"/></radialGradient>
      <linearGradient id={`${id}-light`} x2=".8" y2="1"><stop stopColor="oklch(1 0 0 / .7)"/><stop offset=".38" stopColor="oklch(1 0 0 / 0)"/><stop offset="1" stopColor="oklch(.1 .02 230 / .2)"/></linearGradient>
      <clipPath id={`${id}-clip`}><path d={outline}/></clipPath>
    </defs>
    <path d={outline} transform="translate(0 1.5)" fill="oklch(.15 .02 230 / .28)"/>
    <path d={outline} fill={paint("rind")}/>
    <g clipPath={paint("clip")}>
      {wedge ? <>
        <path d="M11 32 Q50 4 89 32 L51 87Z" fill="oklch(.95 .07 115)"/>
        <path d="M16 34 Q50 11 84 34 L51 83Z" fill={paint("flesh")}/>
        {fruit === "watermelon" ? [ [31,35], [52,28], [70,37], [44,52], [58,59] ].map(([x,y],i) => <ellipse key={i} cx={x} cy={y} rx="1.6" ry="3.4" transform={`rotate(${i*28-35} ${x} ${y})`} fill="oklch(.24 .04 30)"/>) : <path d="M33 38Q50 27 67 38L51 68Z" fill={s.flesh2} opacity=".55"/>}
      </> : <>
        <path d={outline} transform="translate(50 50) scale(.87) translate(-50 -50)" fill="oklch(.96 .045 95)"/>
        <path d={outline} transform="translate(50 50) scale(.8) translate(-50 -50)" fill={paint("flesh")}/>
      </>}
      {citrus && Array.from({length:10},(_,i) => {
        const a=i*Math.PI/5-Math.PI/2+.025, b=(i+1)*Math.PI/5-Math.PI/2-.025;
        const p=(t:number,r:number)=>`${50+Math.cos(t)*r},${50+Math.sin(t)*r}`;
        return <path key={i} d={`M${p(a,5)}L${p(a,38)}A38 38 0 0 1 ${p(b,38)}L${p(b,5)}Z`} fill={paint("flesh")} stroke="oklch(.98 .035 90 / .9)" strokeWidth="1.5"/>;
      })}
      {/* Fine juice vesicles: deterministic, clipped to flesh, not a filter. */}
      {Array.from({length:citrus ? 68 : 28},(_,i)=>{
        const a=i*2.39996, r=Math.sqrt((i+.5)/(citrus ? 68 : 28))*34;
        return <ellipse key={i} cx={50+Math.cos(a)*r} cy={50+Math.sin(a)*r} rx={citrus ? .8 : .65} ry={citrus ? 2.5 : .8}
          fill={i%3 ? "oklch(1 0 0 / .25)" : s.rind} opacity={i%3 ? 1 : .16} transform={`rotate(${a*180/Math.PI} ${50+Math.cos(a)*r} ${50+Math.sin(a)*r})`}/>;
      })}
      {fruit === "kiwi" && <>
        <ellipse cx="50" cy="50" rx="12" ry="16" fill={s.flesh2}/>
        {Array.from({length:22},(_,i)=>{const a=i*Math.PI/11,x=50+Math.cos(a)*24,y=50+Math.sin(a)*26;return <ellipse key={i} cx={x} cy={y} rx="1.3" ry="2.3" transform={`rotate(${a*180/Math.PI+90} ${x} ${y})`} fill="oklch(.2 .02 65)"/>;})}
      </>}
      {fruit === "pineapple" && <>
        <circle cx="50" cy="50" r="10" fill="oklch(.98 .04 95)"/>
        <circle cx="50" cy="50" r="7" fill="oklch(.92 .11 95)"/>
        {Array.from({length:16},(_,i)=> <path key={i} d="M50 18l1 19" stroke="oklch(.65 .13 85 / .3)" strokeWidth=".7" transform={`rotate(${i*22.5} 50 50)`}/>)}
      </>}
      {fruit === "peach" && <>
        <path d="M50 12Q40 32 48 42M51 65Q61 77 52 88" fill="none" stroke={s.rind} strokeWidth="1.5" opacity=".45"/>
        <ellipse cx="50" cy="50" rx="13" ry="18" fill={paint("pit")}/>
        {Array.from({length:7},(_,i)=><path key={i} d={`M${45+i%3*3} ${37+i*3}q-4 6 3 9`} fill="none" stroke="oklch(.7 .09 65 / .5)" strokeWidth="1"/>)}
      </>}
      {fruit === "banana" && <>
        <path d="M50 35Q62 45 63 58Q50 65 37 58Q39 45 50 35Z" fill="oklch(.82 .11 95 / .55)"/>
        {[ [50,43],[44,55],[56,55] ].map(([x,y],i)=><ellipse key={i} cx={x} cy={y} rx="1.5" ry="2" fill="oklch(.45 .09 65)"/>)}
      </>}
      {fruit === "mango" && <g stroke="oklch(.6 .14 60 / .45)" strokeWidth="1.2">{[30,45,60,75].map(x=><path key={x} d={`M${x} 15L${x-10} 85M15 ${x}L85 ${x+5}`} fill="none"/>)}</g>}
      {pear && <><ellipse cx="50" cy="65" rx="19" ry="21" fill={paint("pit")}/><ellipse cx="44" cy="58" rx="5" ry="7" fill="oklch(.88 .08 70 / .5)" transform="rotate(30 44 58)"/></>}
      {fruit === "dragon" && <><circle cx="50" cy="50" r="36" fill="oklch(.97 .015 320)"/>{Array.from({length:34},(_,i)=>{const a=i*2.399,r=Math.sqrt((i+.5)/34)*31;return <ellipse key={i} cx={50+Math.cos(a)*r} cy={50+Math.sin(a)*r} rx=".9" ry="1.5" fill="oklch(.25 .015 280)"/>;})}</>}
      {fruit === "rainbow" && <>{["#ff978a","#ffc55e","#ffe879","#a3dc7c","#6fd2ed","#bc94ec"].map((c,i)=><path key={i} d={`M50 50L${50+Math.cos(i*Math.PI/3)*40} ${50+Math.sin(i*Math.PI/3)*40}A40 40 0 0 1 ${50+Math.cos((i+1)*Math.PI/3)*40} ${50+Math.sin((i+1)*Math.PI/3)*40}Z`} fill={c}/>)}</>}
      {fruit === "coconut" && <><circle cx="50" cy="50" r="35" fill="oklch(.97 .012 80)"/><circle cx="50" cy="50" r="27" fill="oklch(.88 .02 85)"/><ellipse cx="44" cy="44" rx="20" ry="19" fill="oklch(.98 .01 80)"/></>}
      <path d={outline} fill={paint("light")}/>
      <path d="M19 40Q24 16 46 13" fill="none" stroke="oklch(1 0 0 / .65)" strokeWidth="2" strokeLinecap="round"/>
      {citrus && <circle cx="50" cy="50" r="3.5" fill="oklch(.98 .035 95)"/>}
    </g>
  </svg>;
});
