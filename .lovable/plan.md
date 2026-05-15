# Mejoras al juego Online

## 1. Triaje del matchmaking (servidor)
- Quitar el filtro estricto `variant=eq` en `enterOnlineQueue`. Buscar candidatos de la misma variante primero; si no hay, ofrecer al cliente "ampliar búsqueda".
- Nuevo parámetro `allowAnyVariant: boolean` en `enterOnlineMatchmaking`. Cuando es true, busca cualquier variante (la del primer jugador en cola fija el modo de la partida).
- Algoritmo de selección por fruta (cuando hay varios candidatos):
  1. Diferente fruta y diferente color → match perfecto.
  2. Diferente fruta pero color similar → match con flag `colorWarn`.
  3. Misma fruta → match con flag `forceChange`, marcando aleatoriamente a uno de los dos como "debe cambiar".
- Añadir tabla de colores por fruta en el server para comparar.
- El registro de `online_games` incluye `match_warning` (jsonb) con `{ kind: "ok" | "color" | "same", forceChangeUserId? }`.

## 2. Selector de frutas sin bloqueos
- En `OptionsStage` cuando `isOnline`, no ocultar nada ni bloquear; el jugador puede elegir cualquier fruta (incluido coconut/dragon/rainbow).

## 3. Pantalla previa: "Buscando…" → "Sin rivales"
- Tras ~15s sin match, en lugar de saltar al CPU, mostrar primero:
  "No se encuentran jugadores con tu variante. ¿Buscar en cualquier variante?" → Sí / Seguir esperando / Jugar contra CPU.
- Si Sí, reintentar con `allowAnyVariant: true`.

## 4. Aviso de fruta similar / igual
- Cuando el server devuelve `colorWarn`, mostrar modal pre-partida:
  "Tu fruta es muy parecida a la del rival. ¿Quieres cambiar?" + selector de fruta. Botones: Cambiar / Continuar.
- Cuando devuelve `forceChange` y soy el elegido: modal "Ambos elegisteis la misma fruta. Debes cambiar para continuar" + selector (sin opción de cancelar).
- El otro jugador ve "Esperando a que el rival cambie su fruta…".
- Al confirmar cambio, hacer UPDATE en `online_games` (p1_fruit/p2_fruit + recrear estado inicial con la nueva fruta + limpiar `match_warning`).

## 5. Ver recetas del rival
- En la HUD online mostrar la receta actual y previews del rival junto a las mías (lectura del mismo `state.sharedHand` ya compartido).
- Realmente la cola es compartida; añadir una columna lateral "Próximas recetas" siempre visible.

## 6. Sombra de ficha del rival
- Sincronizar el `origin` (posición hover) del rival vía Realtime Presence en el canal `game-{id}`.
- Pintar en `BoardView` una preview semitransparente cuando `state.current === otroJugador` y existe `opponentOrigin`.

## 7. Anuncio inicial "Empieza X"
- Overlay full-screen sobre la partida durante 5s al cargar `state` por primera vez.
- 0–2s: "Empieza Jugador X" grande.
- 2–5s: cuenta atrás 3 → 2 → 1 con escala/fade.
- Bloquea interacción (`isMyTurn` deshabilitado durante el overlay).

## Archivos a tocar
- `src/lib/onlineMatch.server.ts`: triaje, cola sin filtro estricto, comparación de colores, `match_warning`.
- `src/lib/onlineMatch.functions.ts`: añadir `allowAnyVariant`, `changeFruit` server fn.
- `src/components/OnlineMatch.tsx`: nuevas fases (`offer-any`, `warn-color`, `force-change`, `intro-countdown`), HUD ampliado (recetas rival, sombra rival), Realtime Presence para `origin`.
- `src/components/Board.tsx`: prop opcional `opponentOrigin` y `opponentShape` para sombra.
- `src/routes/index.tsx`: en modo online no ocultar el selector de fruta.
- Migración DB: añadir columna `match_warning jsonb` a `online_games`.

## Nota técnica
La columna nueva requiere migración. Después se actualizan `types.ts` automáticamente. El cambio de fruta en pleno match recrea `state` (board vacío) sólo si todavía no se ha jugado ningún movimiento — caso garantizado porque ocurre antes del overlay inicial.
