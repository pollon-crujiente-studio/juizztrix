import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FlaskConical, Moon, RotateCw, Sun, Sunset } from "lucide-react";
import FruitSlice from "@/components/FruitSlice";

export const Route = createFileRoute("/showroom")({
  head: () => ({ meta: [
    { title: "Laboratorio de estilos · JuizzTrix" },
    { name: "description", content: "Prueba tres direcciones visuales para los botones y los indicadores de JuizzTrix." },
    { property: "og:title", content: "Laboratorio de estilos · JuizzTrix" },
    { property: "og:description", content: "Tres estilos, un mismo juego. Un showroom interactivo de JuizzTrix." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Showroom,
});

const styles = [
  { id: "candy", name: "Juicy Candy", tag: "01 / APETECIBLE", description: "Cristal de caramelo, zumo brillante y formas suaves.", detail: "Volumen · Brillos · Rebote", full: "Juicy Candy Arcade" },
  { id: "tiki", name: "Tiki Lounge", tag: "02 / TROPICAL", description: "Madera cálida, latón y una noche de coctelería.", detail: "Madera · Ámbar · Calidez", full: "Tiki Cocktail Lounge" },
  { id: "cyber", name: "Cyber Pop", tag: "03 / ELÉCTRICO", description: "Neón cítrico, contraste y carácter de recreativa.", detail: "Neón · Cómic · Precisión", full: "Cyber Retro Pop" },
] as const;
const phases = ["Sunshine", "Sunset", "Night"] as const;
const phaseIcons = [Sun, Sunset, Moon] as const;
const pieces = [[1, 3, 4, 5], [0, 3, 6, 7], [1, 2, 3, 4]];

function Showroom() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [phase, setPhase] = useState(0);
  const [player, setPlayer] = useState<1 | 2>(1);
  const [sample, setSample] = useState(0);
  const [rotations, setRotations] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  const PhaseIcon = phaseIcons[phase] ?? Sun;
  return (
    <main className="showroom-page select-none">
      <div className="showroom-shell">
        <header className="showroom-header">
          <Link to="/" className="showroom-back"><ArrowLeft size={18} /> Volver al juego</Link>
          <span className="showroom-label"><FlaskConical size={15} /> JUizzTRIX / DESIGN LAB</span>
        </header>
        <section className="showroom-heading">
          <p className="showroom-eyebrow">EL MISMO JUEGO. TRES PERSONALIDADES.</p>
          <h1>Un poco más de <em>jugo.</em></h1>
          <p>Prueba el tacto de los botones y descubre cómo podría sentirse JuizzTrix.</p>
        </section>
        <div className="showroom-controls" aria-label="Controles de la muestra">
          <button onClick={() => setPhase((phase + 1) % 3)}><PhaseIcon size={17} /> Fase: {phases[phase]} <RotateCw size={14} /></button>
          <button onClick={() => setPlayer(player === 1 ? 2 : 1)}>Turno: Jugador {player} <RotateCw size={14} /></button>
        </div>
        <div className="showroom-mobile-nav">
          <button aria-label="Estilo anterior" onClick={() => setSample((sample + 2) % 3)}><ArrowLeft size={20} /></button>
          <span>{sample + 1} / 3 · {styles[sample]?.full}</span>
          <button aria-label="Estilo siguiente" onClick={() => setSample((sample + 1) % 3)}><ArrowRight size={20} /></button>
        </div>
        <section className="showroom-gallery" aria-label="Muestras de estilos">
          {styles.map((style, index) => (
            <article key={style.id} className={`showroom-card showroom-${style.id}`} data-active={index === sample} data-phase={phase} aria-label={style.full}>
              <div className="showroom-card-title"><span>{style.tag}</span><h2>{style.name}</h2><p>{style.description}</p></div>
              <div className="showroom-stage">
                <div className="showroom-phase"><PhaseIcon size={22} /><span>{phases[phase]}</span><small>FASE {phase + 1}</small></div>
                <div className="showroom-turn" data-player={player}><FruitSlice fruit={player === 1 ? "orange" : "kiwi"} size={25} /><span>Jugador {player}<small>Tu turno · 00:24</small></span><span className="showroom-live-dot" /></div>
                <div className="showroom-board" aria-hidden="true">
                  {Array.from({ length: 49 }, (_, cell) => <div key={cell} className={([29, 30, 31, 37].includes(cell) ? "showroom-filled" : [10, 11, 18, 25].includes(cell) ? "showroom-filled opponent" : "")}>
                    {[29, 30, 31, 37, 10, 11, 18, 25].includes(cell) && <FruitSlice fruit={[10, 11, 18, 25].includes(cell) ? "kiwi" : "orange"} size={23} />}
                  </div>)}
                </div>
                <div className="showroom-recipes" aria-label="Muestra de recetas">
                  {pieces.map((piece, i) => <button key={i} disabled={i !== 0} aria-label={i === 0 ? `Girar receta ${style.name}` : `Receta siguiente ${i}`} onClick={() => setRotations(rotations + 1)}>
                    <span className="showroom-piece" style={{ transform: `rotate(${i === 0 ? rotations * 90 : 0}deg)` }}>
                      {Array.from({ length: 9 }, (_, n) => <span key={n} data-filled={piece.includes(n)} data-player={i === 1 ? (player === 1 ? 2 : 1) : player} />)}
                    </span>
                    {i === 0 && <RotateCw size={12} />}
                  </button>)}
                </div>
                <button className="showroom-action" onClick={() => setPressed(style.id)}>{pressed === style.id ? <><Check size={20} /> ¡Smoothie listo!</> : <>¡A licuar! <ArrowRight size={20} /></>}</button>
                <div className="showroom-secondary-row"><button className="showroom-secondary" onClick={() => { setPressed(null); setRotations(0); }}>Reiniciar muestra</button><button className="showroom-secondary" disabled>No disponible</button></div>
              </div>
              <footer>{style.detail}</footer>
            </article>
          ))}
        </section>
        <p className="showroom-note" role="status" data-testid={ready ? "showroom-ready" : "showroom-loading"}>{pressed ? "Botón probado. Puedes reiniciar la muestra o comparar otro estilo." : "Muestras interactivas · No cambian el diseño ni las reglas del juego."}</p>
      </div>
    </main>
  );
}