import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FruitId, GameMode, GameState, SunsetDay, TetroShape } from "@/game/types";
import { createInitialState, place, SIZE, WIN_SCORE, canPlace } from "@/game/engine";
import { rotateCW, shapeBounds } from "@/game/tetrominoes";
import { createButtonLatch, type ButtonLatch } from "@/game/buttonLatch";
import { pickArenaLayout } from "@/components/game/arenaLayout";
import FruitSlice, { fruitColor } from "@/components/FruitSlice";
import BoardView, { type BoardSkin, type PreviewStyle } from "@/components/Board";
import RecipeCard from "@/components/RecipeCard";
import SmoothieCup from "@/components/SmoothieCup";
import Fireworks from "@/components/Fireworks";
import { thinkDelayMs, type Difficulty } from "@/game/enemyEngine";
import { sunsetThinkDelayMs, type SunsetAILevel } from "@/game/sunsetEnemy";
import { requestAIMove } from "@/game/aiClient";
import { applyElapsed, expireClock } from "@/game/sunsetClock";
import SunsetClock from "@/components/SunsetClock";
import { playApplause, playBubble, playDrop, playError, playJingle, playRotate, playSplash, playTick, playBlenderSplash, playClink } from "@/lib/sounds";
import { setMuted, isMuted, setVolume, getVolume } from "@/lib/sounds";
import { Settings, X, RotateCcw, LogOut, Volume2, VolumeX, Smartphone, Monitor, Wand2, Sparkles, TreePine, Square, Waves, Slice, Circle, Music, Shuffle } from "lucide-react";
import { useMobileMode, type MobileOverride } from "@/hooks/use-mobile-mode";
import { SceneBackground } from "@/components/SceneBackground";
import { type SceneDay } from "@/lib/scenarios";
import { type Scenario } from "@/components/game/constants";
import { MUSIC_PAIRS, randomPairId, pairAudioCache, getPairAudio, stopAllMatchMusic, type MusicPairId, type MusicPairChoice } from "@/components/game/matchMusic";

/** Last pair used (module-level) to avoid immediate repeats on auto. */
let lastPlayedPair: MusicPairId | null = null;

export default function Arena({
  p1Fruit,
  p2Fruit,
  p1Name,
  p2Name,
  cpuPlayer,
  difficulty,
  gameMode,
  sunsetDay,
  sunsetAILevel,
  musicPair,
  setMusicPair,
  boardSkin,
  setBoardSkin,
  previewStyle,
  setPreviewStyle,
  scenario,
  sceneDay,
  onExit,
}: {
  p1Fruit: FruitId;
  p2Fruit: FruitId;
  p1Name: string;
  p2Name: string;
  cpuPlayer: 1 | 2 | null;
  difficulty: Difficulty;
  gameMode: GameMode;
  sunsetDay: SunsetDay;
  sunsetAILevel: SunsetAILevel;
  musicPair: MusicPairChoice;
  setMusicPair: (v: MusicPairChoice) => void;
  boardSkin: BoardSkin;
  setBoardSkin: (s: BoardSkin) => void;
  previewStyle: PreviewStyle;
  setPreviewStyle: (s: PreviewStyle) => void;
  scenario: Scenario;
  sceneDay: SceneDay;
  onExit: () => void;
}) {
  const [state, setState] = useState<GameState>(() =>
    createInitialState(p1Fruit, p2Fruit, undefined, { mode: gameMode, sunsetDay }),
  );
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);
  const [shapeOverride, setShapeOverride] = useState<Record<number, TetroShape>>({});
  const [clearing, setClearing] = useState<Map<string, FruitId>>(new Map());
  const [flipping, setFlipping] = useState<Set<string>>(new Set());
  const [phaseFlash, setPhaseFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Origin of the current piece (top-left of its bounding box on the board).
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [cpuThinking, setCpuThinking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [muted, setMutedState] = useState<boolean>(() => isMuted());
  const [volume, setVolumeState] = useState<number>(() => getVolume());
  const [animating, setAnimating] = useState(false);
  // Finale: when a winner is set, show fireworks/night-beach background first,
  // then reveal the result overlay after a short delay.
  const [showWinOverlay, setShowWinOverlay] = useState(false);
  // Phase 2 transition: triggered when state.phase flips to "night".
  const [phaseFlipping, setPhaseFlipping] = useState<Set<string>>(new Set());
  const [phase2Splash, setPhase2Splash] = useState(false);
  // Sunset Rush: moment (performance.now) the current player's clock started.
  const [clockStart, setClockStart] = useState<number | null>(null);
  const clockStartRef = useRef<number | null>(null);

  // Resolve the active pair for this match. "auto" picks a random pair (avoiding
  // an immediate repeat of the previously played one) and locks it for the
  // duration of the match — until reset/exit triggers a re-pick.
  const [activePair, setActivePair] = useState<MusicPairId>(() => {
    if (musicPair !== "auto") return musicPair;
    const id = randomPairId(lastPlayedPair ?? undefined);
    lastPlayedPair = id;
    return id;
  });
  // If the user manually changes the pair from the in-game menu, switch live.
  useEffect(() => {
    if (musicPair !== "auto") setActivePair(musicPair);
  }, [musicPair]);

  // Match music: drive both tracks from the current phase using the active
  // pair. Pair audio elements live in a module-level cache so StrictMode
  // cannot stack duplicate tracks.
  useEffect(() => {
    const pair = getPairAudio(activePair);
    if (!pair) return;
    const { day, night } = pair;
    // Pause every other pair to ensure only the active one can play.
    for (const [id, entry] of pairAudioCache.entries()) {
      if (id !== activePair) {
        entry.day.pause();
        entry.night.pause();
      }
    }
    const isFinale = !!state.winner;
    const wantNight = state.phase === "night" || isFinale;
    const target = wantNight ? night : day;
    const other = wantNight ? day : night;
    other.pause();
    if (!isMuted() && target.paused) {
      target.play().catch(() => {
        const resume = () => {
          target.play().catch(() => {});
          window.removeEventListener("pointerdown", resume);
          window.removeEventListener("keydown", resume);
        };
        window.addEventListener("pointerdown", resume, { once: true });
        window.addEventListener("keydown", resume, { once: true });
      });
    }
    return () => {
      // When Arena unmounts (exit to home), stop everything.
      // We can't tell from inside the effect if this is unmount vs phase
      // change, so we only fully stop on unmount via the second effect below.
    };
  }, [state.phase, state.winner, activePair]);

  // Stop ALL match music when Arena unmounts (returning to home).
  useEffect(() => {
    return () => stopAllMatchMusic();
  }, []);

  // Mobile mode (auto-detected, with manual override stored in localStorage).
  const { mobile, override, setOverride, vw, vh } = useMobileMode();
  const { layout, compact } = pickArenaLayout(vw, vh);

  // Refs used to compute "fruit flies to cup" animations on line clears.
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const cup1Ref = useRef<HTMLDivElement | null>(null);
  const cup2Ref = useRef<HTMLDivElement | null>(null);

  type FlyingFruit = {
    id: number;
    fruit: FruitId;
    owner: 1 | 2;
    left: number;
    top: number;
    size: number;
    dx: number;
    dy: number;
  };
  const [flying, setFlying] = useState<FlyingFruit[]>([]);

  // Multi-line announcement banner ("Multi-line x N").
  const [multiBanner, setMultiBanner] = useState<{ count: number } | null>(null);

  // Track mount status + pending timeouts so we can cancel everything if the
  // user exits the arena mid-animation. Without this, a setTimeout firing
  // setState on an unmounted component (or accessing detached refs) can throw
  // and appear to "close the game" right after a line completes.
  const mountedRef = useRef(true);
  const timeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const flyingIdRef = useRef(1);
  const safeTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timeoutsRef.current.delete(id);
      if (!mountedRef.current) return;
      try {
        fn();
      } catch (err) {
        // Never let an animation error crash the game.
        console.error("Animation step error", err);
        setAnimating(false);
      }
    }, ms);
    timeoutsRef.current.add(id);
    return id;
  };
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const id of timeoutsRef.current) clearTimeout(id);
      timeoutsRef.current.clear();
    };
  }, []);

  const playerName = (p: 1 | 2) => (p === 1 ? p1Name : p2Name);
  const playerColor = state.current === 1 ? "var(--player1)" : "var(--player2)";

  // Sync the global background gradient with the current phase.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.phase = state.winner ? "finale" : state.phase;
    return () => {
      delete root.dataset.phase;
    };
  }, [state.phase, state.winner]);

  // When the game is won, delay the result overlay so the night-beach
  // transition + first fireworks are visible before the modal appears.
  useEffect(() => {
    if (!state.winner) {
      setShowWinOverlay(false);
      return;
    }
    // Cups-toast animation: cups slide toward the center, growing, then
    // clink. We delay the winner modal so the celebration plays first.
    const cups: Array<{ el: HTMLDivElement | null; side: "left" | "right" }> = [
      { el: cup1Ref.current, side: "left" },
      { el: cup2Ref.current, side: "right" },
    ];
    // Snapshot original inline transforms/transitions so we can restore them
    // on cleanup (e.g. when the player taps "Play again").
    const snapshots = cups.map(({ el }) => ({
      transform: el?.style.transform ?? "",
      transition: el?.style.transition ?? "",
      zIndex: el?.style.zIndex ?? "",
    }));
    const targets: Array<{ tx: number; ty: number } | null> = cups.map(({ el, side }) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const stopShort = Math.min(window.innerWidth, window.innerHeight) * 0.06;
      const sign = side === "left" ? 1 : -1;
      return {
        tx: window.innerWidth / 2 - cx - sign * stopShort,
        ty: window.innerHeight / 2 - cy,
      };
    });
    const tApproach = setTimeout(() => {
      cups.forEach(({ el }, i) => {
        const t = targets[i];
        if (!el || !t) return;
        el.classList.add("cup-celebrating");
        el.style.transform = `translate(${t.tx}px, ${t.ty}px) scale(2.1)`;
      });
    }, 400);
    const tClink = setTimeout(() => {
      cups.forEach(({ el, side }) => {
        if (!el) return;
        el.classList.add(side === "left" ? "cup-clink-left" : "cup-clink-right");
      });
      playClink();
      playApplause(2);
    }, 1250);
    const tModal = setTimeout(() => setShowWinOverlay(true), 2400);
    return () => {
      clearTimeout(tApproach);
      clearTimeout(tClink);
      clearTimeout(tModal);
      cups.forEach(({ el }, i) => {
        if (!el) return;
        el.classList.remove("cup-celebrating", "cup-clink-left", "cup-clink-right");
        el.style.transform = snapshots[i].transform;
        el.style.transition = snapshots[i].transition;
        el.style.zIndex = snapshots[i].zIndex;
      });
    };
  }, [state.winner]);

  const currentHand = state.sharedHand;
  const selectedShape =
    selectedIdx !== null
      ? shapeOverride[selectedIdx] ?? currentHand[selectedIdx]
      : null;

  /** Compute the most-centered origin for a shape, biased toward the current
   *  player's side when the board has an odd remainder. */
  const centeredOrigin = (shape: TetroShape, player: 1 | 2) => {
    const { w, h } = shapeBounds(shape);
    const remX = SIZE - w;
    const remY = SIZE - h;
    // Player 1 is on the left → bias to smaller x. Player 2 → bias to larger x.
    const x = player === 1 ? Math.floor(remX / 2) : Math.ceil(remX / 2);
    const y = Math.floor(remY / 2);
    return { x: Math.max(0, x), y: Math.max(0, y) };
  };

  const clampOriginFor = (shape: TetroShape, x: number, y: number) => {
    const { w, h } = shapeBounds(shape);
    return {
      x: Math.max(0, Math.min(SIZE - w, x)),
      y: Math.max(0, Math.min(SIZE - h, y)),
    };
  };

  const handleRotate = () => {
    if (selectedIdx === null) return;
    const cur = shapeOverride[selectedIdx] ?? currentHand[selectedIdx];
    const next = rotateCW(cur);
    setShapeOverride({ ...shapeOverride, [selectedIdx]: next });
    // Keep the shadow on the board after rotation.
    setOrigin((o) => (o ? clampOriginFor(next, o.x, o.y) : centeredOrigin(next, state.current)));
    playRotate();
  };

  // Reset origin to "as centered as possible" whenever a new turn begins.
  useEffect(() => {
    if (!selectedShape) return;
    setOrigin(centeredOrigin(selectedShape, state.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.current, state.winner, selectedIdx]);

  /** Write the time the current player has used this turn into the state. */
  const withClockApplied = (s: GameState): GameState => {
    const start = clockStartRef.current;
    return start === null ? s : applyElapsed(s, performance.now() - start);
  };

  const handlePlace = (x: number, y: number) => {
    if (state.winner) return;
    if (cpuPlayer && state.current === cpuPlayer) return; // lock human input on CPU turn
    if (animating) return;
    if (selectedIdx === null || !selectedShape) return;
    const check = canPlace(state, selectedShape, x, y);
    if (!check.ok) {
      setError(check.reason ?? "Movimiento inválido");
      playError();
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

    const base = withClockApplied(state);
    const result = place(base, selectedShape, x, y, selectedIdx);
    if (!result) return;

    runPlacementSequence(result, flipped, base);
  };

  /** Place a specific shape at (x,y) using a hand index — used by AI / EnemyEngine. */
  const placeShape = (shape: TetroShape, handIndex: number, x: number, y: number) => {
    if (state.winner) return;

    const flipped = new Set<string>();
    if (state.phase === "night") {
      for (const c of shape.map((s) => ({ x: s.x + x, y: s.y + y }))) {
        const ex = state.board[c.y]?.[c.x];
        if (ex && ex.owner !== state.current) flipped.add(`${c.x},${c.y}`);
      }
    }
    const base = withClockApplied(state);
    const result = place(base, shape, x, y, handIndex);
    if (!result) return;
    runPlacementSequence(result, flipped, base);
  };

  /**
   * Centralized animation sequencer. Plays drop → flip → splash/jingle,
   * defers the actual turn change until visuals have finished so players
   * can SEE what happened before the board state advances.
   *
   * Timeline:
   *   0ms      drop sound + fruit-drop animation begins (CSS ~600ms)
   *   ~150ms   flip overlay starts (if any opponent slices were squeezed)
   *   ~500ms   liquid splash appears (if a line was completed)
   *   commit   setState(result.state) — turn changes
   *
   * Total wait before commit:
   *   - simple placement:        ~700ms
   *   - placement with flips:    ~1100ms
   *   - placement clearing line: ~1700ms (splash + jingle have time to shine)
   *   - phase transition:        +1600ms (NIGHT flash plays before commit)
   */
  const runPlacementSequence = (
    result: NonNullable<ReturnType<typeof place>>,
    flipped: Set<string>,
    from: GameState,
  ) => {
    setAnimating(true);

    playDrop();

    // STEP 1 — Immediately show the placed fruits on the board (no clears yet).
    // This makes fruits appear on click with no perceptible delay and lets the
    // drop animation play visibly BEFORE any splash.
    const intermediateState: GameState = { ...from, board: result.preClearBoard };
    setState(intermediateState);

    const DROP_MS = 750; // matches CSS fruit-drop + Board dropping cleanup

    // Flip overlay (squeeze) — runs alongside the drop.
    if (flipped.size) {
      safeTimeout(() => {
        setFlipping(flipped);
        playBubble(0.85);
      }, 150);
      safeTimeout(() => setFlipping(new Set()), 150 + 900);
    }

    // STEP 2 — After the drop animation has finished, run the splash/jingle
    // for any cleared line, using the fruit colors from the pre-clear board.
    let postDropDelay = 0;
    if (result.clearedCells.length) {
      const map = new Map<string, FruitId>();
      for (const c of result.clearedCells) {
        const f = result.preClearBoard[c.y]?.[c.x]?.fruit;
        if (f) map.set(`${c.x},${c.y}`, f);
      }
      safeTimeout(() => {
        setClearing(map);
        playSplash();
      }, DROP_MS);
      safeTimeout(() => playJingle(), DROP_MS + 200);
      safeTimeout(() => setClearing(new Map()), DROP_MS + 1200);

      // Multi-line announcement: 2 lines = applause; 3+ lines = cheers.
      if (result.linesCleared >= 2) {
        const count = result.linesCleared;
        safeTimeout(() => {
          setMultiBanner({ count });
          playApplause(count >= 3 ? 2 : 1);
        }, DROP_MS + 250);
        safeTimeout(() => setMultiBanner(null), DROP_MS + 250 + 1800);
      }

      // After the splash, send each cleared fruit flying to its owner's cup.
      const FLY_START = DROP_MS + 600; // splash has been visible ~600ms
      const FLY_MS = 850;              // matches CSS animate-fly-to-cup
      safeTimeout(() => {
        const arena = arenaRef.current;
        if (!arena) return;
        const arenaRect = arena.getBoundingClientRect();
        const cup1Rect = cup1Ref.current?.getBoundingClientRect();
        const cup2Rect = cup2Ref.current?.getBoundingClientRect();
        const fliers: FlyingFruit[] = [];
        // Monotonic id to avoid collisions between overlapping placements.
        let nextId = flyingIdRef.current;
        for (const c of result.clearedCells) {
          const cell = result.preClearBoard[c.y]?.[c.x];
          if (!cell) continue;
          const owner = cell.owner;
          const cupRect = owner === 1 ? cup1Rect : cup2Rect;
          if (!cupRect) continue;
          const cellEl = arena.querySelector<HTMLElement>(
            `[data-cell="${c.x},${c.y}"]`,
          );
          if (!cellEl) continue;
          const cellRect = cellEl.getBoundingClientRect();
          const size = Math.min(48, cellRect.width * 0.85);
          const startX = cellRect.left + cellRect.width / 2 - size / 2 - arenaRect.left;
          const startY = cellRect.top + cellRect.height / 2 - size / 2 - arenaRect.top;
          const endX = cupRect.left + cupRect.width / 2 - arenaRect.left;
          const endY = cupRect.top + cupRect.height * 0.7 - arenaRect.top;
          fliers.push({
            id: nextId++,
            fruit: cell.fruit,
            owner,
            left: startX,
            top: startY,
            size,
            dx: endX - (startX + size / 2),
            dy: endY - (startY + size / 2),
          });
        }
        flyingIdRef.current = nextId;
        if (fliers.length) {
          setFlying((prev) => [...prev, ...fliers]);
          // Clean up after the animation ends.
          const ids = new Set(fliers.map((f) => f.id));
          safeTimeout(() => {
            setFlying((prev) => prev.filter((f) => !ids.has(f.id)));
          }, FLY_MS + 50);
        }
      }, FLY_START);

      postDropDelay = 600 + FLY_MS + 100; // splash + flight time before commit
    } else if (flipped.size) {
      // Let the squeeze flip play out before turn change.
      postDropDelay = Math.max(postDropDelay, 400);
    }

    let commitDelay = DROP_MS + postDropDelay;

    // Phase transition flash (Twilight → Night)
    const wasTwilight = state.phase === "twilight";
    const isNight = result.state.phase === "night";
    if (wasTwilight && isNight) {
      // Cinematic Juice Splash: fullscreen splash + banner + audio swap +
      // 3D flip on every existing fruit so they "confirm" they're now squeezable.
      safeTimeout(() => {
        setPhase2Splash(true);
        setPhaseFlash(true);
        playBlenderSplash();
        // Music swap is handled by the phase-driven effect once we commit
        // result.state below — we don't start tracks manually here to avoid
        // overlapping playback.
        // Flip every occupied cell in the board.
        const flips = new Set<string>();
        for (let y = 0; y < SIZE; y++) {
          for (let x = 0; x < SIZE; x++) {
            if (result.state.board[y]?.[x]) flips.add(`${x},${y}`);
          }
        }
        setPhaseFlipping(flips);
      }, commitDelay);
      safeTimeout(() => setPhase2Splash(false), commitDelay + 1500);
      safeTimeout(() => setPhaseFlash(false), commitDelay + 2600);
      safeTimeout(() => setPhaseFlipping(new Set()), commitDelay + 3000);
      commitDelay += 2600;
    }

    // STEP 3 — Commit final state (clears applied, turn changed, hand updated).
    safeTimeout(() => {
      setState(result.state);
      setShapeOverride({});
      setSelectedIdx(0);
      setOrigin(null); // re-centered by the effect above on the next turn
      setAnimating(false);
    }, commitDelay);

    // Coconut Crush: heavy "thud" sound for every coconut that landed.
    if (result.coconutsAdded?.length) {
      const total = result.coconutsAdded.length;
      for (let i = 0; i < total; i++) {
        safeTimeout(() => {
          playDrop();
          playBubble(0.45);
        }, commitDelay + i * 220);
      }
    }
  };

  const reset = () => {
    setState(createInitialState(p1Fruit, p2Fruit, undefined, { mode: gameMode, sunsetDay }));
    setShapeOverride({});
    setSelectedIdx(0);
    setClearing(new Map());
    setFlipping(new Set());
    setOrigin(null);
    if (musicPair === "auto") {
      const next = randomPairId(activePair);
      lastPlayedPair = next;
      // Stop the current pair before swapping so there's no overlap.
      const cur = pairAudioCache.get(activePair);
      if (cur) { cur.day.pause(); cur.day.currentTime = 0; cur.night.pause(); cur.night.currentTime = 0; }
      setActivePair(next);
    }
  };

  // Keep latest values in refs for keyboard/gamepad handlers
  const isCpuTurn = !!cpuPlayer && state.current === cpuPlayer && !state.winner;
  const inputLocked = isCpuTurn || animating;
  const refs = useRef({ origin, selectedIdx, currentHandLen: currentHand.length, winner: state.winner, locked: inputLocked });
  refs.current = { origin, selectedIdx, currentHandLen: currentHand.length, winner: state.winner, locked: inputLocked };

  const moveCursor = (dx: number, dy: number) => {
    setOrigin((c) => {
      const shape = selectedShape;
      if (!shape) return c;
      const cur = c ?? centeredOrigin(shape, state.current);
      return clampOriginFor(shape, cur.x + dx, cur.y + dy);
    });
  };

  const cycleCard = (dir: 1 | -1) => {
    const len = refs.current.currentHandLen;
    if (len === 0) return;
    setSelectedIdx((i) => {
      const cur = i ?? 0;
      return (cur + dir + len) % len;
    });
  };

  // ---------- Keyboard ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (refs.current.winner || refs.current.locked) return;
      // Avoid hijacking input fields
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;

      switch (e.key) {
        case "ArrowUp": e.preventDefault(); moveCursor(0, -1); break;
        case "ArrowDown": e.preventDefault(); moveCursor(0, 1); break;
        case "ArrowLeft": e.preventDefault(); moveCursor(-1, 0); break;
        case "ArrowRight": e.preventDefault(); moveCursor(1, 0); break;
        case "z": case "Z":
          e.preventDefault();
          // Holding the key must not spin the piece: one turn per press.
          if (!e.repeat) handleRotate();
          break;
        case "x": case "X": case "Enter": case " ":
          e.preventDefault();
          if (refs.current.origin && selectedShape) {
            handlePlace(refs.current.origin.x, refs.current.origin.y);
          }
          break;
        // Card cycling removed: only the first queued card is playable.
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShape, selectedIdx, shapeOverride, state]);

  // ---------- Gamepad (XInput / generic) ----------
  // The button and stick memory lives in refs: this effect is rebuilt after
  // every rotation, and memory kept inside it would be wiped while the button
  // is still down, turning one press into several rotations.
  const padLatchRef = useRef<ButtonLatch | null>(null);
  if (padLatchRef.current === null) padLatchRef.current = createButtonLatch();
  const padStickRef = useRef({ x: 0, y: 0, timer: 0 });
  useEffect(() => {
    let raf = 0;
    const latch = padLatchRef.current!;
    const stick = padStickRef.current;
    const DEAD = 0.4;
    const REPEAT_MS = 140;

    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads && Array.from(pads).find((p) => p);
      if (gp) {
        // Read every button on every frame, even while input is locked, so a
        // button held through a lock never fires when the lock lifts.
        const hit = gp.buttons.map((b, i) => latch.press(i, b.pressed));
        if (!refs.current.locked) {
          if (gp.id !== gamepadName) setGamepadName(gp.id);

          // D-pad (buttons 12-15) + left stick (axes 0,1)
          const ax = gp.axes[0] ?? 0;
          const ay = gp.axes[1] ?? 0;
          const dpadUp = gp.buttons[12]?.pressed;
          const dpadDown = gp.buttons[13]?.pressed;
          const dpadLeft = gp.buttons[14]?.pressed;
          const dpadRight = gp.buttons[15]?.pressed;

          let dx = 0, dy = 0;
          if (dpadLeft || ax < -DEAD) dx = -1;
          else if (dpadRight || ax > DEAD) dx = 1;
          if (dpadUp || ay < -DEAD) dy = -1;
          else if (dpadDown || ay > DEAD) dy = 1;

          const now = performance.now();
          const sameDir = dx === stick.x && dy === stick.y;
          if ((dx !== 0 || dy !== 0) && (!sameDir || now - stick.timer > REPEAT_MS)) {
            if (dx !== 0) moveCursor(dx, 0);
            if (dy !== 0) moveCursor(0, dy);
            stick.timer = now;
          }
          if (dx === 0 && dy === 0) stick.timer = 0;
          stick.x = dx;
          stick.y = dy;

          // A (0) / Y (3) -> place, B (1) / X (2) -> rotate.
          // One action per press: nothing repeats while the button is held.
          if (hit[0] || hit[3]) {
            if (refs.current.origin && !refs.current.winner && selectedShape) {
              handlePlace(refs.current.origin.x, refs.current.origin.y);
            }
          }
          if (hit[1] || hit[2]) handleRotate();
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);

    const onConnect = (e: GamepadEvent) => setGamepadName(e.gamepad.id);
    const onDisconnect = () => setGamepadName(null);
    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShape, selectedIdx, shapeOverride, state]);

  // ---------- CPU / EnemyEngine turn ----------
  useEffect(() => {
    if (!cpuPlayer) return;
    if (state.winner) return;
    if (state.current !== cpuPlayer) return;

    setCpuThinking(true);
    const delay = gameMode === "sunset"
      ? sunsetThinkDelayMs(sunsetAILevel)
      : thinkDelayMs(difficulty);
    let cancelled = false;

    let placeTimer: ReturnType<typeof setTimeout> | null = null;

    // The search runs in a background worker while the "thinking" pause
    // elapses, so the screen never freezes on the CPU's turn.
    const thinking = new Promise<void>((resolve) => {
      placeTimer = setTimeout(resolve, delay);
    });
    const search = requestAIMove(
      gameMode === "sunset"
        ? { kind: "sunset", state, player: cpuPlayer, level: sunsetAILevel }
        : { kind: "classic", state, player: cpuPlayer, difficulty },
    );
    Promise.all([search, thinking]).then(([move]) => {
      if (cancelled) return;
      if (!move) {
        setCpuThinking(false);
        return;
      }
      // Highlight the AI's target before placing
      setSelectedIdx(move.handIndex);
      setShapeOverride({ [move.handIndex]: move.shape });
      setOrigin({ x: move.x, y: move.y });
      placeTimer = setTimeout(() => {
        if (cancelled) return;
        placeShape(move.shape, move.handIndex, move.x, move.y);
        setCpuThinking(false);
      }, 650);
    });

    return () => {
      cancelled = true;
      if (placeTimer) clearTimeout(placeTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.current, state.winner, cpuPlayer, difficulty, gameMode, sunsetAILevel]);

  // ---------- Sunset Rush: reloj del jugador en turno ----------
  // The clock runs while it is someone's turn and stops during animations.
  // Nothing is written to the game state while it runs: the label ticks on
  // its own and a single timeout ends the match when the time is up.
  useEffect(() => {
    const running = gameMode === "sunset" && !state.winner && !!state.timers && !animating;
    const now = running ? performance.now() : null;
    clockStartRef.current = now;
    setClockStart(now);
    if (!running || !state.timers) return;
    const cur = state.current;
    const id = setTimeout(() => setState((s) => expireClock(s, cur)), state.timers[cur]);
    return () => clearTimeout(id);
  }, [gameMode, state.winner, state.current, state.timers, animating]);

  // Cup component reused in both layouts
  const cup1 = (compact = false) => (
    <div ref={cup1Ref} className="shrink-0">
      <SmoothieCup
        player={1}
        score={state.players[1].score}
        max={WIN_SCORE}
        active={state.current === 1 && !state.winner}
        fruitColor={fruitColor(state.players[1].fruit)}
        name={p1Name}
        fruit={state.players[1].fruit}
        compact={compact}
      />
    </div>
  );
  const cup2 = (compact = false) => (
    <div ref={cup2Ref} className="shrink-0">
      <SmoothieCup
        player={2}
        score={state.players[2].score}
        max={WIN_SCORE}
        active={state.current === 2 && !state.winner}
        fruitColor={fruitColor(state.players[2].fruit)}
        name={p2Name}
        fruit={state.players[2].fruit}
        compact={compact}
      />
    </div>
  );

  const phaseLabel =
    gameMode === "sunset"
      ? `🌇 Sunset Rush · Día ${sunsetDay}`
      : gameMode === "rainbow"
      ? state.phase === "twilight"
        ? "🌈 Sunshine!"
        : "🌈 Rainbow Hour"
      : state.phase === "twilight"
      ? "☀️ Sunshine!"
      : "🌇 Golden Hour";
  const phaseBadge = (
    <div
      className="arena-phase text-display rounded-full glass-board text-center whitespace-nowrap px-5 py-2 md:px-7 md:py-2.5 text-sm md:text-lg"
      style={{
        background:
          state.phase === "twilight"
            ? "color-mix(in oklab, var(--secondary) 45%, white 55%)"
            : "color-mix(in oklab, var(--primary) 45%, white 55%)",
        border: "2px solid rgba(255,255,255,0.7)",
      }}
    >
      {phaseLabel}
    </div>
  );

  const fmtTime = (ms: number) => {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };
  const timersBadge = gameMode === "sunset" && state.timers ? (
    <div className="flex gap-2 text-display text-xs">
      <div
        className={`px-2 py-1 rounded-full shadow ${state.current === 1 ? "ring-2 ring-foreground/30" : ""}`}
        style={{ background: "color-mix(in oklab, var(--player1) 30%, white)", border: "1px solid var(--player1)" }}
      >
        <SunsetClock baseMs={state.timers[1]} startedAt={state.current === 1 ? clockStart : null} />
      </div>
      <div
        className={`px-2 py-1 rounded-full shadow ${state.current === 2 ? "ring-2 ring-foreground/30" : ""}`}
        style={{ background: "color-mix(in oklab, var(--player2) 30%, white)", border: "1px solid var(--player2)" }}
      >
        <SunsetClock baseMs={state.timers[2]} startedAt={state.current === 2 ? clockStart : null} />
      </div>
    </div>
  ) : null;
  const TURN_W = 168;
  const TURN_W_COMPACT = 132;
  const turnBadge = (compact = false) => (
    <div
      className={`text-display rounded-full glass-board text-center ${
        compact ? "text-xs px-3 py-1.5" : "text-sm md:text-base px-4 py-2"
      }`}
      style={{
        width: compact ? TURN_W_COMPACT : TURN_W,
        background: `color-mix(in oklab, ${playerColor} 25%, white)`,
        border: `2px solid ${playerColor}`,
      }}
    >
      <div className="text-[10px] sm:text-xs opacity-70 leading-tight">Turno de</div>
      <div className="flex items-center justify-center gap-1.5 leading-tight">
        <b className="truncate">{playerName(state.current)}</b>
        <FruitSliceInline fruit={state.players[state.current].fruit} />
      </div>
      {cpuPlayer && (
        <div
          className="text-[10px] sm:text-xs mt-0.5 leading-tight"
          style={{
            opacity: isCpuTurn ? 0.8 : 0,
            visibility: isCpuTurn ? "visible" : "hidden",
          }}
        >
          <span className="inline-block" style={{ minWidth: "7ch" }}>
            {isCpuTurn && !cpuThinking ? "🤖" : "🤖 pensando…"}
          </span>
        </div>
      )}
    </div>
  );
  const turnSlot = (compact = false) =>
    state.current === 1 ? turnBadge(compact) : (
      <div style={{ width: compact ? TURN_W_COMPACT : TURN_W }} aria-hidden />
    );
  const turnSlotRight = (compact = false) =>
    state.current === 2 ? turnBadge(compact) : (
      <div style={{ width: compact ? TURN_W_COMPACT : TURN_W }} aria-hidden />
    );
  const topBadgesRow = (compact = false) => (
    <div className="w-full flex items-start justify-between gap-2 mb-2 md:mb-3">
      {turnSlot(compact)}
      <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
        {phaseBadge}
        {timersBadge}
      </div>
      {turnSlotRight(compact)}
    </div>
  );

  const otherPlayer: 1 | 2 = state.current === 1 ? 2 : 1;
  const upcomingPlayers: (1 | 2)[] = [state.current, otherPlayer, state.current];
  const recipeQueue = (compact = false) => (
    <div
      className={`glass-board rounded-[2rem] p-2.5 md:p-3 flex ${
        compact ? "flex-col" : "items-center"
      } gap-2 md:gap-3`}
    >
      <RecipeCard
        shape={shapeOverride[0] ?? currentHand[0]}
        selected
        onRotate={handleRotate}
        color={fruitColor(state.players[upcomingPlayers[0]].fruit)}
        size={compact ? 16 : 22}
      />
      <div className={`flex ${compact ? "flex-row" : "flex-col"} gap-1.5 md:gap-2`}>
        {currentHand.slice(1, 3).map((shape, i) => (
          <div key={i} className="opacity-85">
            <RecipeCard
              shape={shape}
              color={fruitColor(state.players[upcomingPlayers[i + 1]].fruit)}
              size={compact ? 10 : 13}
              disabled
            />
          </div>
        ))}
      </div>
    </div>
  );

  // Compact recipe strip: the three recipes in a row (below the board) or in
  // a column (beside it), each in the colour of the player who will play it.
  const recipeStrip = (dir: "row" | "column", size: number) => (
    <div
      className={`glass-board rounded-[1.25rem] flex items-center justify-center gap-1.5 ${
        dir === "row" ? "px-2 py-1.5 flex-1 min-w-0" : "flex-col px-1.5 py-2"
      }`}
    >
      <RecipeCard
        shape={shapeOverride[0] ?? currentHand[0]}
        selected
        onRotate={handleRotate}
        color={fruitColor(state.players[upcomingPlayers[0]].fruit)}
        size={size}
      />
      {currentHand.slice(1, 3).map((shape, i) => (
        <div key={i} className="opacity-85">
          <RecipeCard
            shape={shape}
            color={fruitColor(state.players[upcomingPlayers[i + 1]].fruit)}
            size={size}
            disabled
          />
        </div>
      ))}
    </div>
  );

  const boardEl = (
    <BoardView
      state={state}
      selectedShape={selectedShape}
      clearing={clearing}
      flipping={flipping}
      phaseFlipping={phaseFlipping}
      onPlace={handlePlace}
      origin={origin}
      onOriginChange={inputLocked ? () => {} : setOrigin}
      onRotate={inputLocked ? () => {} : handleRotate}
      boardWidth="fit"
      touchMode={mobile}
      skin={boardSkin}
      previewStyle={previewStyle}
    />
  );

  const scenePhase: "sunshine" | "sunset" | "night" = state.winner
    ? "night"
    : state.phase === "night"
      ? "sunset"
      : "sunshine";
  const sceneBg = (
    <SceneBackground day={sceneDay} variant={scenario} phase={scenePhase} />
  );

  const settingsMenu = (
      <SettingsMenu
        placement={layout === "portrait" ? "up" : "down"}
        open={menuOpen}
        onToggle={() => {
          setMenuOpen((v) => !v);
          playTick();
        }}
        muted={muted}
        volume={volume}
        gamepadName={gamepadName}
        screenMode={override}
        onScreenModeChange={setOverride}
        boardSkin={boardSkin}
        onBoardSkinChange={setBoardSkin}
        previewStyle={previewStyle}
        onPreviewStyleChange={setPreviewStyle}
        musicPair={musicPair}
        activePair={activePair}
        onMusicPairChange={(v) => {
          setMusicPair(v);
          if (v !== "auto") {
            // Stop currently playing tracks for the previous pair.
            const cur = pairAudioCache.get(activePair);
            if (cur && v !== activePair) {
              cur.day.pause(); cur.day.currentTime = 0;
              cur.night.pause(); cur.night.currentTime = 0;
            }
            setActivePair(v);
            lastPlayedPair = v;
          }
        }}
        onMuteToggle={() => {
          const nv = !muted;
          setMutedState(nv);
          setMuted(nv);
        }}
        onVolumeChange={(v) => {
          setVolumeState(v);
          setVolume(v);
        }}
        onReset={() => {
          setMenuOpen(false);
          reset();
        }}
        onExit={onExit}
      />
  );

  // ---------- One screen, no scroll ----------
  // The HUD takes its natural size and the board fills what is left (see
  // `.arena-board` / `.board-fit`): nothing here is measured in JS.
  const badgesStack = (
    <div className="flex flex-col items-center gap-1.5 min-w-0">
      {phaseBadge}
      {timersBadge}
      {turnBadge(true)}
    </div>
  );
  const boardCell = <div className="arena-board">{boardEl}</div>;

  return (
    <div ref={arenaRef} className="arena" data-layout={layout} data-compact={compact}>
      {sceneBg}
      <div className="arena-grid">
        {layout === "portrait" && (
          <>
            <div className="arena-row">
              {cup1(compact)}
              {badgesStack}
              {cup2(compact)}
            </div>
            {boardCell}
            <div className="arena-row">
              {recipeStrip("row", compact ? 12 : 18)}
              {settingsMenu}
            </div>
          </>
        )}
        {layout === "side" && (
          <>
            <div className="arena-col">
              {badgesStack}
              <div className="flex items-start gap-1">
                {cup1(true)}
                {cup2(true)}
              </div>
            </div>
            {boardCell}
            <div className="arena-col arena-col-top">
              {settingsMenu}
              {recipeStrip("column", 12)}
            </div>
          </>
        )}
        {layout === "top" && (
          <>
            <div className="arena-topbar">
              <div className="flex items-center justify-center gap-2 min-w-0 flex-1">
                {phaseBadge}
                {turnBadge(true)}
                {timersBadge}
              </div>
              {settingsMenu}
            </div>
            <div className="arena-col">
              {cup1(true)}
              {cup2(true)}
            </div>
            {boardCell}
            <div className="arena-col">{recipeStrip("column", 12)}</div>
          </>
        )}
        {layout === "wide" && (
          <>
            <div className="arena-topbar">{topBadgesRow(false)}</div>
            <div className="arena-gear">{settingsMenu}</div>
            <div className="arena-col">{cup1()}</div>
            {boardCell}
            <div className="arena-col">{cup2()}</div>
            <div className="arena-col">{recipeQueue(false)}</div>
          </>
        )}
      </div>
      {error && (
        <div
          role="status"
          className="absolute left-1/2 bottom-2 z-40 -translate-x-1/2 whitespace-nowrap text-display text-xs md:text-sm px-3 py-1.5 rounded-full bg-destructive text-destructive-foreground shadow"
        >
          {error}
        </div>
      )}
      {renderOverlays()}
    </div>
  );

  function renderOverlays() {
    return (
      <>

      {/* Flying fruits overlay (line clear → respective cup) */}
      {flying.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-30">
          {flying.map((f) => (
            <div
              key={f.id}
              className="absolute animate-fly-to-cup"
              style={{
                left: f.left,
                top: f.top,
                width: f.size,
                height: f.size,
                ["--dx" as any]: `${f.dx}px`,
                ["--dy" as any]: `${f.dy}px`,
                filter: `drop-shadow(0 6px 10px ${fruitColor(f.fruit)})`,
              }}
            >
              <FruitSlice fruit={f.fruit} size={f.size} />
            </div>
          ))}
        </div>
      )}

      {/* Phase flash */}
      {phase2Splash && (
        <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden">
          {/* Big radial juice splash that wipes across the screen */}
          <div
            className="absolute left-1/2 top-1/2 animate-juice-splash"
            style={{
              width: "60vmax",
              height: "60vmax",
              marginLeft: "-30vmax",
              marginTop: "-30vmax",
              borderRadius: "50%",
              background:
                "radial-gradient(circle at 50% 50%, oklch(0.92 0.2 75) 0%, oklch(0.78 0.22 55) 35%, oklch(0.65 0.24 35) 60%, oklch(0.55 0.22 28 / 0) 80%)",
              boxShadow:
                "0 0 120px 40px oklch(0.85 0.22 60 / 0.5)",
            }}
          />
          {/* Bubble pops layered on top */}
          {Array.from({ length: 18 }).map((_, i) => {
            const angle = (i / 18) * Math.PI * 2;
            const dist = 18 + (i % 5) * 6;
            return (
              <div
                key={i}
                className="absolute rounded-full animate-pop-in"
                style={{
                  width: 26 + (i % 4) * 14,
                  height: 26 + (i % 4) * 14,
                  left: `calc(50% + ${Math.cos(angle) * dist}vmin)`,
                  top: `calc(50% + ${Math.sin(angle) * dist}vmin)`,
                  background:
                    "radial-gradient(circle at 30% 30%, white 0%, oklch(0.92 0.18 80 / 0.9) 50%, oklch(0.78 0.22 55 / 0.6) 100%)",
                  animationDelay: `${(i % 6) * 60}ms`,
                  transform: "translate(-50%, -50%)",
                  boxShadow: "inset 0 -4px 0 oklch(0 0 0 / 0.08)",
                }}
              />
            );
          })}
        </div>
      )}
      {phaseFlash && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 pointer-events-none px-4">
          <div
            className="text-display text-4xl md:text-7xl px-8 md:px-12 py-5 md:py-7 rounded-3xl shadow-2xl animate-pop-in text-center"
            style={{
              background: "var(--gradient-juice)",
              color: "white",
              textShadow: "0 4px 0 oklch(0 0 0 / 0.3)",
              border: "4px solid oklch(1 0 0 / 0.7)",
            }}
          >
            🌇 FASE 2: ¡GOLDEN HOUR!
          </div>
          <div
            className="text-display text-base md:text-2xl px-6 py-3 rounded-2xl shadow-xl animate-pop-in text-center max-w-[90vw]"
            style={{
              background: "oklch(1 0 0 / 0.92)",
              color: "var(--primary)",
              animationDelay: "200ms",
            }}
          >
            ¡Ahora puedes solapar y exprimir las frutas del rival!
          </div>
        </div>
      )}

      {/* Multi-line announcement banner */}
      {multiBanner && (
        <div className="fixed inset-0 z-40 flex items-start justify-center pointer-events-none pt-[20vh]">
          <div
            className={`text-display rounded-3xl shadow-2xl animate-pop-in ${
              multiBanner.count >= 3
                ? "px-12 py-8 text-6xl md:text-8xl"
                : "px-8 py-5 text-3xl md:text-5xl"
            }`}
            style={{
              background: "var(--gradient-juice)",
              color: "white",
              textShadow: "0 4px 0 oklch(0 0 0 / 0.25)",
              border: "4px solid oklch(1 0 0 / 0.7)",
            }}
          >
            ✨ Multi-line x {multiBanner.count} ✨
          </div>
        </div>
      )}

      {/* Finale fireworks: keep launching while the game is over */}
      {state.winner && <Fireworks />}

      {/* Win overlay (delayed so finale scene reads first) */}
      {state.winner && showWinOverlay && (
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
      </>
    );
  }
}

function FruitSliceInline({ fruit }: { fruit: FruitId }) {
  return (
    <span className="inline-flex items-center align-middle">
      <FruitSlice fruit={fruit} size={26} />
    </span>
  );
}

function SettingsMenu({
  placement,
  open,
  onToggle,
  muted,
  volume,
  gamepadName,
  screenMode,
  onScreenModeChange,
  boardSkin,
  onBoardSkinChange,
  previewStyle,
  onPreviewStyleChange,
  musicPair,
  activePair,
  onMusicPairChange,
  onMuteToggle,
  onVolumeChange,
  onReset,
  onExit,
}: {
  /** Whether the panel opens below the button or above it. */
  placement: "up" | "down";
  open: boolean;
  onToggle: () => void;
  muted: boolean;
  volume: number;
  gamepadName: string | null;
  screenMode: MobileOverride;
  onScreenModeChange: (v: MobileOverride) => void;
  boardSkin: BoardSkin;
  onBoardSkinChange: (v: BoardSkin) => void;
  previewStyle: PreviewStyle;
  onPreviewStyleChange: (v: PreviewStyle) => void;
  musicPair: MusicPairChoice;
  activePair: MusicPairId;
  onMusicPairChange: (v: MusicPairChoice) => void;
  onMuteToggle: () => void;
  onVolumeChange: (v: number) => void;
  onReset: () => void;
  onExit: () => void;
}) {
  const [tab, setTab] = useState<"opciones" | "controles">("opciones");
  // The panel never scrolls: when it is taller or wider than the room it has,
  // it is shrunk towards the button it opens from.
  const panelFitRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = panelFitRef.current;
    if (!open || !el) return;
    const fit = () => {
      el.style.transform = "none";
      const r = el.getBoundingClientRect();
      const roomY = placement === "up" ? r.bottom - 8 : window.innerHeight - r.top - 8;
      const roomX = r.right - 8;
      const k = Math.min(1, roomY / r.height, roomX / r.width);
      el.style.transform = `scale(${Math.floor(k * 1000) / 1000})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [open, tab, placement]);
  return (
    <div className="relative shrink-0">
      <button
        onClick={onToggle}
        aria-label="Menú"
        className="comic-menu-toggle relative w-12 h-12 rounded-full shadow-lg hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
        style={{
          background: "var(--gradient-juice)",
          border: "2px solid oklch(1 0 0 / 0.6)",
          boxShadow: "0 6px 16px -6px oklch(0 0 0 / 0.35), inset 0 -2px 0 oklch(0 0 0 / 0.1), inset 0 2px 0 oklch(1 0 0 / 0.5)",
        }}
      >
        <Settings
          size={22}
          color="var(--comic-ink)"
          strokeWidth={2.5}
          className={open ? "rotate-90 transition-transform" : "transition-transform"}
        />
      </button>
      {open && (
        <div
          ref={panelFitRef}
          className="absolute right-0 z-50"
          style={
            placement === "up"
              ? { bottom: "100%", paddingBottom: 8, transformOrigin: "bottom right" }
              : { top: "100%", paddingTop: 8, transformOrigin: "top right" }
          }
        >
        <div
          className="comic-menu-panel w-72 rounded-2xl p-4 shadow-2xl animate-pop-in"
          style={{
            background: "oklch(1 0 0 / 0.92)",
            backdropFilter: "blur(10px)",
            border: "2px solid oklch(1 0 0 / 0.7)",
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="text-display text-base">Menú</div>
            <button
              onClick={onToggle}
              className="w-7 h-7 rounded-full bg-white/70 hover:bg-white flex items-center justify-center"
              aria-label="Cerrar"
            >
              <X size={16} />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-3 p-1 rounded-xl bg-white/60">
            <button
              onClick={() => setTab("opciones")}
              className={`flex-1 text-display text-xs px-2 py-1.5 rounded-lg transition-all ${
                tab === "opciones" ? "bg-primary text-primary-foreground shadow" : "text-foreground/70 hover:bg-white"
              }`}
            >
              Opciones
            </button>
            <button
              onClick={() => setTab("controles")}
              className={`flex-1 text-display text-xs px-2 py-1.5 rounded-lg transition-all ${
                tab === "controles" ? "bg-primary text-primary-foreground shadow" : "text-foreground/70 hover:bg-white"
              }`}
            >
              Controles
            </button>
          </div>

          {tab === "opciones" && (
            <>
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-display text-sm text-foreground/70">Volumen</span>
                  <button
                    onClick={onMuteToggle}
                    className="w-8 h-8 rounded-full bg-white/70 hover:bg-white flex items-center justify-center"
                    aria-label={muted ? "Activar sonido" : "Silenciar"}
                  >
                    {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  className="w-full accent-primary"
                  disabled={muted}
                />
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2 flex items-center gap-1.5">
                  <Music size={14} /> Música
                  {musicPair === "auto" && (
                    <span className="text-[10px] text-foreground/50 ml-auto">
                      Sonando: {MUSIC_PAIRS.find((p) => p.id === activePair)?.label}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "auto" as const, label: "Auto", Icon: Shuffle },
                      { v: "pair1" as const, label: "1", Icon: Music },
                      { v: "pair2" as const, label: "2", Icon: Music },
                      { v: "pair3" as const, label: "3", Icon: Music },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onMusicPairChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        musicPair === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2">Pantalla</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "auto" as const, label: "Auto", Icon: Wand2 },
                      { v: "mobile" as const, label: "Móvil", Icon: Smartphone },
                      { v: "desktop" as const, label: "PC", Icon: Monitor },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onScreenModeChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        screenMode === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2">Tablero</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "glass" as const, label: "Cristal", Icon: Sparkles },
                      { v: "wood" as const, label: "Madera", Icon: TreePine },
                      { v: "slate" as const, label: "Pizarra", Icon: Square },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onBoardSkinChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        boardSkin === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <div className="text-display text-sm text-foreground/70 mb-2">Sombra</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/60">
                  {(
                    [
                      { v: "wave" as const, label: "Wave", Icon: Waves },
                      { v: "slice" as const, label: "Slice", Icon: Slice },
                      { v: "bubble" as const, label: "Bubble", Icon: Circle },
                    ]
                  ).map(({ v, label, Icon }) => (
                    <button
                      key={v}
                      onClick={() => onPreviewStyleChange(v)}
                      className={`text-display text-xs px-2 py-1.5 rounded-lg flex flex-col items-center gap-0.5 transition-all ${
                        previewStyle === v
                          ? "bg-primary text-primary-foreground shadow"
                          : "text-foreground/70 hover:bg-white"
                      }`}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={onReset}
                  className="text-display text-sm px-3 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground flex items-center gap-2 justify-center"
                >
                  <RotateCcw size={16} /> Reiniciar partida
                </button>
                <button
                  onClick={onExit}
                  className="text-display text-sm px-3 py-2 rounded-xl bg-white/70 hover:bg-white border border-border flex items-center gap-2 justify-center"
                >
                  <LogOut size={16} /> Salir al inicio
                </button>
              </div>
            </>
          )}

          {tab === "controles" && (
            <div className="text-display text-xs text-foreground/80 space-y-2">
              <div className="flex items-start gap-2">
                <span>⌨️</span>
                <div>
                  <b>Flechas</b>: mover · <b>Z</b>: rotar · <b>X</b>/Enter: colocar
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span>🖱️</span>
                <div>
                  <b>Click izq.</b>: colocar · <b>Click der.</b>: rotar
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span>🎮</span>
                <div>
                  {gamepadName ? (
                    <>
                      <b>{gamepadName.split("(")[0].trim()}</b>: A/Y colocar · B/X rotar
                    </>
                  ) : (
                    <>Conecta un mando para jugar con gamepad</>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      )}
    </div>
  );
}
