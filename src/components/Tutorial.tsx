import FitToScreen from "@/components/FitToScreen";
import { useMobileMode } from "@/hooks/use-mobile-mode";
import { useMemo, useState } from "react";
import BoardView, { type BoardSkin, type PreviewStyle } from "./Board";
import RecipeCard from "./RecipeCard";
import SmoothieCup from "./SmoothieCup";
import { fruitColor } from "./FruitSlice";
import { SIZE } from "@/game/engine";
import type { Board, Cell, GameState, FruitId, TetroShape } from "@/game/types";
import { TETROMINOES } from "@/game/tetrominoes";

const P1F: FruitId = "watermelon";
const P2F: FruitId = "kiwi";

type CellPlacement = { x: number; y: number; cell: Cell | null };
const W = (x: number, y: number): CellPlacement => ({ x, y, cell: { owner: 1, fruit: P1F } });
const K = (x: number, y: number): CellPlacement => ({ x, y, cell: { owner: 2, fruit: P2F } });
const E = (x: number, y: number): CellPlacement => ({ x, y, cell: null });

function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array<Cell | null>(SIZE).fill(null));
}

function withCells(board: Board, cells: CellPlacement[]): Board {
  const b = board.map((r) => r.slice());
  for (const c of cells) b[c.y][c.x] = c.cell;
  return b;
}

/** Apply an "I-horizontal" placement-style mutation; returns the next state. */
function applyMut(state: GameState, m: Partial<GameState> & { addCells?: CellPlacement[] }): GameState {
  const next: GameState = {
    ...state,
    ...m,
    board: m.addCells ? withCells(state.board, m.addCells) : (m.board ?? state.board),
    players: m.players ?? state.players,
    sharedHand: m.sharedHand ?? state.sharedHand,
  };
  return next;
}

/* ---------------- Scripted match ---------------- */

// Pre-built shapes for the recipe queue display.
const I4: TetroShape = TETROMINOES.I;
const L4: TetroShape = TETROMINOES.L;
const T4: TetroShape = TETROMINOES.T;
const O4: TetroShape = TETROMINOES.O;
const J4: TetroShape = TETROMINOES.J;
const S4: TetroShape = TETROMINOES.S;

interface Step {
  text: string;
  /** Highlight a UI region while this step is active. */
  highlight?: "board" | "cups" | "queue" | null;
  /** Mutate the displayed game state when entering this step. */
  apply?: (s: GameState) => GameState;
  /** Optional tag shown in the coach panel header. */
  tag?: string;
}

function buildSteps(): Step[] {
  const steps: Step[] = [];

  steps.push({
    tag: "Bienvenida",
    text:
      "¡Hola! Vamos a jugar una partida guiada del modo clásico (Sunny Splash) para que aprendas las reglas paso a paso. Pulsa Siguiente para avanzar.",
  });

  steps.push({
    tag: "El tablero",
    highlight: "board",
    text:
      "Esta es la TABLA: 7×7 casillas. Aquí colocas las rodajas de tu fruta. Cada partida empieza con la tabla vacía.",
  });

  steps.push({
    tag: "Las licuadoras",
    highlight: "cups",
    text:
      "A los lados están las LICUADORAS, una por jugador. Cada smoothie que prepares llena un poco la barra. Gana quien antes consiga 5 smoothies.",
  });

  steps.push({
    tag: "Cola de recetas",
    highlight: "queue",
    text:
      "Esta es la COLA DE RECETAS, compartida por los dos jugadores. Solo se juega la primera carta; las otras dos son una previa de las recetas que vendrán.",
  });

  steps.push({
    tag: "🌞 Fase 1 · Sunshine!",
    text:
      "La partida empieza en SUNSHINE!: la tabla está vacía y NO se puede solapar. Cada pieza tiene que caber entera en huecos libres. Empieza el Jugador 1, con sandía 🍉.",
    apply: (s) =>
      applyMut(s, {
        current: 1,
        phase: "twilight",
        message: "Sunshine! · J1 empieza",
      }),
  });

  steps.push({
    tag: "Turno de J1",
    text:
      "🍉 J1 coloca un tetromino en I (4 rodajas en línea) en la fila 5. Cada celda donde cae la pieza se convierte en una rodaja de su fruta.",
    apply: (s) =>
      applyMut(s, {
        addCells: [W(0, 5), W(1, 5), W(2, 5), W(3, 5)],
        current: 2,
        sharedHand: [L4, T4, O4],
        message: "Turno de J2",
      }),
  });

  steps.push({
    tag: "Controles",
    text:
      "Para colocar: con el ratón mueves el contorno y haces clic izquierdo para confirmar. Con clic derecho (o tecla Z) ROTAS la pieza. También puedes jugar con teclado o mando.",
  });

  steps.push({
    tag: "Turno de J2",
    text:
      "🥝 Ahora juega el Jugador 2 con kiwi. Coloca su pieza en una zona libre. Las rodajas verdes son del rival.",
    apply: (s) =>
      applyMut(s, {
        addCells: [K(0, 0), K(0, 1), K(0, 2), K(1, 2)],
        current: 1,
        sharedHand: [T4, O4, I4],
        message: "Turno de J1",
      }),
  });

  steps.push({
    tag: "Sin solapar",
    text:
      "En Sunshine! NO puedes colocar una pieza encima de otra rodaja, ni siquiera tuya. Si la pieza no cabe en huecos libres, sale marcada en rojo y no se coloca.",
  });

  steps.push({
    tag: "¡Línea!",
    text:
      "🍉 J1 cierra la fila 5 entera con sandía: ¡los 7 cuadros son de su fruta! Cuando completas una FILA o COLUMNA entera con tu fruta, esas rodajas se licúan y sumas un smoothie.",
    apply: (s) => {
      // Place watermelon to fill row 5 cols 4..6 (3 cells), then clear row 5.
      const placed = withCells(s.board, [W(4, 5), W(5, 5), W(6, 5)]);
      // Clear row 5
      const cleared = placed.map((row) => row.slice());
      for (let x = 0; x < SIZE; x++) cleared[5][x] = null;
      return {
        ...s,
        board: cleared,
        current: 2,
        sharedHand: [O4, I4, J4],
        players: {
          1: { ...s.players[1], score: 1 },
          2: { ...s.players[2] },
        },
        message: "¡Smoothie de J1!",
      };
    },
  });

  steps.push({
    tag: "Multilínea",
    text:
      "Si una sola jugada cierra VARIAS líneas a la vez (por ejemplo una fila y una columna), cada línea cuenta como un smoothie distinto. ¡Busca jugadas dobles!",
  });

  steps.push({
    tag: "El tablero se llena",
    text:
      "Tras varios turnos la tabla se va saturando: cada vez quedan menos huecos donde colocar piezas sin solapar.",
    apply: (s) => {
      // Fill most of the board with a fixed pattern leaving a few holes.
      const b = emptyBoard();
      const placements: CellPlacement[] = [
        // row 0
        K(0, 0), K(1, 0), W(2, 0), W(3, 0), K(4, 0), K(5, 0), W(6, 0),
        // row 1
        K(0, 1), W(1, 1), W(2, 1), K(3, 1), W(4, 1), K(5, 1), W(6, 1),
        // row 2
        K(0, 2), K(1, 2), W(2, 2), W(3, 2), K(4, 2), W(5, 2), W(6, 2),
        // row 3
        W(0, 3), K(1, 3), K(2, 3), W(3, 3), W(4, 3), K(5, 3), W(6, 3),
        // row 4
        K(0, 4), W(1, 4), K(2, 4), W(3, 4), K(4, 4), W(5, 4), K(6, 4),
        // row 5 (leave some gaps where the next piece could squeeze)
        W(0, 5), K(1, 5), W(2, 5), K(3, 5), W(4, 5), K(5, 5), W(6, 5),
        // row 6
        K(0, 6), W(1, 6), K(2, 6), W(3, 6), K(4, 6), W(5, 6), K(6, 6),
      ];
      return {
        ...s,
        board: withCells(b, placements),
        current: 1,
        phase: "twilight",
        sharedHand: [T4, S4, L4],
        players: {
          1: { ...s.players[1], score: 1 },
          2: { ...s.players[2], score: 1 },
        },
        message: "¡La tabla se atasca!",
      };
    },
  });

  steps.push({
    tag: "🌅 Fase 2 · Golden Hour",
    text:
      "Cuando ya no caben más piezas sin solapar, una licuadora gigante mezcla todo y comienza la GOLDEN HOUR: ahora SÍ se puede solapar… pero con normas.",
    apply: (s) =>
      applyMut(s, {
        phase: "night",
        message: "🌅 Golden Hour",
      }),
  });

  steps.push({
    tag: "Reglas del solape",
    text:
      "En Golden Hour puedes solapar como máximo 3 rodajas RIVALES por jugada. NUNCA puedes solapar tus propias rodajas. Si lo intentas, la pieza se marca en rojo.",
  });

  steps.push({
    tag: "¡Exprime al rival!",
    text:
      "🍉 J1 coloca una pieza encima de 3 kiwis del rival: esas rodajas verdes se EXPRIMEN y se convierten en sandía suya. Así puedes robar terreno al rival.",
    apply: (s) => {
      // Flip 3 kiwi cells to watermelon: (0,4),(2,4),(4,4) all kiwi → watermelon (P1).
      const b = s.board.map((r) => r.slice());
      b[4][0] = { owner: 1, fruit: P1F };
      b[4][2] = { owner: 1, fruit: P1F };
      b[4][4] = { owner: 1, fruit: P1F };
      return {
        ...s,
        board: b,
        current: 2,
        sharedHand: [S4, L4, I4],
        message: "Turno de J2",
      };
    },
  });

  steps.push({
    tag: "🏆 Cómo se gana",
    text:
      "Encadena líneas de tu fruta hasta llegar a 5 smoothies antes que el rival. ¡Y eso es todo! Pulsa Volver para empezar a jugar de verdad.",
  });

  return steps;
}

/* ---------------- Tutorial component ---------------- */

interface Props {
  onExit: () => void;
  boardSkin?: BoardSkin;
  previewStyle?: PreviewStyle;
}

export default function Tutorial({ onExit, boardSkin = "glass", previewStyle = "wave" }: Props) {
  const steps = useMemo(buildSteps, []);
  const [idx, setIdx] = useState(0);

  const initialState: GameState = useMemo(
    () => ({
      board: emptyBoard(),
      current: 1,
      phase: "twilight",
      winner: null,
      flipsThisTurn: 0,
      message: "Tutorial",
      players: {
        1: { fruit: P1F, score: 0 },
        2: { fruit: P2F, score: 0 },
      },
      sharedHand: [I4, L4, T4],
      mode: "classic",
    }),
    [],
  );

  // Recompute the visible state by replaying every applied mutation up to `idx`.
  const state = useMemo(() => {
    let s = initialState;
    for (let i = 0; i <= idx; i++) {
      const step = steps[i];
      if (step?.apply) s = step.apply(s);
    }
    return s;
  }, [idx, steps, initialState]);

  const step = steps[idx];
  const isFirst = idx === 0;
  const isLast = idx === steps.length - 1;

  const next = () => setIdx((n) => Math.min(n + 1, steps.length - 1));
  const prev = () => setIdx((n) => Math.max(n - 1, 0));
  const restart = () => setIdx(0);

  // Currently-playing fruit color for the active recipe card.
  const activeFruit = state.players[state.current].fruit;
  const activeColor = fruitColor(activeFruit);

  const { vw, vh } = useMobileMode();
  const sideways = vw > vh && vh < 600;
  const small = Math.min(vw, vh) < 700;
  // The cups + recipes row is designed at a fixed width and zoomed down on
  // narrow screens so it never overflows.
  const rowZoom = Math.min(1, ((sideways ? vw * 0.46 : vw) - 20) / (small ? 400 : 560));

  // Highlight ring helper.
  const ring = (key: "board" | "cups" | "queue") =>
    step.highlight === key ? "tut-ring" : "";

  // One screen, no scroll: the board takes the room the texts leave, and on a
  // short sideways screen the texts go beside the board instead of above it.
  const header = (
      <header className="w-full max-w-5xl flex items-center justify-between gap-2 shrink-0">
        <div
          className="text-display text-lg md:text-3xl"
          style={{ color: "var(--primary)" }}
        >
          📖 Tutorial interactivo
        </div>
        <button
          onClick={onExit}
          className="text-display text-sm md:text-base px-4 py-2 rounded-full bg-white/80 hover:bg-white shadow"
        >
          ← Salir
        </button>
      </header>
  );
  const coach = (
    <>
      {/* Coach panel — placed ABOVE the board */}
      <div className="w-full max-w-3xl shrink-0">
        <div className="glass-board rounded-2xl px-4 py-3 md:px-5 md:py-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <div
              className="text-display text-xs md:text-sm px-3 py-1 rounded-full bg-primary text-primary-foreground whitespace-nowrap"
            >
              {step.tag ?? `Paso ${idx + 1}`}
            </div>
            <div className="text-foreground/90 text-sm md:text-base leading-relaxed flex-1">
              {step.text}
            </div>
          </div>

          <div className="flex items-center justify-between mt-3 gap-2">
            <div className="text-xs text-foreground/60 text-display">
              Paso {idx + 1} / {steps.length}
            </div>
            <div className="flex gap-2">
              <button
                onClick={prev}
                disabled={isFirst}
                className="text-display text-sm px-4 py-2 rounded-full bg-white/80 hover:bg-white shadow disabled:opacity-40 disabled:pointer-events-none"
              >
                Anterior
              </button>
              {isLast ? (
                <>
                  <button
                    onClick={restart}
                    className="text-display text-sm px-4 py-2 rounded-full bg-white/80 hover:bg-white shadow"
                  >
                    Reiniciar
                  </button>
                  <button
                    onClick={onExit}
                    className="text-display text-sm px-5 py-2 rounded-full bg-primary text-primary-foreground shadow hover:scale-105 transition-transform"
                  >
                    Volver al menú
                  </button>
                </>
              ) : (
                <button
                  onClick={next}
                  className="text-display text-sm px-5 py-2 rounded-full bg-primary text-primary-foreground shadow hover:scale-105 transition-transform"
                >
                  Siguiente →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
  const bottomRow = (
    <div className="lounge-tutorial-footer shrink-0">
        <div className={ring("cups")}>
          <SmoothieCup
            player={1}
            score={state.players[1].score}
            max={5}
            active={state.current === 1}
            fruitColor={fruitColor(P1F)}
            name="J1 · Sandía"
            fruit={P1F}
            compact
          />
        </div>
        <div className={`lounge-tutorial-recipes ${ring("queue")}`}>
          {state.sharedHand.slice(0, 3).map((shape, i) => (
            <div key={i} className={i === 0 ? "" : "opacity-80"}>
              <RecipeCard
                shape={shape}
                fruit={state.players[i===1 ? state.current===1 ? 2 : 1 : state.current].fruit}
                selected={i === 0}
                color={i === 0 ? activeColor : fruitColor(state.players[state.current === 1 ? 2 : 1].fruit)}
                size={small ? i===0 ? 10 : 8 : i===0 ? 18 : 12}
              />
            </div>
          ))}
        </div>
        <div className={ring("cups")}>
          <SmoothieCup
            player={2}
            score={state.players[2].score}
            max={5}
            active={state.current === 2}
            fruitColor={fruitColor(P2F)}
            name="J2 · Kiwi"
            fruit={P2F}
            compact
          />
        </div>
    </div>
  );
  const boardCell = (
    <div className="arena-board flex-1 w-full">
        <div className={ring("board")}>
          <BoardView
            state={state}
            selectedShape={null}
            clearing={new Map()}
            flipping={new Set()}
            onPlace={() => {}}
            origin={null}
            onOriginChange={() => {}}
            boardWidth="fit"
            skin={boardSkin}
            previewStyle={previewStyle}
          />
        </div>
    </div>
  );
  const ringStyle = (
      <style>{`
        .tut-ring {
          position: relative;
          isolation: isolate;
        }
        .tut-ring::after {
          content: "";
          position: absolute;
          inset: -10px;
          border-radius: 28px;
          border: 3px dashed oklch(0.7 0.18 235);
          box-shadow: 0 0 0 6px oklch(0.7 0.18 235 / 0.25), 0 0 30px oklch(0.7 0.18 235 / 0.6);
          animation: tut-pulse 1.6s ease-in-out infinite;
          pointer-events: none;
          z-index: 5;
        }
        @keyframes tut-pulse {
          0%,100% { opacity: 0.85; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.02); }
        }
      `}</style>
  );

  if (sideways) {
    return (
      <div className="h-full p-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] grid-rows-[minmax(0,1fr)] gap-2">
        {ringStyle}
        <FitToScreen>
          <div className="w-full flex flex-col items-center gap-2 p-1">
            {header}
            {coach}
            {bottomRow}
          </div>
        </FitToScreen>
        {boardCell}
      </div>
    );
  }
  return (
    <div className="h-full p-2 md:p-4 flex flex-col items-center gap-2 md:gap-3">
      {ringStyle}
      {header}
      {coach}
      {boardCell}
      {bottomRow}
    </div>
  );
}
