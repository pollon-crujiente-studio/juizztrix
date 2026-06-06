import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FruitId, GameMode, GameState, SunsetDay, TetroShape } from "@/game/types";
import {
  createInitialState,
  place,
  SIZE,
  WIN_SCORE,
  canPlace,
  SUNSET_INITIAL_MS,
} from "@/game/engine";
import { rotateCW, shapeBounds } from "@/game/tetrominoes";
import FruitSlice, { fruitColor, fruitLabel } from "@/components/FruitSlice";
import BoardView, { type BoardSkin, type PreviewStyle } from "@/components/Board";
import RecipeCard from "@/components/RecipeCard";
import SmoothieCup from "@/components/SmoothieCup";
import LiquidSplash from "@/components/LiquidSplash";
import RadiationLines from "@/components/RadiationLines";
import Fireworks from "@/components/Fireworks";
import { getBestMove, thinkDelayMs, DIFFICULTY_LABELS, DIFFICULTY_DESC, type Difficulty } from "@/game/enemyEngine";
import {
  getBestSunsetMove,
  sunsetThinkDelayMs,
  SUNSET_AI_LABELS,
  type SunsetAILevel,
} from "@/game/sunsetEnemy";
import {
  playApplause,
  playBubble,
  playDrop,
  playError,
  playJingle,
  playPhase,
  playRotate,
  playSplash,
  playTick,
  playBlenderSplash,
  playClink,
} from "@/lib/sounds";
import { setMuted, isMuted, setVolume, getVolume } from "@/lib/sounds";
import { registerMusic, unregisterMusic } from "@/lib/sounds";
import { Settings, X, RotateCcw, LogOut, Volume2, VolumeX, Smartphone, Monitor, Wand2, Sparkles, TreePine, Square, Waves, Slice, Circle, Music, Shuffle } from "lucide-react";
import introMusicUrl from "@/assets/Fruitrix_Welcome_Splash.mp3";
import gameMusicUrl from "@/assets/sunshine-preparation.mp3";
import nightMusicUrl from "@/assets/sunset-smoothie-jazz.mp3";
import gameMusicUrl002 from "@/assets/sunshine-preparation-002.mp3";
import nightMusicUrl002 from "@/assets/sunset-smoothie-jazz-002.mp3";
import gameMusicUrl003 from "@/assets/sunshine-preparation-003.mp3";
import nightMusicUrl003 from "@/assets/sunset-smoothie-jazz-003.mp3";
import fruitrixLogo from "@/assets/fruitrix-logo.png";
import { useMobileMode, type MobileOverride } from "@/hooks/use-mobile-mode";
import Tutorial from "@/components/Tutorial";
import OnlineMatch from "@/components/OnlineMatch";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "@tanstack/react-router";
import { SceneBackground } from "@/components/SceneBackground";
import {
  AVAILABLE_SCENE_DAYS,
  SCENE_DAY_LABELS,
  getSceneImage,
  type SceneDay,
} from "@/lib/scenarios";

export const Route = createFileRoute("/")({
  component: Index,
});

const ALL_FRUITS: FruitId[] = [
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

const SUNSET_DAY_NAMES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

const SCENARIO_LABELS: Record<Scenario, string> = {
  real: "Real",
  mosaic: "Mosaic",
};

const BOARD_SKIN_LABELS: Record<BoardSkin, string> = {
  glass: "Cristal",
  wood: "Madera",
  slate: "Pizarra",
};

const GAME_MODE_LABELS: Record<GameMode, string> = {
  classic: "Sunny Splash",
  rainbow: "Rainbow Sherbet",
  sunset: "Sunset Rush",
  coconut: "Coconut Crush",
};

function OptionsBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="anim-float-in glass-board rounded-2xl md:rounded-3xl p-2 md:p-3 w-full">
      <div className="text-display text-xs md:text-sm text-foreground/80 mb-1 md:mb-2">{title}</div>
      {children}
    </div>
  );
}

function ScenarioThumbnail({ day, variant }: { day: SceneDay; variant: Scenario }) {
  const [orientation, setOrientation] = useState<"vertical" | "horizontal">(() => {
    if (typeof window === "undefined") return "horizontal";
    return window.innerHeight > window.innerWidth ? "vertical" : "horizontal";
  });
  useEffect(() => {
    const update = () =>
      setOrientation(window.innerHeight > window.innerWidth ? "vertical" : "horizontal");
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const url = getSceneImage(day, variant, orientation, "sunshine");
  return (
    <div
      className="shrink-0 rounded-2xl overflow-hidden border border-white/40 shadow-md bg-black/30"
      style={{ width: 132, height: 88 }}
    >
      {url ? (
        <img src={url} alt="" className="w-full h-full object-cover" draggable={false} />
      ) : (
        <div className="w-full h-full grid place-items-center text-[10px] text-white/70">
          Sin imagen
        </div>
      )}
    </div>
  );
}

/* ---------------- MUSIC PAIRS ---------------- */

type MusicPairId = "pair1" | "pair2" | "pair3";
type MusicPairChoice = "auto" | MusicPairId;

const MUSIC_PAIRS: { id: MusicPairId; label: string; day: string; night: string }[] = [
  { id: "pair1", label: "Pareja 1", day: gameMusicUrl, night: nightMusicUrl },
  { id: "pair2", label: "Pareja 2", day: gameMusicUrl002, night: nightMusicUrl002 },
  { id: "pair3", label: "Pareja 3", day: gameMusicUrl003, night: nightMusicUrl003 },
];

function randomPairId(exclude?: MusicPairId): MusicPairId {
  const pool = exclude ? MUSIC_PAIRS.filter((p) => p.id !== exclude) : MUSIC_PAIRS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

/**
 * Module-level singletons for match music. We keep them outside the React
 * tree so React 19 StrictMode (double mount in dev) cannot create duplicate
 * tracks playing on top of each other.
 */
const pairAudioCache = new Map<MusicPairId, { day: HTMLAudioElement; night: HTMLAudioElement }>();
function getPairAudio(id: MusicPairId): { day: HTMLAudioElement; night: HTMLAudioElement } | null {
  if (typeof window === "undefined") return null;
  let entry = pairAudioCache.get(id);
  if (!entry) {
    const def = MUSIC_PAIRS.find((p) => p.id === id)!;
    const day = new Audio(def.day);
    day.loop = true;
    registerMusic(day);
    const night = new Audio(def.night);
    night.loop = true;
    registerMusic(night);
    entry = { day, night };
    pairAudioCache.set(id, entry);
  }
  return entry;
}
function stopAllMatchMusic() {
  for (const { day, night } of pairAudioCache.values()) {
    day.pause(); day.currentTime = 0;
    night.pause(); night.currentTime = 0;
  }
}

/** Last pair used (module-level) to avoid immediate repeats on auto. */
let lastPlayedPair: MusicPairId | null = null;

function Index() {
  const [screen, setScreen] = useState<"splash" | "home" | "game" | "rules" | "tutorial" | "online">("splash");
  const auth = useAuth();
  const navigate = useNavigate();
  const [p1Fruit, setP1Fruit] = useState<FruitId>("watermelon");
  const [p2Fruit, setP2Fruit] = useState<FruitId>("kiwi");
  const [p1Name, setP1Name] = useState("Jugador 1");
  const [p2Name, setP2Name] = useState("Jugador 2");
  const [vsCpu, setVsCpu] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(2);
  const [gameMode, setGameMode] = useState<GameMode>("classic");
  const [sunsetDay, setSunsetDay] = useState<SunsetDay>(3);
  const [sunsetAILevel, setSunsetAILevel] = useState<SunsetAILevel>(4);
  const [musicPair, setMusicPairState] = useState<MusicPairChoice>(() => {
    if (typeof window === "undefined") return "auto";
    const v = window.localStorage.getItem("fruitrix:music-pair");
    return v === "auto" || v === "pair1" || v === "pair2" || v === "pair3" ? (v as MusicPairChoice) : "auto";
  });
  const setMusicPair = (v: MusicPairChoice) => {
    setMusicPairState(v);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("fruitrix:music-pair", v);
    }
  };
  const [boardSkin, setBoardSkinState] = useState<BoardSkin>(() => {
    if (typeof window === "undefined") return "glass";
    const v = window.localStorage.getItem("fruitrix:board-skin");
    return v === "wood" || v === "slate" || v === "glass" ? v : "glass";
  });
  const setBoardSkin = (s: BoardSkin) => {
    setBoardSkinState(s);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("fruitrix:board-skin", s);
    }
  };
  const [previewStyle, setPreviewStyleState] = useState<PreviewStyle>(() => {
    if (typeof window === "undefined") return "wave";
    const v = window.localStorage.getItem("fruitrix:preview-style");
    return v === "slice" || v === "wave" ? v : "wave";
  });
  const setPreviewStyle = (s: PreviewStyle) => {
    setPreviewStyleState(s);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("fruitrix:preview-style", s);
    }
  };
  const [scenario, setScenarioState] = useState<Scenario>(() => {
    if (typeof window === "undefined") return "real";
    const v = window.localStorage.getItem("fruitrix:scenario");
    return v === "real" || v === "mosaic" ? (v as Scenario) : "real";
  });
  const setScenario = (s: Scenario) => {
    setScenarioState(s);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("fruitrix:scenario", s);
    }
  };

  const [sceneDay, setSceneDayState] = useState<SceneDay>(() => {
    if (typeof window === "undefined") return 1;
    const v = Number(window.localStorage.getItem("fruitrix:sceneDay"));
    return (AVAILABLE_SCENE_DAYS.includes(v as SceneDay) ? (v as SceneDay) : 1);
  });
  const setSceneDay = (d: SceneDay) => {
    setSceneDayState(d);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("fruitrix:sceneDay", String(d));
    }
  };

  // Intro music: plays while on the home/rules screens, stops when the game starts.
  const introAudioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!introAudioRef.current) {
      const a = new Audio(introMusicUrl);
      a.loop = true;
      introAudioRef.current = a;
      registerMusic(a);
    }
    const audio = introAudioRef.current;
    const onIntro = screen !== "game";
    if (onIntro && !isMuted()) {
      audio.play().catch(() => {
        // Autoplay blocked: resume on first user interaction.
        const resume = () => {
          audio.play().catch(() => {});
          window.removeEventListener("pointerdown", resume);
          window.removeEventListener("keydown", resume);
        };
        window.addEventListener("pointerdown", resume, { once: true });
        window.addEventListener("keydown", resume, { once: true });
      });
    } else {
      audio.pause();
      audio.currentTime = 0;
    }
    return () => {
      // On unmount, stop music.
      if (screen === "game") return;
    };
  }, [screen]);
  useEffect(() => {
    return () => {
      if (introAudioRef.current) {
        introAudioRef.current.pause();
        unregisterMusic(introAudioRef.current);
        introAudioRef.current = null;
      }
    };
  }, []);

  return (
    <main className="min-h-screen relative">
      <BackgroundBubbles />
      {screen === "splash" && <Splash onDone={() => setScreen("home")} />}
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
          vsCpu={vsCpu}
          setVsCpu={setVsCpu}
          difficulty={difficulty}
          setDifficulty={setDifficulty}
          boardSkin={boardSkin}
          setBoardSkin={setBoardSkin}
          gameMode={gameMode}
          setGameMode={setGameMode}
          sunsetDay={sunsetDay}
          setSunsetDay={setSunsetDay}
          sunsetAILevel={sunsetAILevel}
          setSunsetAILevel={setSunsetAILevel}
          musicPair={musicPair}
          setMusicPair={setMusicPair}
          isOnline={isOnline}
          onStart={() => {
            if (isOnline) setScreen("online");
            else setScreen("game");
          }}
          previewStyle={previewStyle}
          setPreviewStyle={setPreviewStyle}
          scenario={scenario}
          setScenario={setScenario}
          sceneDay={sceneDay}
          setSceneDay={setSceneDay}
          onRules={() => setScreen("rules")}
          onTutorial={() => setScreen("tutorial")}
          onOnline={() => {
            if (auth.loading) return;
            if (!auth.user) {
              navigate({ to: "/login" });
              return;
            }
            setIsOnline(true);
            setVsCpu(false);
          }}
          onResetOnline={() => setIsOnline(false)}
        />
      )}
      {screen === "rules" && <Rules onBack={() => setScreen("home")} />}
      {screen === "tutorial" && (
        <Tutorial
          onExit={() => setScreen("home")}
          boardSkin={boardSkin}
          previewStyle={previewStyle}
        />
      )}
      {screen === "game" && (
        <Arena
          p1Fruit={p1Fruit}
          p2Fruit={p2Fruit}
          p1Name={p1Name}
          p2Name={
            vsCpu
              ? gameMode === "sunset"
                ? `CPU · ${SUNSET_AI_LABELS[sunsetAILevel]}`
                : `CPU · ${DIFFICULTY_LABELS[difficulty]}`
              : p2Name
          }
          cpuPlayer={vsCpu ? 2 : null}
          difficulty={difficulty}
          gameMode={gameMode}
          sunsetDay={sunsetDay}
          sunsetAILevel={sunsetAILevel}
          musicPair={musicPair}
          setMusicPair={setMusicPair}
          boardSkin={boardSkin}
          setBoardSkin={setBoardSkin}
          previewStyle={previewStyle}
          setPreviewStyle={setPreviewStyle}
          scenario={scenario}
          sceneDay={sceneDay}
          onExit={() => setScreen("home")}
        />
      )}
      {screen === "online" && auth.user && auth.profile && (
        <OnlineMatch
          userId={auth.user.id}
          displayName={auth.profile.display_name}
          fruit={p1Fruit}
          gameMode={gameMode}
          boardSkin={boardSkin}
          previewStyle={previewStyle}
          onExit={() => {
            setIsOnline(false);
            setScreen("home");
          }}
        />
      )}
      {screen === "online" && (!auth.user || !auth.profile) && (
        <div className="min-h-screen flex items-center justify-center text-display text-xl">
          Cargando perfil…
        </div>
      )}
      {screen === "home" && auth.user && auth.profile && (
        <div className="fixed top-3 right-3 z-50 glass-board rounded-2xl px-3 py-2 flex items-center gap-2 text-display text-sm">
          <span className="text-xl">{auth.profile.avatar_emoji}</span>
          <div>
            <div className="font-bold leading-tight">{auth.profile.display_name}</div>
            {auth.stats && (
              <div className="text-[10px] opacity-60 leading-tight">
                {auth.stats.wins}V · {auth.stats.losses}D · {auth.stats.draws}E
              </div>
            )}
          </div>
          <button
            onClick={() => auth.signOut()}
            className="ml-2 text-xs px-2 py-1 rounded-full bg-white/70 hover:bg-white"
          >
            Salir
          </button>
        </div>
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

/* ---------------- SPLASH ---------------- */

function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2800);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 cursor-pointer"
      onClick={onDone}
      style={{ animation: "splash-fade 2.8s ease forwards" }}
    >
      <img
        src={fruitrixLogo}
        alt="Fruitrix"
        className="max-w-[90vw] max-h-[80vh] w-auto h-auto drop-shadow-2xl"
        style={{ animation: "splash-pop 0.9s cubic-bezier(.2,.9,.3,1.4) both" }}
      />
    </div>
  );
}

/* ---------------- HOME ---------------- */

function BoardSkinPreview({ skin }: { skin: BoardSkin }) {
  const wrapClass =
    skin === "glass" ? "glass-board" : skin === "wood" ? "board-wood" : "board-slate";
  return (
    <div className={`${wrapClass} rounded-xl p-1.5`} style={{ width: 64, height: 64 }}>
      <div
        className="grid gap-0.5 w-full h-full"
        style={{ gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(3, 1fr)" }}
      >
        {Array.from({ length: 9 }).map((_, i) => (
          <div
            key={i}
            className={`rounded-[3px] ${skin !== "glass" ? "cell-base" : ""}`}
            style={
              skin === "glass"
                ? {
                    background: "oklch(1 0 0 / 0.35)",
                    border: "1px solid oklch(1 0 0 / 0.6)",
                  }
                : { borderWidth: "1px", borderStyle: "solid" }
            }
          />
        ))}
      </div>
    </div>
  );
}

type HomeStage = "welcome" | "mode" | "variant" | "options" | "ready";

type Scenario = "real" | "mosaic";

function Home(props: {
  p1Fruit: FruitId;
  p2Fruit: FruitId;
  setP1Fruit: (f: FruitId) => void;
  setP2Fruit: (f: FruitId) => void;
  p1Name: string;
  p2Name: string;
  setP1Name: (s: string) => void;
  setP2Name: (s: string) => void;
  vsCpu: boolean;
  setVsCpu: (v: boolean) => void;
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  boardSkin: BoardSkin;
  setBoardSkin: (s: BoardSkin) => void;
  gameMode: GameMode;
  setGameMode: (m: GameMode) => void;
  sunsetDay: SunsetDay;
  setSunsetDay: (d: SunsetDay) => void;
  sunsetAILevel: SunsetAILevel;
  setSunsetAILevel: (l: SunsetAILevel) => void;
  musicPair: MusicPairChoice;
  setMusicPair: (v: MusicPairChoice) => void;
  previewStyle: PreviewStyle;
  setPreviewStyle: (s: PreviewStyle) => void;
  scenario: Scenario;
  setScenario: (s: Scenario) => void;
  sceneDay: SceneDay;
  setSceneDay: (d: SceneDay) => void;
  onStart: () => void;
  onRules: () => void;
  onTutorial: () => void;
  onOnline: () => void;
  isOnline: boolean;
  onResetOnline: () => void;
}) {
  const [stage, setStage] = useState<HomeStage>("welcome");
  const [exiting, setExiting] = useState(false);
  const [licuando, setLicuando] = useState(false);

  /** Animate the current stage out, then advance. */
  const goTo = (next: HomeStage) => {
    if (exiting) return;
    playTick();
    setExiting(true);
    if (next === "welcome" || next === "mode") {
      props.onResetOnline();
    }
    setTimeout(() => {
      setStage(next);
      setExiting(false);
    }, 320);
  };

  const goBack = () => {
    const order: HomeStage[] = ["welcome", "mode", "variant", "options", "ready"];
    const idx = order.indexOf(stage);
    if (idx > 0) goTo(order[idx - 1]);
  };

  const handleStart = () => {
    if (licuando) return;
    setLicuando(true);
    playSplash();
    setTimeout(() => playSplash(), 120);
    setTimeout(() => {
      props.onStart();
    }, 850);
  };

  const stageClass = exiting ? "anim-stage-out" : "anim-stage-in";
  const compactLogo = stage !== "welcome";

  return (
    <div className="min-h-[100svh] md:min-h-screen flex flex-col items-center px-3 md:px-4 py-2 md:py-10 overflow-hidden">
      <header className="text-center mb-1 md:mb-6 transition-all duration-500">
        <h1 className="sr-only">Fruitrix!</h1>
        <img
          src={fruitrixLogo}
          alt="Fruitrix!"
          className={`mx-auto w-auto h-auto drop-shadow-xl transition-all duration-700 ${
            compactLogo
              ? "max-w-[45vw] max-h-[60px] md:max-w-[60vw] md:max-h-[140px]"
              : "max-w-[80vw] max-h-[160px] md:max-w-[90vw] md:max-h-[280px] anim-wobble-in"
          }`}
        />
      </header>

      {/* Stages container — only one visible at a time, animated */}
      <div className="w-full max-w-3xl flex-1 flex flex-col items-center justify-center min-h-0">
        {stage === "welcome" && (
          <div key="welcome" className={`${stageClass} flex flex-col items-center gap-3 md:gap-6`}>
            <button
              onClick={() => goTo("mode")}
              className="text-display text-xl md:text-3xl px-6 py-3 md:px-10 md:py-5 rounded-full text-primary-foreground shadow-xl hover:scale-105 active:scale-95 transition-transform anim-pulse-call"
              style={{ background: "var(--gradient-juice)" }}
            >
              ¡Pulsa para continuar! 🥤
            </button>
            <button
              onClick={props.onRules}
              className="text-display text-sm md:text-base px-4 py-1.5 md:px-5 md:py-2 rounded-full bg-white/80 hover:bg-white text-foreground shadow hover:scale-105 transition-transform"
            >
              Cómo se juega
            </button>
            <button
              onClick={props.onTutorial}
              className="text-display text-sm md:text-base px-4 py-1.5 md:px-5 md:py-2 rounded-full bg-accent text-accent-foreground shadow hover:scale-105 transition-transform"
            >
              📖 Tutorial interactivo
            </button>
          </div>
        )}

        {stage === "mode" && (
          <div key="mode" className={`${stageClass} w-full flex flex-col items-center`}>
            <h2 className="text-display text-lg md:text-4xl mb-2 md:mb-6 text-center" style={{ color: "var(--primary)" }}>
              ¿Contra quién jugarás?
            </h2>
            <div className="grid grid-cols-3 gap-2 md:gap-4 w-full">
              <ModeCard
                emoji="👥"
                title="Vs"
                subtitle="Multijugador local"
                gradient="linear-gradient(135deg, oklch(0.75 0.18 200), oklch(0.85 0.18 200))"
                delay={0}
                onClick={() => {
                  props.setVsCpu(false);
                  goTo("variant");
                }}
              />
              <ModeCard
                emoji="🤖"
                title="Solo"
                subtitle="Local vs CPU"
                gradient="linear-gradient(135deg, oklch(0.72 0.2 350), oklch(0.85 0.18 350))"
                delay={0.08}
                onClick={() => {
                  props.setVsCpu(true);
                  goTo("variant");
                }}
              />
              <ModeCard
                emoji="🌐"
                title="Online"
                subtitle="Emparejamiento automático"
                gradient="linear-gradient(135deg, oklch(0.75 0.15 140), oklch(0.85 0.15 140))"
                delay={0.16}
                onClick={() => {
                  props.onOnline();
                  goTo("variant");
                }}
              />
            </div>

            <BackButton onClick={goBack} />
          </div>
        )}

        {stage === "variant" && (
          <div key="variant" className={`${stageClass} w-full flex flex-col items-center`}>
            <h2 className="text-display text-lg md:text-4xl mb-2 md:mb-6 text-center" style={{ color: "var(--primary)" }}>
              ¿Qué variante quieres jugar?
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4 w-full">
              <ModeCard
                emoji="☀️"
                title="Sunny Splash"
                subtitle="Clásico · 2 fases"
                gradient="linear-gradient(135deg, oklch(0.85 0.18 75), oklch(0.78 0.2 50))"
                delay={0}
                onClick={() => {
                  props.setGameMode("classic");
                }}
              />
              <ModeCard
                emoji="🌈"
                title="Rainbow Sherbet"
                subtitle="Comodines arcoíris"
                gradient="linear-gradient(135deg, oklch(0.78 0.2 320), oklch(0.78 0.2 200))"
                delay={0.08}
                onClick={() => {
                  props.setGameMode("rainbow");
                }}
              />
              <ModeCard
                emoji="🌇"
                title="Sunset Rush"
                subtitle="Contrarreloj · Dragón"
                gradient="linear-gradient(135deg, oklch(0.72 0.2 30), oklch(0.6 0.18 350))"
                delay={0.16}
                onClick={() => {
                  props.setGameMode("sunset");
                }}
              />
              <ModeCard
                emoji="🥥"
                title="Coconut Crush"
                subtitle="Cocos irrompibles"
                gradient="linear-gradient(135deg, oklch(0.55 0.08 55), oklch(0.78 0.05 80))"
                delay={0.24}
                onClick={() => {
                  props.setGameMode("coconut");
                }}
              />
            </div>

            {/* Highlight selected card */}
            <div className="mt-2 md:mt-3 text-display text-xs md:text-sm text-foreground/70 text-center">
              Seleccionado:{" "}
              <b>
                {props.gameMode === "classic"
                  ? "Sunny Splash"
                  : props.gameMode === "rainbow"
                  ? "Rainbow Sherbet"
                  : props.gameMode === "sunset"
                  ? "Sunset Rush"
                  : "Coconut Crush"}
              </b>
            </div>

            <div className="flex gap-3 mt-3 md:mt-6">
              <BackButton onClick={goBack} inline />
              <button
                onClick={() => goTo("options")}
                className="text-display text-base md:text-lg px-5 py-2 md:px-7 md:py-3 rounded-full text-primary-foreground shadow-lg hover:scale-105 active:scale-95 transition-transform"
                style={{ background: "var(--gradient-juice)" }}
              >
                Continuar →
              </button>
            </div>
          </div>
        )}

        {stage === "options" && (
          <div key="options" className={`${stageClass} w-full max-w-5xl flex flex-col items-center gap-1.5 md:gap-3 max-h-full overflow-hidden`}>
            <h2 className="text-display text-base md:text-2xl text-center" style={{ color: "var(--primary)" }}>
              Últimos ajustes ✨
            </h2>

            <OptionsBlock
              title={
                props.isOnline
                  ? "Elige tu fruta"
                  : props.vsCpu
                  ? "Elige vuestras frutas"
                  : "Elegid vuestras frutas"
              }
            >
              <div className={`grid ${props.isOnline ? "" : "md:grid-cols-2"} gap-3 md:gap-6 w-full`}>
                <FruitPicker
                  color="var(--player1)"
                  value={props.p1Fruit}
                  other={props.isOnline ? undefined : props.p2Fruit}
                  onChange={props.setP1Fruit}
                  nameValue={props.isOnline ? undefined : props.p1Name}
                  onNameChange={props.isOnline ? undefined : props.setP1Name}
                  nameLabel={props.isOnline ? "Tú" : "Jugador 1"}
                />
                {!props.isOnline && <FruitPicker
                  color="var(--player2)"
                  value={props.p2Fruit}
                  other={props.p1Fruit}
                  onChange={props.setP2Fruit}
                  nameValue={props.vsCpu ? undefined : props.p2Name}
                  onNameChange={props.vsCpu ? undefined : props.setP2Name}
                  nameLabel={props.vsCpu ? `CPU · ${DIFFICULTY_LABELS[props.difficulty]}` : "Jugador 2"}
                  readOnlyName={props.vsCpu}
                />}
              </div>
            </OptionsBlock>

            {props.vsCpu && props.gameMode !== "sunset" && (
              <OptionsBlock title="Dificultad">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2 w-full">
                  {([0, 1, 2, 3, 4] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => props.setDifficulty(d)}
                      className={`text-display px-3 py-2 rounded-2xl text-left transition-all ${
                        props.difficulty === d
                          ? "bg-accent ring-2 ring-foreground/30 scale-[1.03] shadow"
                          : "bg-white/70 hover:bg-white"
                      }`}
                    >
                      <div className="text-xs opacity-60">Nivel {d + 1}</div>
                      <div className="text-sm leading-tight">{DIFFICULTY_LABELS[d]}</div>
                    </button>
                  ))}
                </div>
              </OptionsBlock>
            )}

            {props.gameMode === "sunset" && !props.isOnline && (
              <OptionsBlock title="Día de la semana (Sunset Rush)">
                <div className="grid grid-cols-7 gap-2 w-full">
                  {([1, 2, 3, 4, 5, 6, 7] as SunsetDay[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => props.setSunsetDay(d)}
                      className={`text-display py-2 rounded-xl transition-all ${
                        props.sunsetDay === d
                          ? "bg-accent ring-2 ring-foreground/30 scale-[1.05] shadow"
                          : "bg-white/70 hover:bg-white"
                      }`}
                    >
                      <div className="text-xs">{SUNSET_DAY_NAMES[d - 1]}</div>
                    </button>
                  ))}
                </div>
                {props.vsCpu && (
                  <div className="mt-3 w-full">
                    <div className="text-display text-xs text-foreground/70 mb-1">Dificultad CPU Sunset</div>
                    <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
                      {([1, 2, 3, 4, 5, 6, 7] as SunsetAILevel[]).map((l) => (
                        <button
                          key={l}
                          onClick={() => props.setSunsetAILevel(l)}
                          className={`text-display px-2 py-2 rounded-xl text-left transition-all ${
                            props.sunsetAILevel === l
                              ? "bg-accent ring-2 ring-foreground/30 scale-[1.03] shadow"
                              : "bg-white/70 hover:bg-white"
                          }`}
                        >
                          <div className="text-[11px] leading-tight">{SUNSET_AI_LABELS[l]}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </OptionsBlock>
            )}

            {props.gameMode === "sunset" && props.isOnline && (
              <OptionsBlock title="Día de la semana (Sunset Rush)">
                <div className="text-display text-sm text-foreground/70">
                  El día se elige aleatoriamente al emparejar a los jugadores.
                </div>
              </OptionsBlock>
            )}

            <OptionsBlock title="Elige escenario">
              <div className="flex flex-col md:flex-row gap-3 w-full items-start">
                <div className="flex-1 min-w-0 w-full">
                  <div className="grid grid-cols-2 gap-2 md:gap-3 w-full">
                    {(
                      [
                        { v: "real" as const, label: "Real", desc: "Foto realista del escenario" },
                        { v: "mosaic" as const, label: "Mosaic", desc: "Mosaico artístico del escenario" },
                      ]
                    ).map(({ v, label, desc }) => (
                      <button
                        key={v}
                        onClick={() => props.setScenario(v)}
                        className={`text-display px-3 py-2 rounded-2xl text-left transition-all ${
                          props.scenario === v
                            ? "bg-accent ring-2 ring-foreground/30 scale-[1.03] shadow"
                            : "bg-white/70 hover:bg-white"
                        }`}
                      >
                        <div className="text-sm md:text-base">{label}</div>
                        <div className="text-[10px] md:text-[11px] opacity-60 leading-tight mt-0.5">{desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 w-full">
                    <div className="text-display text-[11px] opacity-70 mb-1">Día (escenario)</div>
                    <div className="grid grid-cols-7 gap-1">
                      {([1,2,3,4,5,6,7] as SceneDay[]).map((d) => {
                        const enabled = AVAILABLE_SCENE_DAYS.includes(d);
                        return (
                          <button
                            key={d}
                            disabled={!enabled}
                            onClick={() => enabled && props.setSceneDay(d)}
                            title={SCENE_DAY_LABELS[d] + (enabled ? "" : " · próximamente")}
                            className={`text-display text-[10px] py-1 rounded-lg transition-all ${
                              props.sceneDay === d
                                ? "bg-accent ring-2 ring-foreground/30 scale-[1.04] shadow"
                                : enabled
                                  ? "bg-white/70 hover:bg-white"
                                  : "bg-white/30 opacity-50 cursor-not-allowed"
                            }`}
                          >
                            {SCENE_DAY_LABELS[d].slice(0,3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <ScenarioThumbnail day={props.sceneDay} variant={props.scenario} />
              </div>
            </OptionsBlock>

            <OptionsBlock title="Elige el tablero">
              <div className="grid grid-cols-3 gap-3 md:gap-5 w-full max-w-2xl">
                {(
                  [
                    { v: "glass" as const, label: "Cristal" },
                    { v: "wood" as const, label: "Madera" },
                    { v: "slate" as const, label: "Pizarra" },
                  ]
                ).map(({ v, label }) => (
                  <button
                    key={v}
                    onClick={() => props.setBoardSkin(v)}
                    className={`text-display rounded-3xl p-4 transition-all flex flex-col items-center gap-2 ${
                      props.boardSkin === v
                        ? "ring-4 ring-accent scale-105 shadow-lg"
                        : "opacity-90 hover:opacity-100 hover:scale-[1.02]"
                    }`}
                    style={{
                      background: props.boardSkin === v ? "oklch(1 0 0 / 0.85)" : "oklch(1 0 0 / 0.55)",
                    }}
                  >
                    <BoardSkinPreview skin={v} />
                    <div className="text-base">{label}</div>
                  </button>
                ))}
              </div>
            </OptionsBlock>

            <div className="flex gap-3 mt-2">
              <BackButton onClick={goBack} inline />
              <button
                onClick={() => goTo("ready")}
                className="text-display text-lg px-7 py-3 rounded-full text-primary-foreground shadow-lg hover:scale-105 active:scale-95 transition-transform"
                style={{ background: "var(--gradient-juice)" }}
              >
                Continuar →
              </button>
            </div>
          </div>
        )}

        {stage === "ready" && (
          <div key="ready" className={`${stageClass} flex flex-col items-center gap-3 md:gap-6 w-full max-w-xl overflow-y-auto max-h-full pb-2`}>
            <h2
              className="text-display text-2xl md:text-6xl text-center"
              style={{
                background: "var(--gradient-juice)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              ¿Todo listo?
            </h2>
            <div className="glass-board rounded-2xl md:rounded-3xl p-3 md:p-5 w-full anim-float-in">
              <div className="text-display text-xs md:text-sm text-foreground/70 mb-1 md:mb-2">Resumen de la partida</div>
              <ul className="text-display text-xs md:text-base space-y-0.5 md:space-y-1">
                <li>
                  <span className="opacity-60">Modo:</span>{" "}
                  <b>{props.isOnline ? "Online · Emparejamiento" : props.vsCpu ? "Solo (vs CPU)" : "Vs · Multijugador local"}</b>
                </li>
                <li>
                  <span className="opacity-60">Variante:</span>{" "}
                  <b>{GAME_MODE_LABELS[props.gameMode]}</b>
                </li>
                {props.vsCpu && props.gameMode !== "sunset" && (
                  <li>
                    <span className="opacity-60">Dificultad:</span>{" "}
                    <b>{DIFFICULTY_LABELS[props.difficulty]}</b>
                  </li>
                )}
                {props.gameMode === "sunset" && (
                  <>
                    <li>
                      <span className="opacity-60">Día:</span>{" "}
                      <b>{props.isOnline ? "Aleatorio" : SUNSET_DAY_NAMES[props.sunsetDay - 1]}</b>
                    </li>
                    {props.vsCpu && (
                      <li>
                        <span className="opacity-60">CPU Sunset:</span>{" "}
                        <b>{SUNSET_AI_LABELS[props.sunsetAILevel]}</b>
                      </li>
                    )}
                  </>
                )}
                <li>
                  <span className="opacity-60">{props.isOnline ? "Tú" : "Jugador 1"}:</span>{" "}
                  <b>{props.p1Name}</b> · {fruitLabel(props.p1Fruit)}
                </li>
                {!props.isOnline && (
                  <li>
                    <span className="opacity-60">{props.vsCpu ? "CPU" : "Jugador 2"}:</span>{" "}
                    <b>{props.vsCpu ? `CPU · ${DIFFICULTY_LABELS[props.difficulty]}` : props.p2Name}</b>{" "}
                    · {fruitLabel(props.p2Fruit)}
                  </li>
                )}
                {props.isOnline && (
                  <li>
                    <span className="opacity-60">Rival:</span>{" "}
                    <b>Aleatorio (matchmaking)</b>
                  </li>
                )}
                <li>
                  <span className="opacity-60">Escenario:</span>{" "}
                  <b>{SCENE_DAY_LABELS[props.sceneDay]} · {SCENARIO_LABELS[props.scenario]}</b>
                </li>
                <li>
                  <span className="opacity-60">Tablero:</span>{" "}
                  <b>{BOARD_SKIN_LABELS[props.boardSkin]}</b>
                </li>
              </ul>
            </div>
            <div className="flex flex-wrap gap-4 justify-center anim-float-in" style={{ animationDelay: "200ms" }}>
              <button
                onClick={handleStart}
                disabled={licuando}
                className="text-display text-2xl px-10 py-5 rounded-full text-primary-foreground shadow-xl hover:scale-105 active:scale-95 transition-transform"
                style={{ background: "var(--gradient-juice)" }}
              >
                ¡A licuar! 🥤
              </button>
              <button
                onClick={goBack}
                disabled={licuando}
                className="text-display text-lg px-6 py-4 rounded-full bg-white/80 hover:bg-white text-foreground shadow hover:scale-105 active:scale-95 transition-transform"
              >
                Espera
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ModeCard({
  emoji,
  title,
  subtitle,
  gradient,
  delay = 0,
  disabled,
  onClick,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  gradient: string;
  delay?: number;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`anim-float-in relative text-display rounded-2xl md:rounded-3xl p-3 md:p-6 shadow-lg transition-transform ${
        disabled ? "opacity-50 cursor-not-allowed" : "hover:scale-[1.04] active:scale-95"
      }`}
      style={{ background: gradient, animationDelay: `${delay}s` }}
    >
      <div className="text-3xl md:text-5xl mb-1 md:mb-2">{emoji}</div>
      <div className="text-base md:text-2xl text-white drop-shadow leading-tight">{title}</div>
      <div className="text-[11px] md:text-sm text-white/85 mt-0.5 md:mt-1 leading-tight">{subtitle}</div>
      {disabled && (
        <div className="absolute top-2 right-3 text-[10px] uppercase tracking-wider bg-white/30 text-white px-2 py-0.5 rounded-full">
          Pronto
        </div>
      )}
    </button>
  );
}

function BackButton({ onClick, inline }: { onClick: () => void; inline?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`text-display text-sm px-4 py-2 rounded-full bg-white/70 hover:bg-white text-foreground shadow hover:scale-105 active:scale-95 transition-transform ${
        inline ? "" : "mt-6"
      }`}
    >
      ← Volver
    </button>
  );
}

function NameField({
  color,
  label,
  value,
  onChange,
}: {
  color: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/70 hover:bg-white transition-colors shadow-inner cursor-text border-2 border-dashed border-foreground/15 focus-within:border-solid focus-within:border-accent">
      <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} />
      <span className="text-display text-[11px] uppercase tracking-wider opacity-60 shrink-0">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={24}
        placeholder="Tu nombre…"
        className="text-display text-base md:text-lg bg-transparent outline-none flex-1 min-w-0"
      />
      <span aria-hidden className="text-foreground/40 text-sm">✏️</span>
    </label>
  );
}

function FruitPicker({
  title,
  color,
  value,
  other,
  onChange,
  bursting,
  nameValue,
  onNameChange,
  nameLabel,
  readOnlyName,
}: {
  title?: string;
  color: string;
  value: FruitId;
  other?: FruitId;
  onChange: (f: FruitId) => void;
  bursting?: boolean;
  nameValue?: string;
  onNameChange?: (v: string) => void;
  nameLabel?: string;
  readOnlyName?: boolean;
}) {
  const fruits = ALL_FRUITS;
  const currentIdx = Math.max(0, fruits.indexOf(value));
  const change = (dir: 1 | -1) => {
    const n = fruits.length;
    for (let step = 1; step <= n; step++) {
      const idx = (currentIdx + dir * step + n * step) % n;
      const f = fruits[idx];
      if (other === undefined || f !== other) {
        onChange(f);
        return;
      }
    }
  };
  // Touch / pointer swipe support for mobile.
  const touchRef = useRef<{ x: number; y: number; handled: boolean } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY, handled: false };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (!touchRef.current || touchRef.current.handled) return;
    const t = e.touches[0];
    const dx = t.clientX - touchRef.current.x;
    const dy = t.clientY - touchRef.current.y;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      change(dx < 0 ? 1 : -1);
      touchRef.current.handled = true;
    }
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); change(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); change(1); }
  };

  // Build a circular 3D ring around the current selection.
  // Show up to 7 nearest fruits; each fruit appears at most once.
  const n = fruits.length;
  const visibleCount = Math.min(7, n);
  const half = Math.floor(visibleCount / 2);
  const ring: { fruit: FruitId; off: number }[] = [];
  for (let off = -half; off <= half; off++) {
    const idx = ((currentIdx + off) % n + n) % n;
    ring.push({ fruit: fruits[idx], off });
  }
  const angleStep = 28; // degrees between items on the ring
  const radius = 120; // px (depth of ring)

  return (
    <div className="glass-board rounded-3xl p-2 md:p-4">
      {nameValue !== undefined && onNameChange && !readOnlyName ? (
        <label className="flex items-center gap-2 px-3 py-1.5 mb-2 rounded-2xl bg-white/70 hover:bg-white transition-colors shadow-inner cursor-text border-2 border-dashed border-foreground/15 focus-within:border-solid focus-within:border-accent">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} />
          <span className="text-display text-[10px] uppercase tracking-wider opacity-60 shrink-0">
            {nameLabel}
          </span>
          <input
            value={nameValue}
            onChange={(e) => onNameChange(e.target.value)}
            maxLength={24}
            placeholder="Tu nombre…"
            className="text-display text-sm md:text-base bg-transparent outline-none flex-1 min-w-0"
          />
          <span aria-hidden className="text-foreground/40 text-xs">✏️</span>
        </label>
      ) : (
        <div className="flex items-center gap-2 mb-2">
          <div className="w-3 h-3 rounded-full" style={{ background: color }} />
          <div className="text-display text-sm md:text-base flex-1 truncate">{nameLabel ?? title}</div>
        </div>
      )}
      {/* 3D circular carousel */}
      <div
        className="flex items-center justify-center gap-1 md:gap-2 select-none"
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <button
          aria-label="Anterior"
          onClick={() => change(-1)}
          className="text-display w-8 h-8 md:w-9 md:h-9 rounded-full bg-white/70 hover:bg-white shadow text-lg leading-none shrink-0"
        >
          ‹
        </button>
        <div
          className="relative flex-1 h-24 md:h-28 touch-pan-y"
          style={{ perspective: "700px" }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
        >
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Radiation behind the centered fruit */}
            {!bursting && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <RadiationLines color={color} size={130} count={14} speed={7} />
              </div>
            )}
            {ring.map(({ fruit, off }) => {
              const taken = other !== undefined && fruit === other;
              const theta = off * angleStep; // degrees
              const rad = (theta * Math.PI) / 180;
              const x = Math.sin(rad) * radius;
              const z = Math.cos(rad) * radius - radius; // 0 at center, negative further away
              // Scale by depth: closer (z=0) bigger, further (z=-radius) smaller.
              const depth = (z + radius) / radius; // 1 at center, ~0 at far sides
              const scale = 0.45 + depth * 0.55;
              const opacity = 0.35 + depth * 0.65;
              const isCenter = off === 0;
              return (
                <button
                  key={`${fruit}-${off}`}
                  disabled={isCenter || taken}
                  onClick={() => {
                    if (isCenter || taken) return;
                    onChange(fruit);
                  }}
                  className="absolute transition-all duration-300 ease-out rounded-2xl p-1.5"
                  style={{
                    transform: `translate3d(${x}px, 0, ${z}px) rotateY(${-theta}deg) scale(${scale})`,
                    opacity: taken ? 0.2 : opacity,
                    background: isCenter ? "oklch(1 0 0 / 0.18)" : "oklch(1 0 0 / 0.55)",
                    backdropFilter: isCenter ? "blur(6px)" : undefined,
                    WebkitBackdropFilter: isCenter ? "blur(6px)" : undefined,
                    border: isCenter ? "1px solid oklch(1 0 0 / 0.45)" : undefined,
                    boxShadow: isCenter ? "0 8px 22px rgba(0,0,0,0.18), inset 0 0 18px oklch(1 0 0 / 0.25)" : "0 2px 6px rgba(0,0,0,0.08)",
                    zIndex: 100 + Math.round(depth * 100),
                    cursor: taken ? "not-allowed" : isCenter ? "default" : "pointer",
                  }}
                  title={fruitLabel(fruit)}
                >
                  <div className="relative">
                    <div className={isCenter && bursting ? "animate-squish-out" : ""}>
                      <FruitSlice fruit={fruit} size={isCenter ? 72 : 48} faded={taken} />
                    </div>
                    {isCenter && bursting && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <LiquidSplash color={fruitColor(value)} size={90} />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <button
          aria-label="Siguiente"
          onClick={() => change(1)}
          className="text-display w-8 h-8 md:w-9 md:h-9 rounded-full bg-white/70 hover:bg-white shadow text-lg leading-none shrink-0"
        >
          ›
        </button>
      </div>
      <div className="text-display text-center text-sm md:text-base mt-1">{fruitLabel(value)}</div>
    </div>
  );
}

function Rules({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<"basics" | "classic" | "rainbow" | "sunset" | "coconut">("basics");
  const tabs: { id: typeof tab; label: string; emoji: string }[] = [
    { id: "basics", label: "Cómo se juega", emoji: "📖" },
    { id: "classic", label: "Sunny Splash", emoji: "🍊" },
    { id: "rainbow", label: "Rainbow Sherbet", emoji: "🌈" },
    { id: "sunset", label: "Sunset Rush", emoji: "🌅" },
    { id: "coconut", label: "Coconut Crush", emoji: "🥥" },
  ];
  return (
    <div className="min-h-screen px-4 py-8 flex flex-col items-center">
      <div className="glass-board rounded-3xl p-6 md:p-8 max-w-3xl w-full">
        <h2 className="text-display text-3xl md:text-4xl mb-4" style={{ color: "var(--primary)" }}>
          Cómo se juega
        </h2>

        <div className="flex flex-wrap gap-1 p-1 rounded-2xl bg-white/60 mb-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`text-display text-xs md:text-sm px-3 py-2 rounded-xl flex-1 min-w-[120px] flex items-center justify-center gap-1.5 transition-all ${
                tab === t.id
                  ? "bg-primary text-primary-foreground shadow"
                  : "text-foreground/70 hover:bg-white"
              }`}
            >
              <span>{t.emoji}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="text-foreground/85 text-sm md:text-base space-y-4 leading-relaxed">
          {tab === "basics" && (
            <>
              <Section title="🎯 Objetivo">
                Prepara antes que tu rival <b>5 smoothies maestros</b>. Consigues uno cada
                vez que alineas <b>5 rodajas iguales</b> en una fila, columna o diagonal
                completa de la tabla.
              </Section>
              <Section title="🍉 Tu fruta">
                Antes de empezar cada jugador elige su fruta. Solo cuentan para tu
                marcador las líneas hechas con tu propia fruta.
              </Section>
              <Section title="🃏 Cartas y tablero">
                El tablero es de <b>7×7</b> casillas. En tu turno tienes 3 cartas
                (formas tipo tetromino: I, L, S, T, cuadrado…). Elige una, <b>rótala</b>
                con el botón ↻ (o clic derecho / tecla Z) y colócala en el tablero.
                Cada celda de la pieza se convierte en una rodaja de tu fruta.
              </Section>
              <Section title="🌞 Fase 1 — Sunshine!">
                No se pueden solapar rodajas: la pieza tiene que caber en huecos vacíos.
                Si nadie puede colocar sin solapar, llega el atardecer.
              </Section>
              <Section title="🌅 Fase 2 — Golden Hour">
                Una licuadora gigante mezcla la tabla y entras en Golden Hour: ahora
                <b> sí puedes solapar</b>, pero como máximo <b>3 rodajas rivales</b>
                por jugada. No puedes solapar tus propias rodajas.
              </Section>
              <Section title="✨ Línea hecha">
                Cuando completas 5 iguales en línea, esas frutas vuelan a tu licuadora
                y sumas un smoothie. Si una jugada cierra varias líneas a la vez,
                ¡todas cuentan! (Multi-line bonus).
              </Section>
              <Section title="🎮 Controles">
                <ul className="list-disc list-inside space-y-1">
                  <li><b>Ratón:</b> clic izq. coloca · clic der. rota.</li>
                  <li><b>Teclado:</b> flechas mueven · <b>Z</b> rota · <b>X / Enter</b> coloca.</li>
                  <li><b>Mando:</b> stick / cruceta mueven · A coloca · B rota · LB/RB cambian de carta.</li>
                </ul>
              </Section>
            </>
          )}

          {tab === "classic" && (
            <>
              <Section title="🍊 Sunny Splash">
                El modo clásico. Dos fases (Sunshine! y Golden Hour) con las
                reglas básicas tal cual.
              </Section>
              <Section title="Fase 1 · Sunshine!">
                Tablero vacío. Coloca piezas sin solapar nada. Las líneas de 5 rodajas
                tuyas se licuan al instante.
              </Section>
              <Section title="Fase 2 · Golden Hour">
                Cuando el tablero se atasca, salta el efecto licuadora y comienza la
                fase 2: solapamiento permitido (máx. 3 rivales por jugada, nunca tus
                propias rodajas).
              </Section>
              <Section title="🏆 Victoria">
                Gana quien antes consiga <b>5 smoothies</b>. Ideal para partidas
                tranquilas cara a cara o contra la CPU en cualquiera de sus 7 niveles.
              </Section>
            </>
          )}

          {tab === "rainbow" && (
            <>
              <Section title="🌈 Rainbow Sherbet">
                Variante con <b>sorbetes arcoíris</b>: rodajas comodín que cuentan
                como cualquier fruta para completar líneas.
              </Section>
              <Section title="🍧 Cómo aparecen">
                Al pasar a Golden Hour, además del licuado, se reparten hasta
                <b> 5 sorbetes</b> en huecos libres. Procuran <b>no tocarse entre sí</b>
                (solo se pegan si no queda más sitio).
              </Section>
              <Section title="🎨 Comodín universal">
                Un sorbete sirve a los dos jugadores: si tu línea de 5 incluye un
                sorbete, vale como si fuera tu fruta. Tras licuar la línea, el
                sorbete <b>se queda</b> en el tablero y puede reutilizarse.
              </Section>
              <Section title="🧠 Estrategia">
                Aprovecha los sorbetes para cerrar varias líneas con una misma jugada.
                Negar al rival el acceso a un sorbete clave puede ser tan importante
                como usarlo tú.
              </Section>
            </>
          )}

          {tab === "sunset" && (
            <>
              <Section title="🌅 Sunset Rush">
                Variante a <b>contrarreloj</b>. La partida empieza directamente en
                Golden Hour con el tablero ya pre-rellenado, y cada jugador tiene su
                propio reloj.
              </Section>
              <Section title="⏱ El reloj">
                Empiezas con <b>3:00 minutos</b>. Tu reloj solo corre en tu turno.
                Si llegas a 0, pierdes la partida automáticamente.
              </Section>
              <Section title="🐉 Fruta del dragón">
                Aparece sembrada en el tablero según el <b>día</b> elegido (1–7:
                a más día, más dragón). Colocar una rodaja sobre fruta del dragón
                <b> te resta 10 segundos</b>: evítala salvo que la jugada compense.
              </Section>
              <Section title="✨ Bonus por línea">
                Cada línea completada te <b>regala 15 segundos</b>. Encadenar
                multi-líneas es la mejor manera de remontar.
              </Section>
              <Section title="🤖 CPU dedicada">
                En solitario juegas contra una IA específica de Sunset Rush
                (7 niveles) que prioriza líneas y esquiva el dragón.
              </Section>
              <Section title="🏁 Victoria">
                Gana quien llegue antes a <b>5 smoothies</b>… o cuyo rival se
                quede sin tiempo.
              </Section>
            </>
          )}

          {tab === "coconut" && (
            <>
              <Section title="🥥 Coconut Crush">
                Variante del clásico Sunny Splash con <b>cocos irrompibles</b> que
                caen sobre la tabla y se quedan ahí toda la partida ocupando casilla.
              </Section>
              <Section title="🌞 Fase 1 · Sunshine!">
                Igual que en el modo clásico: tablero vacío, sin solapar. Cuando
                nadie pueda colocar, llega la transición.
              </Section>
              <Section title="🥥 Caída inicial">
                Al terminar la Fase 1, suena el golpe seco y caen <b>3 cocos</b> en
                el interior del tablero. Los cocos <b>nunca caen en el borde</b> y se
                intentan repartir sin tocarse y sin compartir fila o columna (si no
                hay más remedio, se aceptan posiciones más juntas).
              </Section>
              <Section title="🌅 Fase 2 · Golden Hour">
                Cada vez que completes una línea cae <b>un coco nuevo</b>. Si una
                jugada cierra varias líneas a la vez, caerán <b>tantos cocos como
                líneas</b> hayas hecho.
              </Section>
              <Section title="🛡 El coco">
                Un coco actúa como casilla ocupada irrompible: <b>no puedes
                colocar ninguna pieza encima</b> en ninguna fase, ni se voltea con
                solapamientos. Permanece hasta el final de la partida.
              </Section>
              <Section title="💥 Aterrizaje agresivo">
                Los cocos caen <b>aleatoriamente</b> y pueden aplastar fruta ya
                colocada: la rodaja que estuviera debajo se pierde. ¡Cuidado con
                tus líneas casi cerradas!
              </Section>
              <Section title="🏆 Victoria">
                Gana quien antes consiga <b>5 smoothies</b>. Cuantas más líneas
                hagas, más cocos caen y más se complica el tablero.
              </Section>
            </>
          )}
        </div>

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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/55 px-4 py-3 border border-white/70">
      <div className="text-display text-base md:text-lg mb-1" style={{ color: "var(--primary)" }}>
        {title}
      </div>
      <div>{children}</div>
    </div>
  );
}

/* ---------------- ARENA ---------------- */

function Arena({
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
  const { mobile, orientation, override, setOverride, vw, vh } = useMobileMode();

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

    const result = place(state, selectedShape, x, y, selectedIdx);
    if (!result) return;

    runPlacementSequence(result, flipped);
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
    const result = place(state, shape, x, y, handIndex);
    if (!result) return;
    runPlacementSequence(result, flipped);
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
  ) => {
    setAnimating(true);

    playDrop();

    // STEP 1 — Immediately show the placed fruits on the board (no clears yet).
    // This makes fruits appear on click with no perceptible delay and lets the
    // drop animation play visibly BEFORE any splash.
    const intermediateState: GameState = { ...state, board: result.preClearBoard };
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
          e.preventDefault(); handleRotate(); break;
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
  useEffect(() => {
    let raf = 0;
    const prev = {
      buttons: [] as boolean[],
      axisDir: { x: 0, y: 0 },
      axisTimer: 0,
    };
    const DEAD = 0.4;
    const REPEAT_MS = 140;

    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads && Array.from(pads).find((p) => p);
      if (gp && !refs.current.locked) {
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
        const sameDir = dx === prev.axisDir.x && dy === prev.axisDir.y;
        if ((dx !== 0 || dy !== 0) && (!sameDir || now - prev.axisTimer > REPEAT_MS)) {
          if (dx !== 0) moveCursor(dx, 0);
          if (dy !== 0) moveCursor(0, dy);
          prev.axisTimer = now;
        }
        if (dx === 0 && dy === 0) prev.axisTimer = 0;
        prev.axisDir = { x: dx, y: dy };

        // Edge-triggered buttons
        const pressed = (i: number) => !!gp.buttons[i]?.pressed;
        const justPressed = (i: number) => {
          const now = pressed(i);
          const was = prev.buttons[i] ?? false;
          prev.buttons[i] = now;
          return now && !was;
        };
        // A (0) -> place, B (1) -> rotate, X (2) -> rotate, Y (3) -> place
        // LB (4) prev card, RB (5) next card, Start (9) reset cursor
        if (justPressed(0) || justPressed(3)) {
          if (refs.current.origin && !refs.current.winner && selectedShape) {
            handlePlace(refs.current.origin.x, refs.current.origin.y);
          }
        }
        if (justPressed(1) || justPressed(2)) handleRotate();
        // LB/RB card cycling removed (single playable card).
        // Sync remaining button state (so first-press detection works for others too)
        for (let i = 6; i < gp.buttons.length; i++) prev.buttons[i] = pressed(i);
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

    const t = setTimeout(() => {
      if (cancelled) return;
      try {
        const move = gameMode === "sunset"
          ? getBestSunsetMove(state, sunsetAILevel, cpuPlayer)
          : getBestMove(state, difficulty, cpuPlayer);
        if (move) {
          // Highlight the AI's target before placing
          setSelectedIdx(move.handIndex);
          setShapeOverride({ [move.handIndex]: move.shape });
          setOrigin({ x: move.x, y: move.y });
          setTimeout(() => {
            if (cancelled) return;
            placeShape(move.shape, move.handIndex, move.x, move.y);
            setCpuThinking(false);
          }, 650);
        } else {
          setCpuThinking(false);
        }
      } catch (err) {
        console.error("EnemyEngine error", err);
        setCpuThinking(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.current, state.winner, cpuPlayer, difficulty, gameMode, sunsetAILevel]);

  // ---------- Sunset Rush: timer del jugador en turno ----------
  useEffect(() => {
    if (gameMode !== "sunset") return;
    if (state.winner) return;
    if (!state.timers) return;
    const id = setInterval(() => {
      setState((s) => {
        if (s.winner || !s.timers || s.mode !== "sunset") return s;
        const cur = s.current;
        const remaining = s.timers[cur] - 200;
        const newTimers = { ...s.timers, [cur]: Math.max(0, remaining) } as Record<1 | 2, number>;
        if (remaining <= 0) {
          const win: 1 | 2 = cur === 1 ? 2 : 1;
          return { ...s, timers: newTimers, winner: win, message: `⏰ Tiempo de J${cur} agotado` };
        }
        return { ...s, timers: newTimers };
      });
    }, 200);
    return () => clearInterval(id);
  }, [gameMode, state.winner, state.current, state.timers !== undefined]);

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
      className="text-display rounded-full glass-board text-center whitespace-nowrap px-5 py-2 md:px-7 md:py-2.5 text-sm md:text-lg"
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
        ⏱ {fmtTime(state.timers[1])}
      </div>
      <div
        className={`px-2 py-1 rounded-full shadow ${state.current === 2 ? "ring-2 ring-foreground/30" : ""}`}
        style={{ background: "color-mix(in oklab, var(--player2) 30%, white)", border: "1px solid var(--player2)" }}
      >
        ⏱ {fmtTime(state.timers[2])}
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

  // Horizontal recipe row used in mobile: the three recipes side by side,
  // smaller so they always fit without vertical scroll.
  const recipeQueueMobileRow = (
    <div className="glass-board rounded-[2rem] px-2 py-1.5 flex items-center justify-center gap-1.5 w-full">
      <RecipeCard
        shape={shapeOverride[0] ?? currentHand[0]}
        selected
        onRotate={handleRotate}
        color={fruitColor(state.players[upcomingPlayers[0]].fruit)}
        size={12}
      />
      {currentHand.slice(1, 3).map((shape, i) => (
        <div key={i} className="opacity-85">
          <RecipeCard
            shape={shape}
            color={fruitColor(state.players[upcomingPlayers[i + 1]].fruit)}
            size={12}
            disabled
          />
        </div>
      ))}
    </div>
  );

  // Mobile top badges: phase ON TOP of turn, both centered. Turn badge stays
  // in a fixed centered slot so it never shifts when the active player changes.
  const topBadgesMobile = (
    <div className="w-full flex flex-col items-center gap-1.5 mb-1">
      {phaseBadge}
      {turnBadge(true)}
    </div>
  );

  // ----- Mobile-specific board sizing -----
  // Portrait: full viewport width minus a tiny padding (also bounded by ~55% height).
  // Landscape: full viewport height minus space reserved for top bar + a small margin.
  // Portrait: subtract page px-2 (16px) + board card p-2 (16px) = 32px chrome,
  // plus a small safety margin so the 7th column never clips on narrow phones.
  // Bound by ~50% height to leave room for cups (top) and recipes (bottom).
  const mobileBoardSize = mobile
    ? orientation === "portrait"
      ? Math.min(vw - 36, vh * 0.5)
      : Math.min(vh - 90, vw * 0.6)
    : undefined;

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
      boardWidth={mobile ? mobileBoardSize : undefined}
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

  const topBar = (
    <div className={`w-full ${mobile ? "" : "max-w-6xl"} flex items-start justify-between gap-3 mb-2 md:mb-3`}>
      <div />
      <SettingsMenu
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
    </div>
  );

  // ---------- MOBILE LAYOUTS ----------
  if (mobile) {
    return (
      <div
        ref={arenaRef}
        className="relative min-h-screen flex flex-col items-center px-2 py-2"
        style={{ minHeight: "100dvh" }}
      >
        {sceneBg}
        {topBar}

        {orientation === "portrait" ? (
          <div className="w-full flex flex-col items-center gap-2">
            {/* Cups + recipes ABOVE the board */}
            <div className="w-full flex items-start justify-between gap-2 px-1">
              {cup1(true)}
              <div className="flex flex-col items-center gap-1.5 flex-1">
                {recipeQueue(false)}
              </div>
              {cup2(true)}
            </div>

            {/* Phase centered + turn left/right ABOVE the board */}
            {topBadgesRow(true)}

            {/* Board — full width */}
            {boardEl}

            {error && (
              <div className="mt-1 text-display text-xs px-3 py-1.5 rounded-full bg-destructive text-destructive-foreground shadow">
                {error}
              </div>
            )}
          </div>
        ) : (
          <div className="w-full flex items-center justify-center gap-2">
            {/* Left side: cups + recipes stacked */}
            <div className="flex flex-col items-center gap-2 shrink-0">
              {recipeQueue(true)}
              <div className="flex gap-1">
                {cup1(true)}
                {cup2(true)}
              </div>
            </div>

            {/* Center: phase/turn row above board */}
            <div className="flex flex-col items-center gap-1.5">
              {topBadgesRow(true)}
              {boardEl}
            </div>
          </div>
        )}

        {error && orientation === "landscape" && (
          <div className="mt-2 text-display text-xs px-3 py-1.5 rounded-full bg-destructive text-destructive-foreground shadow">
            {error}
          </div>
        )}
        {renderOverlays()}
      </div>
    );
  }

  // ---------- DESKTOP LAYOUT (original) ----------
  return (
    <div ref={arenaRef} className="relative min-h-screen px-3 py-4 md:py-6 flex flex-col items-center">
      {sceneBg}
      {topBar}

      <div className="w-full max-w-6xl grid grid-cols-[1fr,auto] gap-4 md:gap-6 items-start">
        <div className="flex flex-col items-center">
          {topBadgesRow(false)}

          <div className="flex items-start gap-3 md:gap-5 w-full justify-center">
            {cup1()}
            {boardEl}
            {cup2()}
          </div>

          {error && (
            <div className="mt-3 text-display text-sm px-4 py-2 rounded-full bg-destructive text-destructive-foreground shadow">
              {error}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-3 self-center">
          {recipeQueue(false)}
        </div>
      </div>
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
  return (
    <div className="relative">
      <button
        onClick={onToggle}
        aria-label="Menú"
        className="relative w-12 h-12 rounded-full shadow-lg hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
        style={{
          background: "var(--gradient-juice)",
          border: "2px solid oklch(1 0 0 / 0.6)",
          boxShadow: "0 6px 16px -6px oklch(0 0 0 / 0.35), inset 0 -2px 0 oklch(0 0 0 / 0.1), inset 0 2px 0 oklch(1 0 0 / 0.5)",
        }}
      >
        <Settings
          size={22}
          color="white"
          strokeWidth={2.5}
          className={open ? "rotate-90 transition-transform" : "transition-transform"}
        />
      </button>
      {open && (
        <div
          className="absolute right-0 mt-2 w-72 rounded-2xl p-4 shadow-2xl z-50 animate-pop-in"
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
      )}
    </div>
  );
}
