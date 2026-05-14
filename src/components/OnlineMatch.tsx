import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { GameMode, FruitId, GameState, Player, TetroShape } from "@/game/types";
import { place, canPlace } from "@/game/engine";
import { rotateCW } from "@/game/tetrominoes";
import BoardView, { type BoardSkin, type PreviewStyle } from "@/components/Board";
import RecipeCard from "@/components/RecipeCard";
import { fruitColor } from "@/components/FruitSlice";
import { toast } from "sonner";
import { enterOnlineMatchmaking, leaveOnlineMatchmaking } from "@/lib/onlineMatch.functions";

interface Props {
  userId: string;
  displayName: string;
  fruit: FruitId;
  gameMode: GameMode;
  boardSkin: BoardSkin;
  previewStyle: PreviewStyle;
  onExit: () => void;
}

type Phase =
  | { kind: "searching" }
  | { kind: "offer-cpu" }
  | { kind: "in-game"; gameId: string; isP1: boolean };

export default function OnlineMatch(props: Props) {
  const enterQueue = useServerFn(enterOnlineMatchmaking);
  const leaveQueue = useServerFn(leaveOnlineMatchmaking);
  const [phase, setPhase] = useState<Phase>({ kind: "searching" });
  const [game, setGame] = useState<any | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [shape, setShape] = useState<TetroShape | null>(null);
  const [waitingPlayers, setWaitingPlayers] = useState(1);
  const [matchStatus, setMatchStatus] = useState("Entrando en la cola online…");
  const elapsedRef = useRef(0);
  const variant = `${props.gameMode}`;

  // ---- MATCHMAKING ----
  useEffect(() => {
    if (phase.kind !== "searching") return;
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tryMatch = async () => {
      try {
        const result = await enterQueue({
          data: {
            mode: props.gameMode,
            fruit: props.fruit,
            displayName: props.displayName,
          },
        });
        if (cancelled) return;
        if (result.status === "queued") {
          setWaitingPlayers(result.waitingPlayers);
          setMatchStatus(
            result.waitingPlayers > 1
              ? `Hay ${result.waitingPlayers} jugadores buscando ${props.gameMode}. Intentando cerrar emparejamiento…`
              : "Estás en cola. Esperando a otro jugador con el mismo modo…",
          );
          return;
        }
        setMatchStatus("Rival encontrado. Preparando partida…");
        setGame(result.game);
        setState(result.game.state as GameState);
        setPhase({ kind: "in-game", gameId: result.game.id, isP1: result.isP1 });
      } catch (error) {
        console.error(error);
        setMatchStatus("No se pudo conectar con el emparejador. Reintentando…");
        if (!cancelled) toast.error("No se pudo buscar rival");
        return;
      }
    };

    (async () => {
      await tryMatch();
      if (cancelled) return;

      // Listen: someone may pair us by creating an online_game with us as p2.
      channel = supabase
        .channel(`mm-${props.userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "matchmaking_queue", filter: `variant=eq.${variant}` },
          () => {
            setMatchStatus("Movimiento detectado en la cola. Comprobando rival…");
            tryMatch();
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "online_games", filter: `p2_id=eq.${props.userId}` },
          (payload) => {
            const g: any = payload.new;
            setGame(g);
            setState(g.state as GameState);
            setPhase({ kind: "in-game", gameId: g.id, isP1: false });
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "online_games", filter: `p1_id=eq.${props.userId}` },
          (payload) => {
            const g: any = payload.new;
            setGame(g);
            setState(g.state as GameState);
            setPhase({ kind: "in-game", gameId: g.id, isP1: true });
          },
        )
        .subscribe();

      timer = setInterval(() => {
        elapsedRef.current += 2;
        if (elapsedRef.current >= 30) {
          if (!cancelled) setPhase({ kind: "offer-cpu" });
        } else {
          tryMatch();
        }
      }, 2000);
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (channel) supabase.removeChannel(channel);
      leaveQueue().catch(() => {});
    };
  }, [phase.kind, props.userId, props.fruit, props.gameMode, props.displayName, variant, enterQueue, leaveQueue]);

  // ---- GAME REALTIME ----
  useEffect(() => {
    if (phase.kind !== "in-game") return;
    const ch = supabase
      .channel(`game-${phase.gameId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "online_games", filter: `id=eq.${phase.gameId}` },
        (payload) => {
          const g: any = payload.new;
          setGame(g);
          setState(g.state as GameState);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [phase.kind, phase.kind === "in-game" ? phase.gameId : null]);

  // Set initial shape preview when state changes
  useEffect(() => {
    if (state && state.sharedHand[0]) setShape(state.sharedHand[0]);
  }, [state?.sharedHand]);

  const myPlayer: Player | null =
    phase.kind === "in-game" ? (phase.isP1 ? 1 : 2) : null;
  const isMyTurn = !!state && myPlayer !== null && state.current === myPlayer && !state.winner;

  const handleCellClick = async (x: number, y: number) => {
    if (!state || !shape || !isMyTurn || phase.kind !== "in-game") return;
    const check = canPlace(state, shape, x, y);
    if (!check.ok) {
      toast.error(check.reason);
      return;
    }
    const result = place(state, shape, x, y, 0);
    if (!result) return;
    setState(result.state); // optimistic
    const { error } = await supabase
      .from("online_games")
      .update({
        state: result.state as any,
        winner: result.state.winner ?? null,
        status: result.state.winner ? "finished" : "active",
      })
      .eq("id", phase.gameId);
    if (error) toast.error("No se pudo enviar el movimiento");
    if (result.state.winner && myPlayer) {
      const won = result.state.winner === myPlayer;
      await updateStats(props.userId, won ? "win" : "loss", state.players[myPlayer].score);
    }
  };

  const handleRotate = () => {
    if (!shape) return;
    setShape(rotateCW(shape));
  };

  if (phase.kind === "searching") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-4">
        <div className="text-7xl animate-bounce">🥤</div>
        <h2 className="text-display text-3xl text-center" style={{ color: "var(--primary)" }}>
          Buscando rival...
        </h2>
        <p className="text-display text-foreground/70 text-center">
          Modo: <b>{props.gameMode}</b>
        </p>
        <div className="glass-board rounded-2xl px-5 py-4 text-center text-display text-sm text-foreground/75 max-w-md">
          <div>{matchStatus}</div>
          <div className="mt-1 text-xs opacity-60">Jugadores en cola para este modo: {waitingPlayers}</div>
        </div>
        <button
          onClick={props.onExit}
          className="text-display px-6 py-3 rounded-full bg-white/80 hover:bg-white shadow"
        >
          Cancelar
        </button>
      </div>
    );
  }

  if (phase.kind === "offer-cpu") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-4">
        <h2 className="text-display text-2xl text-center" style={{ color: "var(--primary)" }}>
          No hay rivales disponibles
        </h2>
        <p className="text-display text-foreground/70 text-center">
          ¿Quieres seguir esperando o jugar contra la CPU?
        </p>
        <div className="flex gap-3 flex-wrap justify-center">
          <button
            onClick={() => {
              elapsedRef.current = 0;
              setPhase({ kind: "searching" });
            }}
            className="text-display px-6 py-3 rounded-full bg-white/80 hover:bg-white shadow"
          >
            Seguir esperando
          </button>
          <button
            onClick={props.onExit}
            className="text-display px-6 py-3 rounded-full text-primary-foreground shadow-lg"
            style={{ background: "var(--gradient-juice)" }}
          >
            Volver al menú
          </button>
        </div>
      </div>
    );
  }

  // in-game
  if (!state || !game) return null;
  return (
    <div className="min-h-screen flex flex-col items-center px-3 py-4 gap-4">
      <div className="w-full max-w-3xl flex items-center justify-between glass-board rounded-2xl p-3">
        <div>
          <div className="text-display text-xs opacity-60">Tú · J{myPlayer}</div>
          <div className="text-display text-lg">{props.displayName}</div>
          <div className="text-sm">🏆 {state.players[myPlayer!].score}</div>
        </div>
        <div className="text-display text-center">
          <div className="text-xs opacity-60">{state.phase === "twilight" ? "☀️ Sunshine!" : "🌙 Golden Hour"}</div>
          <div className={`text-lg ${isMyTurn ? "text-primary font-bold" : "opacity-60"}`}>
            {state.winner
              ? state.winner === myPlayer
                ? "🎉 ¡Has ganado!"
                : "😢 Has perdido"
              : isMyTurn
              ? "Tu turno"
              : "Turno del rival"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-display text-xs opacity-60">Rival</div>
          <div className="text-display text-lg">{phase.isP1 ? game.p2_name : game.p1_name}</div>
          <div className="text-sm">🏆 {state.players[phase.isP1 ? 2 : 1].score}</div>
        </div>
      </div>

      <BoardView
        state={state}
        selectedShape={isMyTurn ? shape : null}
        clearing={new Map()}
        flipping={new Set()}
        skin={props.boardSkin}
        previewStyle={props.previewStyle}
        origin={isMyTurn ? origin : null}
        onOriginChange={(o) => setOrigin(o)}
        onPlace={(x, y) => handleCellClick(x, y)}
        onRotate={handleRotate}
      />

      {shape && isMyTurn && (
        <div className="flex flex-col items-center gap-2">
          <RecipeCard shape={shape} color={fruitColor(props.fruit)} onRotate={handleRotate} />
          <button
            onClick={handleRotate}
            className="text-display px-4 py-2 rounded-full bg-white/80 hover:bg-white shadow"
          >
            🔄 Rotar
          </button>
        </div>
      )}

      <button
        onClick={props.onExit}
        className="mt-4 text-display px-6 py-2 rounded-full bg-white/80 hover:bg-white shadow"
      >
        Salir
      </button>
    </div>
  );
}

async function updateStats(userId: string, kind: "win" | "loss" | "draw", score: number) {
  const { data: cur } = await supabase
    .from("player_stats")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (!cur) return;
  const next = {
    wins: cur.wins + (kind === "win" ? 1 : 0),
    losses: cur.losses + (kind === "loss" ? 1 : 0),
    draws: cur.draws + (kind === "draw" ? 1 : 0),
    games_played: cur.games_played + 1,
    total_score: cur.total_score + score,
  };
  await supabase.from("player_stats").update(next).eq("user_id", userId);
}