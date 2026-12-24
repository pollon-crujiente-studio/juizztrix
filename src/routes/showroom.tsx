import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Sun, Sunset, Moon } from "lucide-react";
import { SceneBackground } from "@/components/SceneBackground";
import BoardView, { type BoardSkin } from "@/components/Board";
import MatchLayout from "@/components/game/MatchLayout";
import { pickArenaLayout } from "@/components/game/arenaLayout";
import { useMobileMode } from "@/hooks/use-mobile-mode";
import SmoothieCup from "@/components/SmoothieCup";
import RecipeCard from "@/components/RecipeCard";
import { fruitColor } from "@/components/FruitSlice";
import { TETROMINOES } from "@/game/tetrominoes";
import type { FruitId, GameState } from "@/game/types";

export const Route = createFileRoute("/showroom")({
  head:()=>({meta:[{title:"Costa de cristal · JuizzTrix!"},{name:"description",content:"Prueba la iluminación de día, tarde y noche y las bandejas de JuizzTrix."},{property:"og:title",content:"Costa de cristal · JuizzTrix!"},{property:"og:description",content:"Cristal esmerilado, fruta fresca y un lounge a pie de playa."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"},{name:"robots",content:"noindex"}]}),
  component:Showroom,
});
const phases=["sunshine","sunset","night"] as const;
const names=["Día","Tarde","Noche"];
const icons=[Sun,Sunset,Moon];
function Showroom(){
  const [phase,setPhase]=useState<0|1|2>(0);
  const [skin,setSkin]=useState<BoardSkin>("glass");
  const [turn,setTurn]=useState<1|2>(1);
  const {vw,vh}=useMobileMode();
  const {layout,compact}=pickArenaLayout(vw,vh);
  const state=useMemo<GameState>(()=>({
    board:Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>{
      const a=[0,2,3,7,8,11,14,16,18,23,24,26,28,31,33,35,37,38,40,42,44,45,46,48];
      const i=y*7+x;
      return a.includes(i) ? {owner:i%2 ? 1 : 2,fruit:(["orange","kiwi","watermelon","melon","lemon","grapefruit"] as FruitId[])[i%6]!} : null;
    })),current:turn,players:{1:{fruit:"orange",score:2},2:{fruit:"kiwi",score:1}},sharedHand:[TETROMINOES.L,TETROMINOES.T,TETROMINOES.S],phase:phase===0 ? "twilight" : "night",winner:null,flipsThisTurn:0,message:"",mode:"classic",
  }),[phase,turn]);
  useEffect(()=>{
    const root=document.documentElement,prev=root.dataset["phase"];
    root.dataset["phase"]=phase===0 ? "twilight" : phase===1 ? "night" : "finale";
    return ()=>{if(prev===undefined)delete root.dataset["phase"];else root.dataset["phase"]=prev;};
  },[phase]);
  const PhaseIcon=icons[phase]!;
  return <main className="game-root arena lounge-lab select-none">
    <SceneBackground day={1} variant="real" phase={phases[phase]}/>
    <MatchLayout layout={layout} compact={compact} phase={phases[phase]}
      header={<><div className="lounge-header-side"><Link to="/" className="lounge-button lounge-lab-back"><ArrowLeft size={18}/><span>Volver al juego</span></Link></div>
        <div className="lounge-lab-phases glass-board" aria-label="Iluminación de la muestra">{names.map((name,i)=><button key={name} aria-pressed={i===phase} onClick={()=>setPhase(i as 0|1|2)}><span>{name}</span></button>)}</div></>}
      left={<SmoothieCup player={1} score={2} max={5} active={turn===1} fruitColor={fruitColor("orange")} fruit="orange" name="DJ Orange" compact={compact}/>}
      right={<SmoothieCup player={2} score={1} max={5} active={turn===2} fruitColor={fruitColor("kiwi")} fruit="kiwi" name="CPU Kiwi" compact={compact}/>}
      board={<BoardView state={state} selectedShape={TETROMINOES.T} clearing={new Map()} flipping={new Set()} onPlace={()=>setTurn(turn===1 ? 2 : 1)} origin={{x:3,y:2}} onOriginChange={()=>{}} boardWidth="fit" skin={skin} previewStyle="bubble"/>}
      footer={<div className="lounge-lab-footer"><div className="lounge-recipes">{state.sharedHand.map((shape,i)=><RecipeCard key={i} shape={shape} fruit={i===1 ? "kiwi" : "orange"} color={fruitColor(i===1 ? "kiwi" : "orange")} selected={i===0} size={compact ? i===0 ? 14 : 10 : i===0 ? 28 : 20}/>)}</div>
        <div className="lounge-lab-materials">{(["glass","wood","slate"] as const).map((material,i)=><button className="lounge-button" key={material} aria-pressed={skin===material} onClick={()=>setSkin(material)}>{["Cristal","Madera","Pizarra"][i]}</button>)}</div></div>}/>
    <span className="sr-only"><PhaseIcon/>Muestra lista: {names[phase]}</span>
  </main>;
}
