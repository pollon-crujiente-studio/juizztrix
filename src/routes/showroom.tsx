import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FlaskConical, Moon, RotateCw, Sun, Sunset } from "lucide-react";
import FruitSlice from "@/components/FruitSlice";

export const Route = createFileRoute("/showroom")({
  head: () => ({ meta: [
    { title: "Laboratorio de estilos · JuizzTrix" },
    { name: "description", content: "Prueba cuatro estilos para JuizzTrix, incluido California Sunshine Comic Grunge." },
    { property: "og:title", content: "Laboratorio de estilos · JuizzTrix" },
    { property: "og:description", content: "Cuatro estilos, un mismo juego. Playa californiana y cómic grunge en un showroom interactivo." },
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
  { id: "sunshine", name: "Sunshine Grunge", tag: "04 / CALIFORNIA SOUL", description: "Salitre, tinta y sol. Un cómic recién salido de la playa.", detail: "Surf · Tinta · Sol", full: "California Sunshine Comic Grunge" },
] as const;
const phases = ["Sunshine", "Sunset", "Night"] as const;
const phaseIcons = [Sun, Sunset, Moon] as const;
const pieces = [[1, 3, 4, 5], [0, 3, 6, 7], [1, 2, 3, 4]];

function Showroom() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [phase, setPhase] = useState(0);
  const [player, setPlayer] = useState<1 | 2>(1);
  const [sample, setSample] = useState(3);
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
          <p className="showroom-eyebrow">NUEVA MUESTRA / CALIFORNIA SUNSHINE</p>
          <h1>Más sol. Más <em>carácter.</em></h1>
          <p>Playa californiana, tinta de cómic y una buena dosis de zumo.</p>
        </section>
        <div className="showroom-controls" aria-label="Controles de la muestra">
          <button onClick={() => setPhase((phase + 1) % 3)}><PhaseIcon size={17} /> Fase: {phases[phase]} <RotateCw size={14} /></button>
          <button onClick={() => setPlayer(player === 1 ? 2 : 1)}>Turno: Jugador {player} <RotateCw size={14} /></button>
        </div>
        <div className="showroom-mobile-nav">
          <button aria-label="Estilo anterior" onClick={() => setSample((sample + styles.length - 1) % styles.length)}><ArrowLeft size={20} /></button>
          <span>{sample + 1} / {styles.length} · {styles[sample]?.name}</span>
          <button aria-label="Estilo siguiente" onClick={() => setSample((sample + 1) % styles.length)}><ArrowRight size={20} /></button>
        </div>
        <section className="showroom-gallery" aria-label="Muestras de estilos">
          {styles.map((style, index) => (
            <article key={style.id} className={`showroom-card showroom-${style.id}`} data-active={index === sample} data-phase={phase} aria-label={style.full}>
              {style.id === "sunshine" && <svg className="showroom-coast" viewBox="0 0 300 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <circle className="coast-sun" cx="210" cy="155" r="76" />
                <path className="coast-sea" d="M0 390 Q80 365 150 390 T300 390 V700 H0Z" />
                <path className="coast-sand" d="M0 540 Q130 480 300 565 V700 H0Z" />
                <g className="coast-palm" transform="translate(15 170) rotate(-12)">
                  <path d="M30 235 Q70 120 40 42" fill="none" stroke="currentColor" strokeWidth="9" />
                  <path d="M40 45 Q-15 -8 -50 48 Q-6 22 40 45 M40 45 Q35 -32 95 -16 Q62 1 40 45 M40 45 Q110 0 130 65 Q85 32 40 45 M40 45 Q-5 55 -20 107 Q18 78 40 45 M40 45 Q105 58 105 115 Q75 77 40 45" fill="currentColor" />
                </g>
                <path className="coast-wave" d="M0 438 Q60 418 120 438 T300 438 M0 457 Q80 437 160 457 T300 457" fill="none" strokeWidth="3" />
              </svg>}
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