# Modo Online — Plan

Es una funcionalidad grande. La construyo en 4 bloques. Te aviso al terminar cada uno.

## 1. Backend (Lovable Cloud)
- Activar Lovable Cloud (auth + base de datos + realtime).
- Habilitar **email con activación** y **Google** como métodos de login.
- Tablas:
  - `profiles` (id, display_name, avatar_emoji, created_at) — auto-creada por trigger al registrarse.
  - `player_stats` (user_id, wins, losses, draws, games_played, total_score).
  - `matchmaking_queue` (user_id, mode, variant, created_at) — un jugador en cola por fila.
  - `online_games` (id, mode, variant, sunset_day, p1_id, p2_id, state JSONB, current_turn, winner, status, started_at).
  - `game_moves` (id, game_id, player, payload JSONB, created_at) — para realtime de jugadas.
- RLS en todas las tablas + tabla `user_roles` con `has_role()` (patrón seguro).

## 2. Auth UI
- Ruta `/login` con dos opciones: email+contraseña (con verificación por correo) y "Continuar con Google".
- Ruta `/reset-password` para el flujo de recuperación.
- En la pantalla de inicio: si no hay sesión, el botón "Online" lleva a `/login`. Si hay sesión, se ve el avatar + nombre + stats arriba a la derecha con menú de logout.

## 3. Setup Online + Matchmaking
- Al elegir **Online** (sustituye conceptualmente al actual stub), se entra en el flujo de selección **igual que Solo**, pero solo aparece **un selector de fruta** (la del jugador local) y **el escenario y tablero son personales** (no se comparten).
- El juego elige aleatoriamente el día de la semana en Sunset Rush (no lo pregunta).
- Botón "¡A licuar!" → inserta al jugador en `matchmaking_queue` con (mode, variant). Una server function busca a otro jugador con la misma `(mode, variant)`:
  - Si lo encuentra: borra ambos de la cola, crea `online_games` con estado inicial determinista (la semilla la elige el server, así ambos tableros empiezan igual), asigna p1/p2 al azar.
  - Si no: el jugador espera con UI "Buscando rival…" suscrito por **Realtime** a su fila. A los **30 s**, ofrece "Jugar contra CPU" o "Seguir esperando".

## 4. Partida online + Realtime
- Componente `OnlineGame` que monta el motor existente pero:
  - Las jugadas del jugador local se insertan en `game_moves` y aplican localmente con optimistic update.
  - Suscripción realtime a `game_moves` del juego: las jugadas del rival se aplican al recibirlas.
  - El estado autoritario (turno, ganador, fase) se reescribe en `online_games.state` por el jugador en turno tras cada movimiento (con `updated_at` y comprobación de turno en RLS).
  - Al terminar la partida, server fn cierra el juego y actualiza `player_stats` de ambos.
- Cosmético independiente por jugador: cada cliente usa su propio `boardSkin`, `scenario`, `previewStyle`. La fruta del rival viene del servidor.

## Aspectos técnicos
- Cliente Supabase del navegador para auth, queries y suscripciones realtime.
- `createServerFn` con `requireSupabaseAuth` para: matchmaking (`enqueueOrMatch`), enviar movimiento, finalizar partida, actualizar stats.
- Trigger SQL `handle_new_user()` para crear `profiles` + `player_stats` al registrarse.
- Tipado: extender `GameMode` y stages no es necesario; reusamos los actuales y añadimos un flag `online: boolean`.

## Lo que NO incluye este plan
- Chat dentro de la partida.
- Salas privadas / invitar a un amigo.
- Ranking global / leaderboards (los stats individuales sí se guardan).
- Reconexión avanzada si un jugador cierra la pestaña a mitad de partida (se marcará como abandono tras timeout).

¿Procedo?
