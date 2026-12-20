# Architecture rules

- `src/routes/index.tsx` only holds the menu flow (splash, home, options, rules). Match screens live in `src/components/game/` (and `OnlineMatch`, `Tutorial`) and are loaded with `React.lazy`. Why: keeps the first load small and the route file readable.
- Board squares render through the memoized `BoardCell` in `src/components/Board.tsx` and take only primitive props. Why: moving the shadow must not re-render all 49 squares.
- CPU move search goes through `requestAIMove` (`src/game/aiClient.ts`), which runs `src/game/ai.worker.ts` and falls back to the main thread. Why: minimax freezes the screen on phones otherwise.
- Never tick a clock by writing to `GameState`. Sunset Rush time is written with `applyElapsed` (`src/game/sunsetClock.ts`) only on a move or timeout; `SunsetClock` repaints itself. Why: a ticking game state re-renders the whole match.
- Realtime "hover" broadcasts are throttled (`HOVER_SEND_MS`). Why: one message per pointer move floods the socket.
- Scenario backgrounds are compressed AVIF assets registered in `src/lib/scenarios.ts`; the menu warms them with `preloadScene` and `SceneBackground` requests only the visible phase at high priority, the rest after it. Why: loading every phase at once at match start left the screen black for seconds.
