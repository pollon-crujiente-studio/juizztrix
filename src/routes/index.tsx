import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getActiveOnlineMatchSummary, forfeitActiveOnlineMatch } from "@/lib/onlineMatch.functions";
import { toast } from "sonner";
import { SceneBackground } from "@/components/SceneBackground";
import FitToScreen from "@/components/FitToScreen";
import { useMobileMode } from "@/hooks/use-mobile-mode";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Children, Fragment, isValidElement, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { FruitId, GameMode, SunsetDay } from "@/game/types";
import { place } from "@/game/engine";
import { fruitLabel } from "@/components/FruitSlice";
import { type BoardSkin, type PreviewStyle } from "@/components/Board";
import { DIFFICULTY_LABELS, type Difficulty } from "@/game/enemyEngine";
import { SUNSET_AI_LABELS, type SunsetAILevel } from "@/game/sunsetEnemy";
import { playSplash, playTick } from "@/lib/sounds";
import { setMusic } from "@/lib/music";
import { X } from "lucide-react";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import introMusicUrl from "@/assets/Fruitrix_Welcome_Splash.mp3";
import JuizzTrixLogo from "@/components/JuizzTrixLogo";
import FullscreenButton from "@/components/FullscreenButton";
import { armFullscreenOnFirstGesture } from "@/lib/fullscreen";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "@tanstack/react-router";
import { AVAILABLE_SCENE_DAYS, SCENE_DAY_LABELS, currentSceneOrientation, getSceneImage, preloadScene, type SceneDay } from "@/lib/scenarios";
import { SUNSET_DAY_NAMES, SCENARIO_LABELS, BOARD_SKIN_LABELS, GAME_MODE_LABELS, type Scenario } from "@/components/game/constants";
import { type MusicPairChoice } from "@/components/game/matchMusic";
import { FruitPicker, NameField } from "@/components/game/FruitPicker";

// The match screens are loaded only when the player opens them, so the menu
// starts faster.
const Tutorial = lazy(() => import("@/components/Tutorial"));
const OnlineMatch = lazy(() => import("@/components/OnlineMatch"));
const Arena = lazy(() => import("@/components/game/Arena"));

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "JuizzTrix · ¡A licuar!" },
    { name: "description", content: "Combina frutas y recetas en JuizzTrix. Juega contra la CPU, en versus local o en línea." },
    { property: "og:title", content: "JuizzTrix · ¡A licuar!" },
    { property: "og:description", content: "Un juego de frutas y recetas para jugar solo o acompañado." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Index,
});

function OptionsBlock({
  title,
  area,
  children,
}: {
  title: string;
  /** Slot of the settings grid this box sits in (see `.comic-settings`). */
  area: "fruits" | "level" | "scene" | "board";
  children: ReactNode;
}) {
  return (
    <div className={`comic-options-block comic-area-${area} anim-float-in glass-board w-full`}>
      <div className="comic-options-title text-display">{title}</div>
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
      className="comic-scenario-thumbnail"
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


function Index() {
  const [screen, setScreen] = useState<"splash" | "home" | "game" | "rules" | "tutorial" | "online" | "resume">("splash");
  const auth = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const getActiveSummary = useServerFn(getActiveOnlineMatchSummary);
  const forfeit = useServerFn(forfeitActiveOnlineMatch);
  const [homeInitialStage, setHomeInitialStage] = useState<HomeStage>("welcome");
  const [resumeGameId, setResumeGameId] = useState<string | undefined>();
  const onlineCheckEnabled =
    (screen === "splash" || screen === "home" || screen === "resume") &&
    !!auth.user &&
    !auth.loading &&
    (typeof navigator === "undefined" || navigator.onLine);
  const activeMatch = useQuery({
    queryKey: ["active-online-match", auth.user?.id],
    queryFn: () => getActiveSummary(),
    enabled: onlineCheckEnabled,
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const abandon = useMutation({
    mutationFn: (gameId: string) => forfeit({ data: { gameId } }),
    onSuccess: () => {
      queryClient.setQueryData(["active-online-match", auth.user?.id], null);
      setResumeGameId(undefined);
      setIsOnline(false);
      setHomeInitialStage("mode");
      setScreen("home");
    },
    onError: () => toast.error("No se pudo finalizar la partida. Inténtalo otra vez antes de continuar"),
  });
  const goToModeMenu = () => {
    setHomeInitialStage("mode");
    setScreen("home");
  };
  useEffect(() => {
    if (screen !== "resume") return;
    if (!auth.loading && (!auth.user || !navigator.onLine || activeMatch.isError || (activeMatch.isSuccess && !activeMatch.data))) {
      goToModeMenu();
      return;
    }
    if (activeMatch.data) return;
    const timeout = window.setTimeout(goToModeMenu, 3500);
    return () => window.clearTimeout(timeout);
  }, [screen, auth.loading, auth.user, activeMatch.isError, activeMatch.isSuccess, activeMatch.data]);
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
    return v === "slice" || v === "wave" || v === "bubble" ? v : "wave";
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

  // Menu music: asked for on every menu screen (splash, home, rules, tutorial
  // and the online lobby) and released during a local match. The online
  // match takes over by itself through the "match" slot of the director.
  useEffect(() => {
    setMusic("menu", screen === "game" ? null : introMusicUrl);
  }, [screen]);
  useEffect(() => () => setMusic("menu", null), []);

  // Full screen on the player's first tap, click or key press.
  useEffect(() => armFullscreenOnFirstGesture(), []);

  return (
    <main className="game-root relative h-[100dvh] w-screen overflow-hidden select-none">
      {screen !== "game" && screen !== "online" && <SceneBackground day={sceneDay} variant={scenario} phase="sunshine" />}
      {screen === "home" && <FullscreenButton variant="corner" />}
      {screen === "splash" && <Splash onDone={() => setScreen("home")} />}
      {screen === "resume" && (
        <div className="h-full flex flex-col items-center justify-center p-4">
          <FitToScreen className="max-w-lg">
            <div className="flex flex-col items-center gap-5 text-center text-display">
              {activeMatch.data ? <>
                <div className="resume-match-bubble glass-board" role="status">
                  Continuar partida con <strong>{activeMatch.data.p1_id === auth.user?.id ? activeMatch.data.p2_name : activeMatch.data.p1_name}</strong>
                </div>
                <div className="flex gap-5">
                  <button className="resume-answer-bubble lounge-button" disabled={abandon.isPending || !auth.profile}
                    onClick={()=>{setResumeGameId(activeMatch.data!.id);setScreen("online");}}>Sí</button>
                  <button className="resume-answer-bubble lounge-button" disabled={abandon.isPending}
                    onClick={()=>abandon.mutate(activeMatch.data!.id)}>No</button>
                </div>
                <p className="text-sm opacity-75">Si eliges No, perderás la partida y ganará tu rival.</p>
              </> : (
                <>
                  <p role="status">Comprobando si tienes una partida online…</p>
                  <button
                    type="button"
                    onClick={goToModeMenu}
                    className="text-display text-sm px-5 py-2 rounded-full bg-white/80 hover:bg-white text-foreground shadow"
                  >
                    Ir al menú
                  </button>
                </>
              )}
            </div>
          </FitToScreen>
        </div>
      )}
      {screen === "home" && (
        <Home
          initialStage={homeInitialStage}
          onContinue={() => setScreen("resume")}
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
            if (isOnline) { setResumeGameId(undefined); setScreen("online"); }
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
        <Suspense fallback={null}>
          <Tutorial
            onExit={() => setScreen("home")}
            boardSkin={boardSkin}
            previewStyle={previewStyle}
          />
        </Suspense>
      )}
      {screen === "game" && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
      {screen === "online" && auth.user && auth.profile && (
        <Suspense fallback={null}>
          <OnlineMatch
            scenario={scenario}
            sceneDay={sceneDay}
            userId={auth.user.id}
            displayName={auth.profile.display_name}
            fruit={p1Fruit}
            gameMode={gameMode}
            boardSkin={boardSkin}
            previewStyle={previewStyle}
            setBoardSkin={setBoardSkin}
            setPreviewStyle={setPreviewStyle}
            musicPair={musicPair}
            setMusicPair={setMusicPair}
            {...(resumeGameId ? { resumeGameId } : {})}
            onExit={() => {
              queryClient.invalidateQueries({ queryKey: ["active-online-match", auth.user?.id] });
              setResumeGameId(undefined);
              setIsOnline(false);
              setScreen("home");
            }}
          />
        </Suspense>
      )}
      {screen === "online" && (!auth.user || !auth.profile) && (
        <div className="h-full flex items-center justify-center text-display text-xl">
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
      className="h-full flex items-center justify-center px-4 cursor-pointer"
      onClick={onDone}
      style={{ animation: "splash-fade 2.8s ease forwards" }}
    >
      <JuizzTrixLogo
        className="max-w-[90vw] max-h-[80vh] w-full h-auto"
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
    <div className={`${wrapClass} rounded-xl p-1.5`} style={{ width: 32, height: 32 }}>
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


function Home(props: {
  initialStage: HomeStage;
  onContinue: () => void;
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
  const [stage, setStage] = useState<HomeStage>(props.initialStage);
  const [exiting, setExiting] = useState(false);
  const [licuando, setLicuando] = useState(false);
  const [fruitEditor, setFruitEditor] = useState<1 | 2>(1);

  // Download the chosen scenario while the player is still in the menus, so
  // the background is already there when the match opens. Sunset Rush opens
  // on the sunset image; every other mode opens on the sunshine one.
  const { sceneDay, scenario, gameMode } = props;
  useEffect(() => {
    if (stage !== "options" && stage !== "ready") return;
    return preloadScene(sceneDay, scenario, currentSceneOrientation(), [
      gameMode === "sunset" ? "sunset" : "sunshine",
    ]);
  }, [stage, sceneDay, scenario, gameMode]);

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
    <div className="sunshine-menu flex flex-col items-center overflow-hidden select-none" data-stage={stage}>
      <header className="text-center mb-1 md:mb-6 transition-all duration-500">
        <h1 className="sr-only">JuizzTrix!</h1>
        <JuizzTrixLogo
          className={`mx-auto w-full h-auto transition-all duration-700 ${
            compactLogo
              ? "max-w-[45vw] max-h-[60px] md:max-w-[60vw] md:max-h-[140px]"
              : "max-w-[80vw] max-h-[160px] md:max-w-[90vw] md:max-h-[280px] anim-wobble-in"
          }`}
        />
      </header>

      {/* Stages container — only one visible at a time, animated */}
      <FitToScreen className="max-w-3xl">
        {stage === "welcome" && (
          <div key="welcome" className={`${stageClass} comic-welcome flex flex-col items-center gap-3 md:gap-6`}>
            <button
              onClick={props.onContinue}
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
            <Link to="/showroom" className="showroom-entry">
              Laboratorio de estilos ↗
            </Link>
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
                  goTo("options");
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
                  goTo("options");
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
                  goTo("options");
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
                  goTo("options");
                }}
              />
            </div>

            <BackButton onClick={goBack} />
          </div>
        )}

        {stage === "options" && (
          <div key="options" className={`${stageClass} comic-settings w-full`}>
            <h2 className="comic-settings-title text-display text-base md:text-2xl text-center" style={{ color: "var(--primary)" }}>
              Últimos ajustes
            </h2>

            <OptionsBlock
              area="fruits"
              title={
                props.isOnline
                  ? "Elige tu fruta"
                  : props.vsCpu
                  ? "Elige vuestras frutas"
                  : "Elegid vuestras frutas"
              }
            >
              {!props.isOnline && <div className="comic-player-tabs" role="group" aria-label="Jugador que elige fruta">
                <div data-active={fruitEditor === 1} onClick={() => setFruitEditor(1)}>
                  <button type="button" aria-label="Elegir fruta del jugador 1" aria-pressed={fruitEditor === 1} onClick={() => setFruitEditor(1)}>1</button>
                  <NameField color="var(--player1)" label="Jugador 1" value={props.p1Name} onChange={props.setP1Name} />
                </div>
                <div data-active={fruitEditor === 2} onClick={() => setFruitEditor(2)}>
                  <button type="button" aria-label="Elegir fruta del jugador 2" aria-pressed={fruitEditor === 2} onClick={() => setFruitEditor(2)}>2</button>
                  {props.vsCpu ? <span className="text-display">CPU</span> : <NameField color="var(--player2)" label="Jugador 2" value={props.p2Name} onChange={props.setP2Name} />}
                </div>
              </div>}
              <div data-editor={fruitEditor} className={`comic-player-pickers ${props.isOnline ? "comic-single-player" : ""}`}>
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
              <OptionsBlock area="level" title="Dificultad">
                <div className="comic-difficulty grid grid-cols-5 gap-1 w-full">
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
                      <div className="comic-level">{d + 1}</div>
                      <div className="comic-rank">{DIFFICULTY_LABELS[d]}</div>
                    </button>
                  ))}
                </div>
              </OptionsBlock>
            )}

            {props.gameMode === "sunset" && !props.isOnline && (
              <OptionsBlock area="level" title="Sunset Rush">
                <div className="grid grid-cols-2 gap-2 comic-sunset-selects">
                  <div><div className="comic-options-title">Día de juego</div>
                    <Select value={String(props.sunsetDay)} onValueChange={(v) => props.setSunsetDay(Number(v) as SunsetDay)}>
                      <SelectTrigger aria-label="Día de Sunset Rush"><SelectValue /></SelectTrigger>
                      <SelectContent>{([1,2,3,4,5,6,7] as SunsetDay[]).map((d) => <SelectItem key={d} value={String(d)}>{SUNSET_DAY_NAMES[d - 1]}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  {props.vsCpu && <div><div className="comic-options-title">Dificultad CPU</div>
                    <Select value={String(props.sunsetAILevel)} onValueChange={(v) => props.setSunsetAILevel(Number(v) as SunsetAILevel)}>
                      <SelectTrigger aria-label="Dificultad CPU Sunset"><SelectValue /></SelectTrigger>
                      <SelectContent>{([1,2,3,4,5,6,7] as SunsetAILevel[]).map((l) => <SelectItem key={l} value={String(l)}>{SUNSET_AI_LABELS[l]}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>}
                </div>
              </OptionsBlock>
            )}

            {props.gameMode === "sunset" && props.isOnline && (
              <OptionsBlock area="level" title="Día de la semana (Sunset Rush)">
                <div className="text-display text-sm text-foreground/70">
                  El día se elige aleatoriamente al emparejar a los jugadores.
                </div>
              </OptionsBlock>
            )}

            <OptionsBlock area="scene" title="Elige escenario">
              <div className="comic-scenario-layout">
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
                  <div className="comic-calendar">
                    <div className="comic-calendar-heading text-display"><span aria-hidden>▰ ▰</span> Tu semana en la playa <span aria-hidden>☀</span></div>
                    <div className="comic-calendar-days grid grid-cols-7 gap-1">
                      {([1,2,3,4,5,6,7] as SceneDay[]).map((d) => {
                        const enabled = AVAILABLE_SCENE_DAYS.includes(d);
                        return (
                          <button
                            key={d}
                            disabled={!enabled}
                            onClick={() => enabled && props.setSceneDay(d)}
                            aria-label={SCENE_DAY_LABELS[d] + (enabled ? "" : " · próximamente")} aria-pressed={props.sceneDay === d}
                            title={SCENE_DAY_LABELS[d] + (enabled ? "" : " · próximamente")}
                            className={`text-display text-[10px] py-1 rounded-lg transition-all ${
                              props.sceneDay === d
                                ? "bg-accent ring-2 ring-foreground/30 scale-[1.04] shadow"
                                : enabled
                                  ? "bg-white/70 hover:bg-white"
                                  : "bg-white/30 opacity-50 cursor-not-allowed"
                            }`}
                          >
                            <span>{SCENE_DAY_LABELS[d].slice(0,3)}</span><b>{d}</b>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <ScenarioThumbnail day={props.sceneDay} variant={props.scenario} />
              </div>
            </OptionsBlock>

            <OptionsBlock area="board" title="Elige el tablero">
              <div className="comic-board-choices grid grid-cols-3 gap-2 w-full">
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

            <div className="comic-settings-actions flex justify-center gap-3">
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
          <div key="ready" className={`${stageClass} comic-ready flex flex-col items-center gap-3 md:gap-6 w-full max-w-xl pb-2`}>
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
      </FitToScreen>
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
      className={`comic-mode-card anim-float-in relative text-display rounded-2xl md:rounded-3xl p-3 md:p-6 shadow-lg transition-transform ${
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
      className={`comic-back text-display text-sm px-4 py-2 rounded-full bg-white/70 hover:bg-white text-foreground shadow hover:scale-105 active:scale-95 transition-transform ${
        inline ? "" : "mt-3 md:mt-6"
      }`}
    >
      ← Volver
    </button>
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
  // The rules never scroll: on small screens each topic is split into pages.
  const { vw, vh } = useMobileMode();
  const perPage = vh < 600 ? 2 : vh < 760 ? 3 : vw < 768 ? 4 : 99;
  return (
    <div className="h-full p-2 md:p-4 flex flex-col items-center">
      <FitToScreen className="max-w-3xl">
      <div className="comic-rules glass-board rounded-3xl p-4 md:p-8 w-full">
        <h2 className="text-display text-2xl md:text-4xl mb-2 md:mb-4" style={{ color: "var(--primary)" }}>
          Cómo se juega
        </h2>

        <div className="flex flex-wrap gap-1 p-1 rounded-2xl bg-white/60 mb-3 md:mb-5">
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

        <RulesPager key={tab} perPage={perPage} columns={vh < 600 ? 2 : 1}>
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
        </RulesPager>

        <button
          onClick={onBack}
          className="mt-3 md:mt-6 text-display text-lg px-6 py-3 rounded-full bg-primary text-primary-foreground shadow hover:scale-105 transition-transform"
        >
          Volver
        </button>
      </div>
      </FitToScreen>
    </div>
  );
}

/** Shows the rule cards a few at a time, with ‹ › to turn the page. */
function RulesPager({
  children,
  perPage,
  columns,
}: {
  children: ReactNode;
  perPage: number;
  columns: 1 | 2;
}) {
  const cards = Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? Children.toArray(child.props.children)
      : [child],
  );
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(cards.length / perPage));
  const current = Math.min(page, pages - 1);
  return (
    <>
      <div
        className={`text-foreground/85 text-sm md:text-base leading-relaxed grid gap-2 md:gap-4 ${
          columns === 2 ? "grid-cols-2 items-start" : "grid-cols-1"
        }`}
      >
        {cards.slice(current * perPage, (current + 1) * perPage)}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-3 text-display text-sm">
          <button
            type="button"
            onClick={() => setPage(Math.max(0, current - 1))}
            disabled={current === 0}
            aria-label="Página anterior"
            className="text-display w-11 h-11 rounded-full bg-white/80 shadow disabled:opacity-40"
          >
            ‹
          </button>
          <span aria-live="polite">
            {current + 1} / {pages}
          </span>
          <button
            type="button"
            onClick={() => setPage(Math.min(pages - 1, current + 1))}
            disabled={current === pages - 1}
            aria-label="Página siguiente"
            className="text-display w-11 h-11 rounded-full bg-white/80 shadow disabled:opacity-40"
          >
            ›
          </button>
        </div>
      )}
    </>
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
