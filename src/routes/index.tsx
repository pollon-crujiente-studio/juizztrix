import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { FruitId, GameState, TetroShape } from "@/game/types";
import { createInitialState, place, SIZE, WIN_SCORE, canPlace } from "@/game/engine";
import { rotateCW } from "@/game/tetrominoes";
import FruitSlice, { fruitColor, fruitLabel } from "@/components/FruitSlice";
import BoardView from "@/components/Board";
import RecipeCard from "@/components/RecipeCard";
import SmoothieCup from "@/components/SmoothieCup";

export const Route = createFileRoute("/")({
  component: Index,
});

const ALL_FRUITS: FruitId[] = ["orange", "kiwi", "watermelon", "lemon", "melon", "grapefruit"];

function Index() {
  const [screen, setScreen] = useState<"home" | "game" | "rules">("home");
  const [p1Fruit, setP1Fruit] = useState<FruitId>("watermelon");
  const [p2Fruit, setP2Fruit] = useState<FruitId>("kiwi");
  const [p1Name, setP1Name] = useState("Jugador 1");
  const [p2Name, setP2Name] = useState("Jugador 2");

  return (
    <main className="min-h-screen relative">
      <BackgroundBubbles />
      {screen === "home" && (
        <Home
          p1Fruit={p1Fruit}
          p2Fruit={p2Fruit}
          setP1Fruit={setP1Fruit}
          setP2Fruit={setP2Fruit}
          p1Name={p1Name}
          p2Name={p2Name}
          setP1Name={setP1Name}
          setP2Name={setP2Name}
          onStart={() => setScreen("game")}
          onRules={() => setScreen("rules")}
        />
      )}
      {screen === "rules" && <Rules onBack={() => setScreen("home")} />}
      {screen === "game" && (
        <Arena
          p1Fruit={p1Fruit}
          p2Fruit={p2Fruit}
          p1Name={p1Name}
          p2Name={p2Name}
          onExit={() => setScreen("home")}
        />
      )}
    </main>
  );
}

function BackgroundBubbles() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden">
      {Array.from({ length: 22 }).map((_, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: 16 + (i % 6) * 12,
            height: 16 + (i % 6) * 12,
            left: `${(i * 53) % 100}%`,
            bottom: -40,
            background: i % 2 ? "oklch(1 0 0 / 0.5)" : "oklch(0.9 0.15 350 / 0.3)",
            animation: `bubble-rise ${10 + (i % 7)}s linear ${i * 0.7}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- HOME ---------------- */

function Home(props: {
  p1Fruit: FruitId;
  p2Fruit: FruitId;
  setP1Fruit: (f: FruitId) => void;
  setP2Fruit: (f: FruitId) => void;
  p1Name: string;
  p2Name: string;
  setP1Name: (s: string) => void;
  setP2Name: (s: string) => void;
  onStart: () => void;
  onRules: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <header className="text-center mb-8">
        <h1 className="text-display text-6xl md:text-8xl tracking-tight" style={{
          background: "var(--gradient-juice)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          filter: "drop-shadow(0 4px 0 oklch(1 0 0 / 0.6))",
        }}>
          Fruitrix!
        </h1>
        <p className="text-display text-lg text-foreground/70 mt-2">
          Smoothie Edition · Estrategia jugosa para 2
        </p>
      </header>

      <div className="grid md:grid-cols-2 gap-6 w-full max-w-3xl">
        <FruitPicker
          title="Jugador 1"
          color="var(--player1)"
          name={props.p1Name}
          setName={props.setP1Name}
          value={props.p1Fruit}
          other={props.p2Fruit}
          onChange={props.setP1Fruit}
        />
        <FruitPicker
          title="Jugador 2"
          color="var(--player2)"
          name={props.p2Name}
          setName={props.setP2Name}
          value={props.p2Fruit}
          other={props.p1Fruit}
          onChange={props.setP2Fruit}
        />
      </div>

      <div className="flex flex-wrap gap-3 mt-8 justify-center">
        <button
          onClick={props.onStart}
          className="text-display text-xl px-8 py-4 rounded-full text-primary-foreground shadow-lg hover:scale-105 active:scale-95 transition-transform"
          style={{ background: "var(--gradient-juice)" }}
        >
          ¡A licuar! 🥤
        </button>
        <button
          onClick={props.onRules}
          className="text-display text-lg px-6 py-4 rounded-full bg-white/80 hover:bg-white text-foreground shadow hover:scale-105 active:scale-95 transition-transform"
        >
          Cómo se juega
        </button>
      </div>
    </div>
  );
}

function FruitPicker({
  title,
  color,
  name,
  setName,
  value,
  other,
  onChange,
}: {
  title: string;
  color: string;
  name: string;
  setName: (s: string) => void;
  value: FruitId;
  other: FruitId;
  onChange: (f: FruitId) => void;
}) {
  return (
    <div className="glass-board rounded-3xl p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-3 h-3 rounded-full" style={{ background: color }} />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="text-display text-xl bg-transparent outline-none border-b-2 border-transparent focus:border-accent flex-1"
        />
      </div>
      <div className="flex flex-col items-center mb-4">
        <FruitSlice fruit={value} size={96} />
        <div className="text-display text-base mt-2">{fruitLabel(value)}</div>
      </div>
      <div className="grid grid-cols-6 gap-2">
        {ALL_FRUITS.map((f) => {
          const taken = f === other;
          return (
            <button
              key={f}
              disabled={taken}
              onClick={() => onChange(f)}
              className={`p-1 rounded-xl transition-all ${
                value === f
                  ? "bg-accent ring-2 ring-foreground/30 scale-110"
                  : taken
                  ? "opacity-30 cursor-not-allowed"
                  : "bg-white/60 hover:bg-white hover:scale-105"
              }`}
              title={fruitLabel(f)}
            >
              <FruitSlice fruit={f} size={32} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Rules({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen px-4 py-10 flex flex-col items-center">
      <div className="glass-board rounded-3xl p-8 max-w-2xl w-full">
        <h2 className="text-display text-4xl mb-4" style={{ color: "var(--primary)" }}>
          Cómo se juega
        </h2>
        <ol className="space-y-3 text-foreground/80 list-decimal list-inside">
          <li><b>Objetivo:</b> sé el primero en preparar 5 smoothies maestros (5 líneas de 5 rodajas iguales).</li>
          <li><b>Tabla 7×7:</b> en tu turno, elige una carta de receta (tetromino), rótala con ↻ y colócala en la tabla.</li>
          <li><b>Fase Crepúsculo:</b> no se pueden solapar rodajas. Corte limpio.</li>
          <li><b>Fase Noche:</b> cuando ya no se puede colocar sin solapar, ¡la barra explota! Ahora puedes solapar, pero solo exprimir <b>3 rodajas rivales</b> por turno.</li>
          <li><b>Línea de 5:</b> al alinear 5 rodajas iguales en fila o columna, las frutas caen en la licuadora y sumas un smoothie.</li>
        </ol>
        <button
          onClick={onBack}
          className="mt-6 text-display text-lg px-6 py-3 rounded-full bg-primary text-primary-foreground shadow hover:scale-105 transition-transform"
        >
          Volver
        </button>
      </div>
    </div>
  );
}

/* ---------------- ARENA ---------------- */

function Arena({
  p1Fruit,
  p2Fruit,
  p1Name,
  p2Name,
  onExit,
}: {
  p1Fruit: FruitId;
  p2Fruit: FruitId;
  p1Name: string;
  p2Name: string;
  onExit: () => void;
}) {
  const [state, setState] = useState<GameState>(() => createInitialState(p1Fruit, p2Fruit));
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);
  const [shapeOverride, setShapeOverride] = useState<Record<number, TetroShape>>({});
  const [clearing, setClearing] = useState<Set<string>>(new Set());
  const [flipping, setFlipping] = useState<Set<string>>(new Set());
  const [phaseFlash, setPhaseFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const playerName = (p: 1 | 2) => (p === 1 ? p1Name : p2Name);
  const playerColor = state.current === 1 ? "var(--player1)" : "var(--player2)";

  const currentHand = state.players[state.current].hand;
  const selectedShape =
    selectedIdx !== null
      ? shapeOverride[selectedIdx] ?? currentHand[selectedIdx]
      : null;

  const handleRotate = () => {
    if (selectedIdx === null) return;
    const cur = shapeOverride[selectedIdx] ?? currentHand[selectedIdx];
    setShapeOverride({ ...shapeOverride, [selectedIdx]: rotateCW(cur) });
  };

  const handlePlace = (x: number, y: number) => {
    if (state.winner) return;
    if (selectedIdx === null || !selectedShape) return;
    const check = canPlace(state, selectedShape, x, y);
    if (!check.ok) {
      setError(check.reason ?? "Movimiento inválido");
      setTimeout(() => setError(null), 1800);
      return;
    }

    // Track flips: opponent cells being overwritten
    const flipped = new Set<string>();
    if (state.phase === "night") {
      for (const c of selectedShape.map((s) => ({ x: s.x + x, y: s.y + y }))) {
        const ex = state.board[c.y][c.x];
        if (ex && ex.owner !== state.current) flipped.add(`${c.x},${c.y}`);
      }
    }

    const result = place(state, selectedShape, x, y, selectedIdx);
    if (!result) return;

    if (flipped.size) {
      setFlipping(flipped);
      setTimeout(() => setFlipping(new Set()), 600);
    }

    if (result.clearedCells.length) {
      const keys = new Set(result.clearedCells.map((c) => `${c.x},${c.y}`));
      setClearing(keys);
      setTimeout(() => setClearing(new Set()), 500);
    }

    const wasTwilight = state.phase === "twilight";
    if (wasTwilight && result.state.phase === "night") {
      setPhaseFlash(true);
      setTimeout(() => setPhaseFlash(false), 1600);
    }

    setState(result.state);
    setShapeOverride({});
    setSelectedIdx(0);
  };

  const reset = () => {
    setState(createInitialState(p1Fruit, p2Fruit));
    setShapeOverride({});
    setSelectedIdx(0);
    setClearing(new Set());
    setFlipping(new Set());
  };

  return (
    <div className="min-h-screen px-3 py-4 md:py-6 flex flex-col items-center">
      {/* Top bar */}
      <div className="w-full max-w-5xl flex items-center justify-between mb-4">
        <button
          onClick={onExit}
          className="text-display px-4 py-2 rounded-full bg-white/80 hover:bg-white shadow"
        >
          ← Salir
        </button>
        <div className={`text-display px-4 py-1.5 rounded-full text-sm shadow ${
          state.phase === "twilight" ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"
        }`}>
          {state.phase === "twilight" ? "🌅 Fase Crepúsculo" : "🌙 Fase Noche"}
        </div>
        <button
          onClick={reset}
          className="text-display px-4 py-2 rounded-full bg-white/80 hover:bg-white shadow"
        >
          Reiniciar
        </button>
      </div>

      <div className="w-full max-w-5xl grid grid-cols-[auto,1fr,auto] gap-3 md:gap-6 items-start">
        <SmoothieCup
          player={1}
          score={state.players[1].score}
          max={WIN_SCORE}
          active={state.current === 1 && !state.winner}
          fruitColor={fruitColor(state.players[1].fruit)}
          name={p1Name}
        />

        <div className="flex flex-col items-center">
          {/* Turn indicator */}
          <div
            className="text-display text-lg md:text-xl mb-2 px-5 py-2 rounded-full shadow-md"
            style={{
              background: `color-mix(in oklab, ${playerColor} 30%, white)`,
              border: `2px solid ${playerColor}`,
            }}
          >
            Turno de <b>{playerName(state.current)}</b> ·{" "}
            <FruitSliceInline fruit={state.players[state.current].fruit} />
          </div>

          <BoardView
            state={state}
            selectedShape={selectedShape}
            clearing={clearing}
            flipping={flipping}
            onPlace={handlePlace}
          />

          {error && (
            <div className="mt-3 text-display text-sm px-4 py-2 rounded-full bg-destructive text-destructive-foreground shadow">
              {error}
            </div>
          )}

          {/* Hand */}
          <div className="mt-5 flex flex-col items-center">
            <div className="text-display text-sm text-foreground/60 mb-2">
              Cartas de receta — toca para elegir, ↻ para rotar
            </div>
            <div className="flex gap-3 flex-wrap justify-center">
              {currentHand.map((shape, i) => {
                const display = shapeOverride[i] ?? shape;
                return (
                  <RecipeCard
                    key={i}
                    shape={display}
                    selected={selectedIdx === i}
                    onClick={() => setSelectedIdx(i)}
                    onRotate={handleRotate}
                    color={fruitColor(state.players[state.current].fruit)}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <SmoothieCup
          player={2}
          score={state.players[2].score}
          max={WIN_SCORE}
          active={state.current === 2 && !state.winner}
          fruitColor={fruitColor(state.players[2].fruit)}
          name={p2Name}
        />
      </div>

      {/* Phase flash */}
      {phaseFlash && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
          <div
            className="text-display text-5xl md:text-7xl px-10 py-6 rounded-3xl shadow-2xl animate-pop-in"
            style={{
              background: "var(--gradient-juice)",
              color: "white",
            }}
          >
            🌙 ¡FASE NOCHE!
          </div>
        </div>
      )}

      {/* Win overlay */}
      {state.winner && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center px-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-2xl animate-pop-in">
            <div className="text-7xl mb-2">🏆</div>
            <div className="text-display text-3xl mb-1">¡Vaso Dorado!</div>
            <div className="text-display text-xl mb-4" style={{ color: "var(--primary)" }}>
              {playerName(state.winner)} gana
            </div>
            <p className="text-foreground/70 mb-6">
              5 smoothies maestros servidos. ¡Bravo!
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={reset}
                className="text-display px-6 py-3 rounded-full text-primary-foreground shadow"
                style={{ background: "var(--gradient-juice)" }}
              >
                Jugar otra vez
              </button>
              <button
                onClick={onExit}
                className="text-display px-6 py-3 rounded-full bg-white border-2 border-border"
              >
                Inicio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FruitSliceInline({ fruit }: { fruit: FruitId }) {
  return (
    <span className="inline-flex items-center align-middle">
      <FruitSlice fruit={fruit} size={26} />
    </span>
  );
}
