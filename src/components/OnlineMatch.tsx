import SettingsMenu from "./game/SettingsMenu";
import MultiLineBanner from "./game/MultiLineBanner";
import { useOnlineEffects, OnlineFlyingFruits } from "./game/useOnlineEffects";
import { type OnlineState } from "@/game/onlineMove";
import { createQueueGate, matchmakingError, isPlayableGame } from "@/lib/onlineRules";
import { randomPairId, pairTrack, type MusicPairChoice, type MusicPairId } from "./game/matchMusic";
import { isMuted, getVolume, setMuted, setVolume } from "@/lib/sounds";
import MatchLayout from "./game/MatchLayout";
import PhasePlaque from "./game/PhasePlaque";
import PhaseTransition, { PHASE_OVERLAY_MS } from "./game/PhaseTransition";
import { runCupToast } from "./game/cupToast";
import { pickArenaLayout } from "./game/arenaLayout";
import { SceneBackground } from "./SceneBackground";
import type { SceneDay, SceneVariant } from "@/lib/scenarios";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { GameMode, FruitId, GameState, Player, TetroShape } from "@/game/types";
import { canPlace, WIN_SCORE } from "@/game/engine";
import { rotateCW, rotationBetween } from "@/game/tetrominoes";
import BoardView, { type BoardSkin, type PreviewStyle } from "@/components/Board";
import RecipeCard from "@/components/RecipeCard";
import FruitSlice, { fruitColor, fruitLabel } from "@/components/FruitSlice";
import SmoothieCup from "@/components/SmoothieCup";
import Fireworks from "@/components/Fireworks";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMobileMode } from "@/hooks/use-mobile-mode";
import FitToScreen from "@/components/FitToScreen";
import { toast } from "sonner";
import {
  playDrop,
  playPhase,
  playApplause,
  playClink,
} from "@/lib/sounds";
import { setMusic } from "@/lib/music";
import FullscreenButton from "@/components/FullscreenButton";
import sunshineUrl from "@/assets/sunshine-preparation.mp3";
import sunsetUrl from "@/assets/sunset-smoothie-jazz.mp3";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Settings, LogOut, X } from "lucide-react";
import {
  enterOnlineMatchmaking,
  leaveOnlineMatchmaking,
  changeOnlineMatchFruit,
  acknowledgeOnlineColorWarning,
  getActiveOnlineMatch,
  forfeitActiveOnlineMatch,
  submitOnlineMatchMove,
  heartbeatOnlineMatch,
  claimOnlineDisconnect,
  expireOnlineMatchTurn,
} from "@/lib/onlineMatch.functions";

/** Minimum gap between two "rival shadow" messages (20 per second at most). */
const HOVER_SEND_MS = 50;

interface Props {
  userId: string;
  displayName: string;
  fruit: FruitId;
  gameMode: GameMode;
  boardSkin: BoardSkin;
  previewStyle: PreviewStyle;
  setBoardSkin: (v: BoardSkin) => void;
  setPreviewStyle: (v: PreviewStyle) => void;
  musicPair: MusicPairChoice;
  setMusicPair: (v: MusicPairChoice) => void;
  resumeGameId?: string;
  onExit: () => void;
  sceneDay?: SceneDay;
  scenario?: SceneVariant;
}

type MatchWarning =
  | { kind: "ok" }
  | { kind: "color"; similarity: number }
  | { kind: "same"; forceChangeUserId: string };

type Phase =
  | { kind: "searching" }
  | { kind: "offer-any" }
  | { kind: "offer-cpu" }
  | { kind: "warn-color"; gameId: string; isP1: boolean }
  | { kind: "force-change"; gameId: string; isP1: boolean }
  | { kind: "wait-rival-fruit"; gameId: string; isP1: boolean }
  | { kind: "intro"; gameId: string; isP1: boolean; countdown: number }
  | { kind: "in-game"; gameId: string; isP1: boolean };

const SELECTABLE: FruitId[] = [
  "lemon",
  "orange",
  "lime",
  "grapefruit",
  "watermelon",
  "melon",
  "kiwi",
  "pineapple",
  "peach",
  "banana",
  "mango",
  "avocado",
];

/** Full-screen step (searching, fruit clash…) that shrinks to fit, never scrolls. */
function FitScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-full p-3 flex flex-col items-center">
      <FitToScreen className="max-w-2xl">
        <div className="w-full flex flex-col items-center justify-center gap-4 md:gap-6">{children}</div>
      </FitToScreen>
    </div>
  );
}

export default function OnlineMatch(props: Props) {
  const { vw, vh, mobile: isMobile, override, setOverride } = useMobileMode();
  const getActive = useServerFn(getActiveOnlineMatch);
  const forfeit = useServerFn(forfeitActiveOnlineMatch);
  const [muted, setMutedState] = useState(isMuted);
  const [volume, setVolumeState] = useState(getVolume);
  const [activePair, setActivePair] = useState<MusicPairId>(() => props.musicPair === "auto" ? randomPairId() : props.musicPair);
  useEffect(() => { setActivePair(props.musicPair === "auto" ? randomPairId() : props.musicPair); }, [props.musicPair]);
  const enterQueue = useServerFn(enterOnlineMatchmaking);
  const leaveQueue = useServerFn(leaveOnlineMatchmaking);
  const changeFruitFn = useServerFn(changeOnlineMatchFruit);
  const ackColorFn = useServerFn(acknowledgeOnlineColorWarning);
  const submitMove = useServerFn(submitOnlineMatchMove);
  const heartbeat = useServerFn(heartbeatOnlineMatch);
  const claimDisconnect = useServerFn(claimOnlineDisconnect);
  const expireTurn = useServerFn(expireOnlineMatchTurn);

  const [phase, setPhase] = useState<Phase>({ kind: "searching" });
  const [allowAnyVariant, setAllowAnyVariant] = useState(false);
  const [game, setGame] = useState<any | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  // A failed request retains its intent ID, so the same tap can be retried safely.
  const moveIntentRef = useRef<{ key: string; id: string } | null>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [shape, setShape] = useState<TetroShape | null>(null);
  const [waitingPlayers, setWaitingPlayers] = useState(1);
  const [matchStatus, setMatchStatus] = useState("Entrando en la cola online…");
  const [opponentShape, setOpponentShape] = useState<TetroShape | null>(null);
  const [opponentOrigin, setOpponentOrigin] = useState<{ x: number; y: number } | null>(null);
  const elapsedRef = useRef(0);
  const introStartRef = useRef<number | null>(null);
  const variant = `${props.gameMode}`;

  // Options menu + exit confirmation
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  // Opponent disconnection detection (Realtime Presence + 2 min grace)
  const DISCONNECT_GRACE_MS = 2 * 60 * 1000;
  const [oppDisconnectedAt, setOppDisconnectedAt] = useState<number | null>(null);
  const [disconnectRemaining, setDisconnectRemaining] = useState<number>(DISCONNECT_GRACE_MS);
  const finishingRef = useRef(false);
  const prevPhaseRef = useRef<string | null>(null);
  const prevWinnerRef = useRef<Player | null>(null);
  const leftCupRef = useRef<HTMLDivElement | null>(null);
  const rightCupRef = useRef<HTMLDivElement | null>(null);
  const [phaseFlash, setPhaseFlash] = useState(false);

  const effects = useOnlineEffects(setState, [leftCupRef, rightCupRef]);
  const effectsRef = useRef(effects);
  effectsRef.current = effects;
  const submittingRef = useRef(false);
  const queueCleanupRef = useRef<Promise<unknown>>(Promise.resolve());
  const cancellingQueueRef = useRef(false);

  // Helper: handle a server matchmaking response uniformly.
  const consumeMatchResult = (result: any) => {
    if (!isPlayableGame(result.game)) return;
    setMatchStatus("Rival encontrado. Preparando partida…");
    setGame(result.game);
    effectsRef.current.apply(result.game.state as OnlineState, false);
    const isP1 = result.isP1 as boolean;
    const warning = (result.game.match_warning ?? { kind: "ok" }) as MatchWarning;
    // Resume: if the game already has progress (any score, any placed cell,
    // or any flips done this turn), jump straight back into it. Don't replay
    // the 5s intro.
    const gs = result.game.state as GameState | null;
    const hasProgress =
      !!gs &&
      !gs.winner &&
      (gs.players?.[1]?.score > 0 ||
        gs.players?.[2]?.score > 0 ||
        gs.flipsThisTurn > 0 ||
        (Array.isArray(gs.board) && gs.board.some((row) => row.some((c) => c !== null))));
    if ((hasProgress || props.resumeGameId) && warning.kind === "ok") {
      setPhase({ kind: "in-game", gameId: result.game.id, isP1 });
      toast.success("Reconectado a la partida");
      return;
    }
    if (warning.kind === "same") {
      if (warning.forceChangeUserId === props.userId) {
        setPhase({ kind: "force-change", gameId: result.game.id, isP1 });
      } else {
        setPhase({ kind: "wait-rival-fruit", gameId: result.game.id, isP1 });
      }
    } else if (warning.kind === "color") {
      setPhase({ kind: "warn-color", gameId: result.game.id, isP1 });
    } else {
      startIntro(result.game.id, isP1);
    }
  };

  const startIntro = (gameId: string, isP1: boolean) => {
    introStartRef.current = Date.now();
    setPhase({ kind: "intro", gameId, isP1, countdown: 5 });
  };

  // ---- MATCHMAKING ----
  useEffect(() => {
    if (phase.kind !== "searching") return;
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const gate = createQueueGate();
    let matched = false;
    const accept = (result: any) => {
      if (cancelled || matched || cancellingQueueRef.current || !isPlayableGame(result.game)) return;
      matched = true;
      consumeMatchResult(result);
    };
    const tryMatch = async () => {
      if (cancelled || matched || cancellingQueueRef.current || !gate.enter(Date.now())) return;
      try {
        await queueCleanupRef.current;
        if (cancelled) return;
        if (props.resumeGameId) {
          const active = await getActive();
          if (cancelled) return;
          if (!active || active.id !== props.resumeGameId) {
            toast.info("La partida ya ha terminado"); props.onExit(); return;
          }
          accept({ game: active, isP1: active.p1_id === props.userId });
          return;
        }
        const result = await enterQueue({
          data: {
            mode: props.gameMode,
            fruit: props.fruit,
            displayName: props.displayName,
            allowAnyVariant,
          },
        });
        if (cancelled) return;
        if (result.status === "queued") {
          setWaitingPlayers(result.waitingPlayers);
          setMatchStatus(
            allowAnyVariant
              ? `Buscando en cualquier variante… (${result.waitingPlayers} en cola del mismo modo)`
              : result.waitingPlayers > 1
                ? `Hay ${result.waitingPlayers} jugadores buscando ${props.gameMode}. Intentando cerrar emparejamiento…`
                : "Estás en cola. Esperando a otro jugador con el mismo modo…",
          );
          return;
        }
        accept(result);
      } catch (error) {
        if (!cancelled) setMatchStatus(matchmakingError(error, navigator.onLine));
      } finally {
        gate.release();
      }
    };

    (async () => {
      await tryMatch();
      if (cancelled || matched) return;

      channel = supabase
        .channel(`mm-${props.userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "matchmaking_queue" },
          (payload) => {
            const row = payload.new as { user_id?: string };
            const old = payload.old as { user_id?: string };
            if ((row.user_id ?? old.user_id) === props.userId) return;
            void tryMatch();
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "online_games", filter: `p2_id=eq.${props.userId}` },
          (payload) => accept({ game: payload.new, isP1: false, status: "matched" }),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "online_games", filter: `p1_id=eq.${props.userId}` },
          (payload) => accept({ game: payload.new, isP1: true, status: "matched" }),
        )
        .subscribe();

      timer = setInterval(() => {
        if (matched || cancelled) return;
        if (props.resumeGameId) { void tryMatch(); return; }
        elapsedRef.current += 2;
        if (elapsedRef.current >= 15 && !allowAnyVariant) {
          if (!cancelled) setPhase({ kind: "offer-any" });
        } else if (elapsedRef.current >= 30) {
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
      queueCleanupRef.current = leaveQueue().catch(() => {});
    };
  }, [phase.kind, props.userId, props.fruit, props.gameMode, props.displayName, variant, enterQueue, leaveQueue, allowAnyVariant, props.resumeGameId, getActive]);

  // ---- GAME REALTIME (state + opponent presence) ----
  const gameId =
    phase.kind === "in-game" || phase.kind === "intro" || phase.kind === "warn-color" || phase.kind === "force-change" || phase.kind === "wait-rival-fruit"
      ? phase.gameId
      : null;
  const gameChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const opponentPresentRef = useRef<boolean>(true);
  const [, forcePresenceTick] = useState(0);
  useEffect(() => {
    if (!gameId) return;
    // Compute opponent id from current game/phase snapshot.
    const oppUid =
      game && (phase.kind === "in-game" || phase.kind === "intro" || phase.kind === "warn-color" || phase.kind === "force-change" || phase.kind === "wait-rival-fruit")
        ? (phase.isP1 ? (game.p2_id as string) : (game.p1_id as string))
        : null;
    const evaluatePresence = (chan: ReturnType<typeof supabase.channel>) => {
      if (!oppUid) return;
      const presence = chan.presenceState() as Record<string, Array<{ user_id?: string }>>;
      const flat = Object.values(presence).flat();
      const online = flat.some((p) => p?.user_id === oppUid);
      opponentPresentRef.current = online;
      setOppDisconnectedAt((cur) => (online ? null : (cur ?? Date.now())));
      forcePresenceTick((n) => n + 1);
    };
    const ch = supabase
      .channel(`game-${gameId}`, {
        config: { broadcast: { self: false }, presence: { key: props.userId } },
      })
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "online_games", filter: `id=eq.${gameId}` },
        (payload) => {
          const g: any = payload.new;
          if (!g.state || g.status === "initializing" || g.state_version < gameRef.current?.state_version) return;
          setGame(g);
          effectsRef.current.apply(g.state as OnlineState);
          // React to warning resolution
          const warn = (g.match_warning ?? { kind: "ok" }) as MatchWarning;
          setPhase((cur) => {
            if (cur.kind !== "warn-color" && cur.kind !== "force-change" && cur.kind !== "wait-rival-fruit") return cur;
            if (warn.kind === "ok") {
              introStartRef.current = Date.now();
              return { kind: "intro", gameId: cur.gameId, isP1: cur.isP1, countdown: 5 };
            }
            if (warn.kind === "same") {
              if (warn.forceChangeUserId === props.userId) {
                return { kind: "force-change", gameId: cur.gameId, isP1: cur.isP1 };
              }
              return { kind: "wait-rival-fruit", gameId: cur.gameId, isP1: cur.isP1 };
            }
            return cur;
          });
        },
      )
      .on("broadcast", { event: "hover" }, (payload) => {
        const p: any = payload.payload;
        if (p?.userId && p.userId !== props.userId) {
          setOpponentOrigin(p.origin ?? null);
          setOpponentShape(Array.isArray(p.shape) && p.shape.length <= 8 && p.shape.every((c: any) => Number.isInteger(c?.x) && Number.isInteger(c?.y)) ? p.shape : null);
        }
      })
      .on("presence", { event: "sync" }, () => evaluatePresence(ch))
      .on("presence", { event: "join" }, () => evaluatePresence(ch))
      .on("presence", { event: "leave" }, () => evaluatePresence(ch))
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          try {
            await ch.track({ user_id: props.userId, online_at: new Date().toISOString() });
            const { data: latest } = await supabase.from("online_games").select("*").eq("id", gameId).single();
            if (latest?.state && latest.status !== "initializing") { setGame(latest); effectsRef.current.apply(latest.state as unknown as OnlineState); }
          } catch {}
        }
      });
    gameChannelRef.current = ch;
    return () => {
      gameChannelRef.current = null;
      ch.untrack().catch(() => {});
      supabase.removeChannel(ch);
    };
  }, [gameId, props.userId, game?.id, phase.kind === "in-game" || phase.kind === "intro" || phase.kind === "warn-color" || phase.kind === "force-change" || phase.kind === "wait-rival-fruit" ? phase.isP1 : null]);

  // Broadcast my hover via the same game channel
  // Throttled to one message every HOVER_SEND_MS, always sending the latest
  // position last, and never repeating a position the rival already has.
  const hoverRef = useRef<{
    latest: { x: number; y: number } | null;
    shape: TetroShape | null;
    sentKey: string | null;
    lastSentAt: number;
    timer: ReturnType<typeof setTimeout> | null;
  }>({ latest: null, shape: null, sentKey: null, lastSentAt: 0, timer: null });
  useEffect(() => {
    if (phase.kind !== "in-game") return;
    const h = hoverRef.current;
    const canPreview = state?.current === (phase.isP1 ? 1 : 2) && !state?.winner && !confirmExitOpen && !optionsOpen && !effects.animating;
    h.latest = canPreview ? origin : null;
    h.shape = canPreview ? shape : null;
    const flush = () => {
      h.timer = null;
      const ch = gameChannelRef.current;
      if (!ch) return;
      const key = JSON.stringify([h.latest, h.shape]);
      if (key === h.sentKey) return;
      h.sentKey = key;
      h.lastSentAt = performance.now();
      ch.send({ type: "broadcast", event: "hover", payload: { userId: props.userId, origin: h.latest, shape: h.shape } });
    };
    const wait = HOVER_SEND_MS - (performance.now() - h.lastSentAt);
    if (wait <= 0) flush();
    else if (!h.timer) h.timer = setTimeout(flush, wait);
  }, [origin, shape, phase.kind, props.userId, state?.current, state?.winner, confirmExitOpen, optionsOpen, effects.animating]);
  useEffect(() => {
    const h = hoverRef.current;
    return () => {
      if (h.timer) clearTimeout(h.timer);
      h.timer = null;
    };
  }, []);

  // Set initial shape preview when state changes
  useEffect(() => {
    if (state && state.sharedHand[0]) setShape(state.sharedHand[0]);
  }, [state?.sharedHand]);

  // ---- INTRO COUNTDOWN ----
  useEffect(() => {
    if (phase.kind !== "intro") return;
    const start = introStartRef.current ?? Date.now();
    const tick = () => {
      const elapsed = (Date.now() - start) / 1000;
      const remaining = Math.max(0, 5 - elapsed);
      if (remaining <= 0) {
        setPhase({ kind: "in-game", gameId: phase.gameId, isP1: phase.isP1 });
        return;
      }
      setPhase((cur) => (cur.kind === "intro" ? { ...cur, countdown: remaining } : cur));
    };
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [phase.kind, phase.kind === "intro" ? phase.gameId : null]);

  const myPlayer: Player | null =
    phase.kind === "in-game" || phase.kind === "intro" ? (phase.isP1 ? 1 : 2) : null;
  const isMyTurn = !!state && myPlayer !== null && state.current === myPlayer && !state.winner && phase.kind === "in-game";

  const oppPlayerId: Player | null = myPlayer === 1 ? 2 : myPlayer === 2 ? 1 : null;

  // Heartbeats are small server writes to the separate presence table, not the
  // board. No more than one request is in flight, including after reconnecting.
  useEffect(() => {
    if (!gameId || state?.winner) return;
    let cancelled = false;
    let busy = false;
    const beat = async () => {
      if (busy || !navigator.onLine || document.visibilityState === "hidden") return;
      busy = true;
      try { await heartbeat({ data: { gameId } }); } catch { /* next heartbeat retries */ }
      finally { busy = false; }
    };
    const refresh = () => { if (!cancelled) void beat(); };
    refresh();
    const interval = setInterval(refresh, 10000);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true; clearInterval(interval);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [gameId, state?.winner, heartbeat]);

  // The countdown can request a check, never decide who wins. SQL checks the
  // real last heartbeat under lock; an alive rival gets a new remaining time.
  const claimDisconnection = async () => {
    const latest = gameRef.current;
    if (finishingRef.current || !latest || latest.status === "finished" || !navigator.onLine) return;
    finishingRef.current = true;
    try {
      const result = await claimDisconnect({ data: { gameId: latest.id, expectedVersion: latest.state_version } });
      setGame(result.game);
      if (result.game.state) effectsRef.current.apply(result.game.state as OnlineState);
      if (result.remainingMs !== null) {
        setOppDisconnectedAt(Date.now() - DISCONNECT_GRACE_MS + result.remainingMs);
      } else if (!result.applied) {
        setOppDisconnectedAt(Date.now());
      }
    } catch { setOppDisconnectedAt(Date.now() - DISCONNECT_GRACE_MS + 10000); }
    finally { finishingRef.current = false; }
  };

  // A sunset timer never writes a ticking GameState. When its time is due,
  // ask the server; only the database clock is used to decide the timeout.
  useEffect(() => {
    if (!gameId || game?.status !== "active" || game?.state?.mode !== "sunset" || game.state.winner) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const result = await expireTurn({ data: { gameId } });
        if (cancelled) return;
        setGame(result.game);
        if (result.game.state) effectsRef.current.apply(result.game.state as OnlineState);
        if (result.remainingMs !== null && result.game.status === "active") {
          timer = setTimeout(check, Math.max(250, result.remainingMs));
        }
      } catch { if (!cancelled) timer = setTimeout(check, 10000); }
    };
    const delay = Math.max(0, game.state.timers[game.state.current] - Math.max(0, Date.now() - Date.parse(game.turn_started_at)));
    timer = setTimeout(check, delay);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [gameId, game?.state_version, game?.status, expireTurn]);

  // ---- MUSIC & BACKGROUND (sunshine / sunset) ----
  // Only while a match is on screen; in the lobby the slot is released and
  // the menu music comes back through the music director.
  const inMatch = phase.kind === "in-game" || phase.kind === "intro";
  const matchTrack = !inMatch || !state ? null : pairTrack(activePair, state.phase === "night" || state.winner ? "night" : "day");
  useEffect(() => {
    setMusic("match", matchTrack);
  }, [matchTrack]);

  // Release the match music on unmount.
  useEffect(() => () => setMusic("match", null), []);

  // Sync global background gradient with current phase, like the local game.
  useEffect(() => {
    if (!state || (phase.kind !== "in-game" && phase.kind !== "intro")) return;
    const root = document.documentElement;
    root.dataset.phase = state.winner ? "finale" : state.phase;
    return () => {
      delete root.dataset.phase;
    };
  }, [state?.phase, state?.winner, phase.kind]);

  // Phase transition feedback (twilight -> night) + winner SFX.
  useEffect(() => {
    if (!state) return;
    if (prevPhaseRef.current && prevPhaseRef.current !== state.phase) {
      playPhase();
      setPhaseFlash(true);
      const id = setTimeout(() => setPhaseFlash(false), PHASE_OVERLAY_MS);
      prevPhaseRef.current = state.phase;
      return () => clearTimeout(id);
    }
    prevPhaseRef.current = state.phase;
  }, [state?.phase]);

  useEffect(() => {
    if (!state) return;
    if (state.winner && prevWinnerRef.current !== state.winner) {
      prevWinnerRef.current = state.winner;
      const cheer = () => {
        playClink();
        playApplause(2);
      };
      // A match that ended by disconnect or forfeit shows its own message
      // straight away, so the glasses only toast after a played-out win.
      if (state.message === "Rival desconectado" || state.message === "Abandono") {
        cheer();
        return;
      }
      return runCupToast([leftCupRef.current, rightCupRef.current], cheer);
    }
    if (!state.winner) prevWinnerRef.current = null;
  }, [state?.winner]);

  // Countdown + auto-victory when opponent stays disconnected.
  useEffect(() => {
    if (oppDisconnectedAt === null) {
      setDisconnectRemaining(DISCONNECT_GRACE_MS);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, DISCONNECT_GRACE_MS - (Date.now() - oppDisconnectedAt));
      setDisconnectRemaining(remaining);
      if (remaining <= 0 && myPlayer && !state?.winner) {
        void claimDisconnection();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [oppDisconnectedAt, myPlayer, state?.winner]);

  // Unified exit handler: in an active game, exiting = giving the win to the rival.
  const requestExit = () => {
    if (phase.kind === "in-game" && state && !state.winner) {
      setOptionsOpen(false);
      setConfirmExitOpen(true);
      return;
    }
    props.onExit();
  };
  const confirmExitAndForfeit = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    if (phase.kind === "in-game" && state && !state.winner && oppPlayerId) {
      try { await forfeit({ data: { gameId: game.id } }); }
      catch { finishingRef.current = false; toast.error("No se pudo salir. Inténtalo otra vez"); return; }
    }
    setConfirmExitOpen(false);
    props.onExit();
  };

  const handleCellClick = async (x: number, y: number) => {
    if (!state || !shape || !isMyTurn || phase.kind !== "in-game") return;
    // Block all interaction while the exit confirmation is open or while
    // we're in the middle of finalizing the game.
    if (confirmExitOpen || optionsOpen || finishingRef.current || submittingRef.current || effects.busy.current) return;
    const check = canPlace(state, shape, x, y);
    if (!check.ok) {
      toast.error(check.reason);
      return;
    }
    const rotation = rotationBetween(state.sharedHand[0], shape);
    const key = JSON.stringify([game.id, game.state_version, rotation, x, y]);
    const moveId = moveIntentRef.current?.key === key ? moveIntentRef.current.id : crypto.randomUUID();
    moveIntentRef.current = { key, id: moveId };
    submittingRef.current = true;
    try {
      const result = await submitMove({ data: {
        gameId: phase.gameId, moveId, rotation, x, y, expectedVersion: game.state_version,
      } });
      setGame(result.game);
      if (result.game.state) effectsRef.current.apply(result.game.state as OnlineState);
      if (result.kind === "stale") toast.info("La partida ha cambiado. Actualizando el tablero…");
      setOrigin(null); setOpponentOrigin(null);
      moveIntentRef.current = null;
    } catch { toast.error("No se pudo enviar el movimiento. Inténtalo otra vez"); }
    finally { submittingRef.current = false; }

  };

  const handleRotate = () => {
    if (!shape || !isMyTurn || confirmExitOpen || optionsOpen || effects.busy.current || submittingRef.current) return;
    setShape(rotateCW(shape));
  };

  const cancelSearch = async () => {
    if (cancellingQueueRef.current) return;
    cancellingQueueRef.current = true;
    try {
      const result = await leaveQueue();
      if (result.game) {
        if (isPlayableGame(result.game)) consumeMatchResult({ game: result.game, isP1: result.game.p1_id === props.userId });
        else {
          toast.info("Rival encontrado justo antes de cancelar. Preparando la partida…");
          setPhase({ kind: "searching" });
        }
      } else props.onExit();
    } catch { toast.error("No se pudo cancelar la búsqueda. Inténtalo otra vez"); }
    finally { cancellingQueueRef.current = false; }
  };

  const leavePendingMatch = async () => {
    if (finishingRef.current || !game) return;
    finishingRef.current = true;
    try { await forfeit({ data: { gameId: game.id } }); props.onExit(); }
    catch { toast.error("No se pudo salir. Inténtalo otra vez"); }
    finally { finishingRef.current = false; }
  };

  // ---- RENDER ----

  if (phase.kind === "searching") {
    return (
      <FitScreen>
        <div className="text-7xl animate-bounce">🥤</div>
        <h2 className="text-display text-3xl text-center" style={{ color: "var(--primary)" }}>
          {props.resumeGameId ? "Reconectando a tu partida…" : "Buscando rival..."}
        </h2>
        <p className="text-display text-foreground/70 text-center">
          Modo: <b>{allowAnyVariant ? "Cualquier variante" : props.gameMode}</b>
        </p>
        <div className="glass-board rounded-2xl px-5 py-4 text-center text-display text-sm text-foreground/75 max-w-md">
          <div>{matchStatus}</div>
          <div className="mt-1 text-xs opacity-60">Jugadores en cola para este modo: {waitingPlayers}</div>
        </div>
        <button onClick={cancelSearch} className="text-display px-6 py-3 rounded-full bg-white/80 hover:bg-white shadow">
          Cancelar
        </button>
      </FitScreen>
    );
  }

  if (phase.kind === "offer-any") {
    return (
      <FitScreen>
        <h2 className="text-display text-2xl text-center" style={{ color: "var(--primary)" }}>
          No se encuentran jugadores con tu variante
        </h2>
        <p className="text-display text-foreground/70 text-center max-w-md">
          ¿Quieres jugar contra otro jugador con una variante distinta?
        </p>
        <div className="flex gap-3 flex-wrap justify-center">
          <button
            onClick={() => {
              elapsedRef.current = 0;
              setAllowAnyVariant(true);
              setPhase({ kind: "searching" });
            }}
            className="text-display px-6 py-3 rounded-full text-primary-foreground shadow-lg"
            style={{ background: "var(--gradient-juice)" }}
          >
            Sí, cualquier variante
          </button>
          <button
            onClick={() => {
              elapsedRef.current = 0;
              setPhase({ kind: "searching" });
            }}
            className="text-display px-6 py-3 rounded-full bg-white/80 hover:bg-white shadow"
          >
            Seguir esperando
          </button>
          <button onClick={cancelSearch} className="text-display px-6 py-3 rounded-full bg-white/80 hover:bg-white shadow">
            Volver al menú
          </button>
        </div>
      </FitScreen>
    );
  }

  if (phase.kind === "offer-cpu") {
    return (
      <FitScreen>
        <h2 className="text-display text-2xl text-center" style={{ color: "var(--primary)" }}>
          No hay rivales disponibles
        </h2>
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
            onClick={cancelSearch}
            className="text-display px-6 py-3 rounded-full text-primary-foreground shadow-lg"
            style={{ background: "var(--gradient-juice)" }}
          >
            Volver al menú
          </button>
        </div>
      </FitScreen>
    );
  }

  if (phase.kind === "warn-color" || phase.kind === "force-change" || phase.kind === "wait-rival-fruit") {
    if (!game) return null;
    const myFruit = (phase.isP1 ? game.p1_fruit : game.p2_fruit) as FruitId;
    const rivalFruit = (phase.isP1 ? game.p2_fruit : game.p1_fruit) as FruitId;
    const isWait = phase.kind === "wait-rival-fruit";
    const isForce = phase.kind === "force-change";
    const title = isWait
      ? "Esperando al rival…"
      : isForce
        ? "Tenéis la misma fruta"
        : "Tu fruta es muy parecida a la del rival";
    const desc = isWait
      ? "El rival está cambiando su fruta para poder empezar la partida."
      : isForce
        ? "Debes cambiar de fruta para continuar. Elige otra:"
        : "¿Quieres cambiar tu fruta para diferenciarte mejor?";
    return (
      <FitScreen>
        <h2 className="text-display text-2xl text-center" style={{ color: "var(--primary)" }}>{title}</h2>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-center gap-1">
            <FruitSlice fruit={myFruit} size={72} />
            <div className="text-display text-sm">Tú · {fruitLabel(myFruit)}</div>
          </div>
          <div className="text-3xl">vs</div>
          <div className="flex flex-col items-center gap-1">
            <FruitSlice fruit={rivalFruit} size={72} />
            <div className="text-display text-sm">Rival · {fruitLabel(rivalFruit)}</div>
          </div>
        </div>
        <p className="text-display text-foreground/70 text-center max-w-md">{desc}</p>
        {!isWait && (
          <div className="grid grid-cols-6 gap-2 max-w-md">
            {SELECTABLE.map((f) => {
              const blocked = isForce && f === rivalFruit; // can't pick same
              return (
                <button
                  key={f}
                  disabled={blocked}
                  onClick={async () => {
                    try {
                      const result = await changeFruitFn({ data: { gameId: phase.gameId, fruit: f, expectedVersion: game.state_version } });
                      if (result.kind === "stale") toast.info("La partida ha cambiado. Actualizando…");
                      consumeMatchResult({ game: result.game, isP1: phase.isP1 });
                    } catch (e: any) {
                      toast.error(e?.message ?? "No se pudo cambiar la fruta");
                    }
                  }}
                  className={`p-2 rounded-xl transition-all ${
                    f === myFruit
                      ? "bg-accent ring-2 ring-foreground/30 scale-110"
                      : blocked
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
        )}
        {phase.kind === "warn-color" && (
          <div className="flex gap-3 flex-wrap justify-center">
            <button
              onClick={async () => {
                try {
                  const result = await ackColorFn({ data: { gameId: phase.gameId, expectedVersion: game.state_version } });
                  if (result.kind === "stale") toast.info("La partida ha cambiado. Actualizando…");
                  consumeMatchResult({ game: result.game, isP1: phase.isP1 });
                } catch (e: any) {
                  toast.error(e?.message ?? "Error");
                }
              }}
              className="text-display px-6 py-3 rounded-full text-primary-foreground shadow-lg"
              style={{ background: "var(--gradient-juice)" }}
            >
              Continuar igualmente
            </button>
          </div>
        )}
        <button onClick={leavePendingMatch} className="text-display px-6 py-2 rounded-full bg-white/80 hover:bg-white shadow">
          Salir
        </button>
      </FitScreen>
    );
  }

  // intro + in-game share board layout
  if (!state || !game || (phase.kind !== "in-game" && phase.kind !== "intro")) return null;

  const oppPlayer: Player = phase.isP1 ? 2 : 1;
  const showOpponentGhost = phase.kind === "in-game" && state.current === oppPlayer && opponentOrigin && (opponentShape ?? state.sharedHand[0]);

  const myFruitColor = fruitColor(state.players[myPlayer!].fruit);
  const oppFruitColor = fruitColor(state.players[oppPlayer].fruit);
  // One screen, no scroll: the HUD keeps its natural size and the board takes
  // the rest. On a short sideways screen the HUD goes beside the board.
  const {layout, compact} = pickArenaLayout(vw,vh);
  const side = layout === "side";
  const scenePhase = state.winner ? "night" : state.phase === "night" ? "sunset" : "sunshine";
  const myCup = (
        <SmoothieCup
          player={myPlayer!}
          score={state.players[myPlayer!].score}
          max={WIN_SCORE}
          active={state.current === myPlayer && !state.winner}
          fruitColor={myFruitColor}
          name={`Tú · ${props.displayName}`}
          fruit={state.players[myPlayer!].fruit}
          compact={compact}
        />
  );
  const oppCup = (
        <SmoothieCup
          player={oppPlayer}
          score={state.players[oppPlayer].score}
          max={WIN_SCORE}
          active={state.current === oppPlayer && !state.winner}
          fruitColor={oppFruitColor}
          name={`Rival · ${phase.isP1 ? game.p2_name : game.p1_name}`}
          fruit={state.players[oppPlayer].fruit}
          compact={compact}
        />
  );
  const recipes = <div className="lounge-recipes" aria-label="Recetas en orden de juego">
    {state.sharedHand.slice(0,3).map((recipe,i)=>{
      const owner = i===1 ? (state.current===1 ? 2 : 1) : state.current;
      return <RecipeCard key={i} shape={i===0 && isMyTurn && shape ? shape : recipe}
        fruit={state.players[owner].fruit} color={fruitColor(state.players[owner].fruit)}
        selected={i===0} onRotate={i===0 && isMyTurn ? handleRotate : undefined}
        size={compact ? i===0 ? 14 : 10 : i===0 ? 28 : 20}/>;
    })}
    <button className="touch-rotate lounge-button" aria-label="Rotar 90°" onClick={handleRotate} disabled={!(shape && isMyTurn)}><span aria-hidden>↻</span><small>ROTAR 90°</small></button>
  </div>;
  const statusBox = (
        <div className="glass-board rounded-2xl p-2 md:p-3 text-display text-center flex-1 min-w-0">
          <div className="text-xs opacity-60">{state.phase === "twilight" ? "☀️ Sunshine!" : "🌙 Golden Hour"}</div>
          <div className={`${compact ? "text-sm" : "text-lg"} ${isMyTurn ? "text-primary font-bold" : "opacity-60"}`}>
            {state.winner
              ? state.winner === myPlayer
                ? "🎉 ¡Has ganado!"
                : "😢 Has perdido"
              : isMyTurn
                ? "Tu turno"
                : "Turno del rival"}
          </div>
          {state.winner && state.message && (
            <div className="text-display text-[11px] md:text-xs opacity-80 mt-0.5">
              {state.winner === myPlayer
                ? (state.message === "Rival desconectado"
                    ? "Tu rival no reconectó a tiempo"
                    : state.message === "Abandono"
                      ? "Tu rival abandonó la partida"
                      : state.message)
                : (state.message === "Rival desconectado"
                    ? "No reconectaste a tiempo"
                    : state.message === "Abandono"
                      ? "Abandonaste la partida"
                      : state.message)}
            </div>
          )}
        </div>
  );
  const buttons = <SettingsMenu placement="down" open={optionsOpen} onToggle={()=>setOptionsOpen(v=>!v)}
    muted={muted} volume={volume} gamepadName={null} screenMode={override} onScreenModeChange={setOverride}
    boardSkin={props.boardSkin} onBoardSkinChange={props.setBoardSkin}
    previewStyle={props.previewStyle} onPreviewStyleChange={props.setPreviewStyle}
    musicPair={props.musicPair} activePair={activePair} onMusicPairChange={props.setMusicPair}
    onMuteToggle={()=>{setMutedState(!muted);setMuted(!muted);}}
    onVolumeChange={v=>{setVolumeState(v);setVolume(v);}} onExit={requestExit}/>;
  const boardCell = (
    <div className="w-full h-full arena-board">
        <BoardView
          state={state}
          selectedShape={isMyTurn && !effects.animating && !confirmExitOpen && !optionsOpen ? shape : null}
          clearing={effects.clearing}
          flipping={effects.flipping}
          skin={props.boardSkin}
          previewStyle={props.previewStyle}
          origin={isMyTurn ? origin : null}
          onOriginChange={(o) => setOrigin(o)}
          onPlace={(x, y) => handleCellClick(x, y)}
          onRotate={handleRotate}
          touchMode={isMobile}
          boardWidth="fit"
          opponentShape={showOpponentGhost && !effects.animating ? opponentShape ?? state.sharedHand[0] : null}
          opponentOrigin={showOpponentGhost && !effects.animating ? opponentOrigin : null}
        />
    </div>
  );

  return (
    <div className="arena">
      <SceneBackground day={props.sceneDay ?? 1} variant={props.scenario ?? "real"} phase={scenePhase}/>
      {phase.kind === "intro" && (
        <IntroOverlay
          starterName={state.current === (phase.isP1 ? 1 : 2) ? props.displayName : (phase.isP1 ? game.p2_name : game.p1_name)}
          starterIsMe={state.current === (phase.isP1 ? 1 : 2)}
          countdown={phase.countdown}
        />
      )}

      <MatchLayout layout={layout} compact={compact} phase={scenePhase}
        header={<>
          <div className="lounge-header-side">{!compact && <div className="lounge-session glass-board"><span className="lounge-mode-name">ONLINE LOUNGE</span></div>}</div>
          <PhasePlaque phase={scenePhase} label={state.winner ? "Night" : state.phase === "twilight" ? "Sunshine" : state.mode === "rainbow" ? "Rainbow Hour" : "Golden Hour"} />
          <div className="lounge-header-side is-end">{buttons}</div>
        </>}
        left={<div ref={leftCupRef} className="w-full shrink-0">{myPlayer===1 ? myCup : oppCup}</div>}
        right={<div ref={rightCupRef} className="w-full shrink-0">{myPlayer===1 ? oppCup : myCup}</div>}
        board={boardCell} footer={recipes}/>
      {state.winner && <div className="lounge-result-status">{statusBox}</div>}

      {effects.multi !== null && <MultiLineBanner count={effects.multi}/>}
      <OnlineFlyingFruits fruits={effects.flying}/>

      {/* Exit confirmation */}
      <AlertDialog open={confirmExitOpen} onOpenChange={setConfirmExitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Salir de la partida?</AlertDialogTitle>
            <AlertDialogDescription>
              Si sales perderás la partida.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Seguir jugando</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmExitAndForfeit}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Salir y perder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Opponent disconnect overlay */}
      {oppDisconnectedAt !== null && !state.winner && phase.kind === "in-game" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-none">
          <div className="bg-background rounded-2xl px-6 py-5 shadow-2xl text-center max-w-sm mx-4">
            <div className="text-4xl mb-2">📡</div>
            <div className="text-display text-lg mb-1" style={{ color: "var(--primary)" }}>
              Rival desconectado
            </div>
            <p className="text-display text-sm text-foreground/70 mb-3">
              Esperando a que vuelva. Si no regresa, ganarás automáticamente.
            </p>
            <div className="text-display text-3xl font-bold tabular-nums">
              {formatMs(disconnectRemaining)}
            </div>
          </div>
        </div>
      )}

      {phaseFlash && (
        <PhaseTransition title={state.mode === "rainbow" ? "Rainbow Hour" : "Golden Hour"} hint="Ahora puedes solapar y exprimir las frutas del rival" />
      )}

      {/* Auto-victory by disconnect: clear full-screen message */}
      {state.winner && (state.message === "Rival desconectado" || state.message === "Abandono") && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-none">
          <div className="bg-background rounded-2xl px-6 py-5 shadow-2xl text-center max-w-sm mx-4">
            <div className="text-5xl mb-2">{state.winner === myPlayer ? "🏆" : "😢"}</div>
            <div className="text-display text-xl mb-1" style={{ color: "var(--primary)" }}>
              {state.winner === myPlayer ? "¡Has ganado!" : "Has perdido"}
            </div>
            <p className="text-display text-sm text-foreground/70">
              {state.message === "Rival desconectado"
                ? (state.winner === myPlayer
                    ? "Tu rival no logró reconectar en 2 minutos."
                    : "No reconectaste a tiempo. La partida fue otorgada a tu rival.")
                : (state.winner === myPlayer
                    ? "Tu rival abandonó la partida."
                    : "Abandonaste la partida.")}
            </p>
          </div>
        </div>
      )}

      {/* Fireworks on victory */}
      {state.winner && <Fireworks />}
    </div>
  );
}

function formatMs(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function IntroOverlay({ starterName, starterIsMe, countdown }: { starterName: string; starterIsMe: boolean; countdown: number }) {
  const showCount = countdown <= 3;
  const num = Math.max(1, Math.ceil(countdown));
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="text-display text-white text-4xl md:text-6xl mb-4 animate-pulse text-center px-4">
        {starterIsMe ? "¡Empiezas tú!" : `Empieza ${starterName}`}
      </div>
      {showCount && (
        <div
          key={num}
          className="text-display text-white font-bold"
          style={{ fontSize: "10rem", animation: "bounce 0.6s ease" }}
        >
          {num}
        </div>
      )}
    </div>
  );
}

