-- Online security: the server and the database are the only writers of matches,
-- queue and statistics. Players can only read their own rows.

ALTER TABLE public.online_games
  ADD COLUMN stats_applied_at TIMESTAMPTZ,
  ADD COLUMN state_version INT NOT NULL DEFAULT 0,
  ADD COLUMN turn_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN last_move_id TEXT,
  ADD COLUMN init_token UUID,
  ADD COLUMN init_expires_at TIMESTAMPTZ;

-- Matches from before this change: finished ones already counted, and an open
-- one is never left waiting on a colour warning it had already passed.
UPDATE public.online_games SET stats_applied_at = updated_at WHERE status = 'finished';
UPDATE public.online_games SET match_warning = '{"kind":"ok"}'::jsonb
  WHERE status = 'active' AND match_warning->>'kind' IS DISTINCT FROM 'ok';

ALTER TABLE public.online_games ADD CONSTRAINT online_games_status_check
  CHECK (status IN ('initializing', 'pending_fruit', 'active', 'finished'));

CREATE INDEX online_games_p1_open_idx ON public.online_games (p1_id)
  WHERE status IN ('initializing', 'pending_fruit', 'active');
CREATE INDEX online_games_p2_open_idx ON public.online_games (p2_id)
  WHERE status IN ('initializing', 'pending_fruit', 'active');

-- Presence lives apart and outside Realtime: a heartbeat neither changes the
-- match version nor sends the whole board to both players.
CREATE TABLE public.online_game_presence (
  game_id UUID NOT NULL REFERENCES public.online_games(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, user_id)
);
REVOKE ALL ON public.online_game_presence FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.online_game_presence TO service_role;
ALTER TABLE public.online_game_presence ENABLE ROW LEVEL SECURITY;
INSERT INTO public.online_game_presence (game_id, user_id)
  SELECT id, p1_id FROM public.online_games WHERE status IN ('active', 'pending_fruit')
  UNION
  SELECT id, p2_id FROM public.online_games WHERE status IN ('active', 'pending_fruit');

-- Read-only for players.
DROP POLICY IF EXISTS "Players can update their game" ON public.online_games;
DROP POLICY IF EXISTS "Authenticated can insert games" ON public.online_games;
DROP POLICY IF EXISTS "Users update own stats" ON public.player_stats;
DROP POLICY IF EXISTS "Users insert own stats" ON public.player_stats;
DROP POLICY IF EXISTS "Users insert own queue" ON public.matchmaking_queue;
DROP POLICY IF EXISTS "Users delete own queue" ON public.matchmaking_queue;
REVOKE ALL ON public.online_games, public.player_stats, public.matchmaking_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.online_games, public.player_stats, public.matchmaking_queue TO authenticated;
GRANT ALL ON public.online_games, public.player_stats, public.matchmaking_queue TO service_role;

-- Identity never changes; fruits only while the match is resolving a clash.
-- The version moves only when the match itself changes.
CREATE OR REPLACE FUNCTION public.protect_online_game_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.p1_id IS DISTINCT FROM OLD.p1_id OR NEW.p2_id IS DISTINCT FROM OLD.p2_id
     OR NEW.p1_name IS DISTINCT FROM OLD.p1_name OR NEW.p2_name IS DISTINCT FROM OLD.p2_name
     OR NEW.variant IS DISTINCT FROM OLD.variant OR NEW.sunset_day IS DISTINCT FROM OLD.sunset_day
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Identity columns on online_games are read-only';
  END IF;
  IF OLD.status <> 'pending_fruit'
     AND (NEW.p1_fruit IS DISTINCT FROM OLD.p1_fruit OR NEW.p2_fruit IS DISTINCT FROM OLD.p2_fruit) THEN
    RAISE EXCEPTION 'Fruits can only change while the match is pending';
  END IF;
  IF OLD.status = 'finished' AND (NEW.status <> 'finished' OR NEW.winner IS DISTINCT FROM OLD.winner) THEN
    RAISE EXCEPTION 'A finished match cannot be reopened';
  END IF;
  NEW.state_version := OLD.state_version + CASE WHEN
    NEW.state IS DISTINCT FROM OLD.state OR NEW.status IS DISTINCT FROM OLD.status
    OR NEW.winner IS DISTINCT FROM OLD.winner OR NEW.match_warning IS DISTINCT FROM OLD.match_warning
    OR NEW.p1_fruit IS DISTINCT FROM OLD.p1_fruit OR NEW.p2_fruit IS DISTINCT FROM OLD.p2_fruit
    THEN 1 ELSE 0 END;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- One open match per player, whoever creates it. The per-player locks are taken
-- in a fixed order, so two routes cannot pass the check together or deadlock.
CREATE FUNCTION public.enforce_single_active_online_game()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status NOT IN ('initializing', 'pending_fruit', 'active') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('initializing', 'pending_fruit', 'active') THEN RETURN NEW; END IF;
  END IF;
  IF NEW.p1_id = NEW.p2_id THEN RAISE EXCEPTION 'A match needs two different players'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('online-player:' || LEAST(NEW.p1_id, NEW.p2_id)::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('online-player:' || GREATEST(NEW.p1_id, NEW.p2_id)::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.online_games g
    WHERE g.id <> NEW.id AND g.status IN ('initializing', 'pending_fruit', 'active')
      AND (g.p1_id IN (NEW.p1_id, NEW.p2_id) OR g.p2_id IN (NEW.p1_id, NEW.p2_id))
  ) THEN
    RAISE EXCEPTION 'Player already has an open match' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER enforce_single_active_online_game_trg
  BEFORE INSERT OR UPDATE OF status ON public.online_games
  FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_online_game();

-- What the app may see of a match (the setup token stays in the server).
CREATE FUNCTION public.online_game_json(g public.online_games)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT to_jsonb(g) - 'init_token' - 'init_expires_at';
$$;

CREATE FUNCTION public.matchmake_online_player(
  p_user_id uuid, p_mode text, p_fruit text, p_display_name text,
  p_allow_any boolean, p_similar_fruits text[]
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  g public.online_games;
  opp public.matchmaking_queue;
  v_mode text;
  v_warning jsonb;
  v_first boolean := random() < 0.5;
  v_token uuid := gen_random_uuid();
  v_waiting int;
BEGIN
  PERFORM pg_advisory_xact_lock(7203115540021);  -- shared with leave_online_queue

  DELETE FROM public.online_games
    WHERE status = 'initializing' AND state IS NULL AND init_expires_at < now();
  DELETE FROM public.matchmaking_queue WHERE created_at < now() - interval '5 minutes';

  SELECT * INTO g FROM public.online_games
    WHERE status IN ('initializing', 'pending_fruit', 'active') AND (p1_id = p_user_id OR p2_id = p_user_id)
    ORDER BY created_at DESC LIMIT 1;
  IF FOUND AND g.status <> 'initializing' THEN
    DELETE FROM public.matchmaking_queue WHERE user_id = p_user_id;
    RETURN jsonb_build_object('status', 'matched', 'needs_init', false, 'game', public.online_game_json(g));
  END IF;

  IF g.id IS NULL THEN
    SELECT q.* INTO opp FROM public.matchmaking_queue q
      WHERE q.user_id <> p_user_id
        AND q.created_at >= now() - interval '90 seconds'
        AND (p_allow_any OR q.variant = p_mode)
        AND NOT EXISTS (
          SELECT 1 FROM public.online_games o
          WHERE o.status IN ('initializing', 'pending_fruit', 'active')
            AND (o.p1_id = q.user_id OR o.p2_id = q.user_id))
      ORDER BY CASE WHEN q.fruit = p_fruit THEN 2 WHEN q.fruit = ANY (p_similar_fruits) THEN 1 ELSE 0 END,
               q.created_at
      LIMIT 1;

    IF FOUND THEN
      DELETE FROM public.matchmaking_queue WHERE user_id IN (p_user_id, opp.user_id);
      v_mode := CASE WHEN p_allow_any THEN opp.mode ELSE p_mode END;
      v_warning := CASE
        WHEN opp.fruit = p_fruit THEN jsonb_build_object('kind', 'same', 'forceChangeUserId',
          CASE WHEN random() < 0.5 THEN p_user_id ELSE opp.user_id END)
        WHEN opp.fruit = ANY (p_similar_fruits) THEN '{"kind":"color","similarity":1}'::jsonb
        ELSE '{"kind":"ok"}'::jsonb END;
      INSERT INTO public.online_games
        (variant, sunset_day, p1_id, p2_id, p1_fruit, p2_fruit, p1_name, p2_name,
         state, status, match_warning, init_token, init_expires_at)
      VALUES (
        v_mode, CASE WHEN v_mode = 'sunset' THEN 1 + floor(random() * 7)::int END,
        CASE WHEN v_first THEN p_user_id ELSE opp.user_id END,
        CASE WHEN v_first THEN opp.user_id ELSE p_user_id END,
        CASE WHEN v_first THEN p_fruit ELSE opp.fruit END,
        CASE WHEN v_first THEN opp.fruit ELSE p_fruit END,
        CASE WHEN v_first THEN p_display_name ELSE opp.display_name END,
        CASE WHEN v_first THEN opp.display_name ELSE p_display_name END,
        NULL, 'initializing', v_warning, v_token, now() + interval '2 minutes')
      RETURNING * INTO g;
      RETURN jsonb_build_object('status', 'matched', 'needs_init', true,
        'init_token', v_token, 'game', public.online_game_json(g));
    END IF;

    INSERT INTO public.matchmaking_queue (user_id, mode, variant, fruit, display_name, created_at)
      VALUES (p_user_id, p_mode, p_mode, p_fruit, p_display_name, now())
      ON CONFLICT (user_id) DO UPDATE SET mode = EXCLUDED.mode, variant = EXCLUDED.variant,
        fruit = EXCLUDED.fruit, display_name = EXCLUDED.display_name, created_at = EXCLUDED.created_at;
  END IF;

  -- Still waiting: no rival yet, or the rival's request is preparing the match.
  SELECT count(*) INTO v_waiting FROM public.matchmaking_queue
    WHERE variant = p_mode AND created_at >= now() - interval '90 seconds';
  RETURN jsonb_build_object('status', 'queued', 'waiting_players', v_waiting);
END;
$$;

CREATE FUNCTION public.leave_online_queue(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.online_games;
BEGIN
  PERFORM pg_advisory_xact_lock(7203115540021);
  DELETE FROM public.matchmaking_queue WHERE user_id = p_user_id;
  SELECT * INTO g FROM public.online_games
    WHERE status IN ('initializing', 'pending_fruit', 'active') AND (p1_id = p_user_id OR p2_id = p_user_id)
    ORDER BY created_at DESC LIMIT 1;
  RETURN jsonb_build_object('game', CASE WHEN g.id IS NULL THEN NULL ELSE public.online_game_json(g) END);
END;
$$;

-- Turn clocks start five seconds later, when the opening countdown ends.
CREATE FUNCTION public.initialize_online_game(p_game_id uuid, p_init_token uuid, p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.online_games;
BEGIN
  UPDATE public.online_games SET
    state = p_state,
    status = CASE WHEN match_warning->>'kind' = 'ok' THEN 'active' ELSE 'pending_fruit' END,
    turn_started_at = now() + interval '5 seconds', init_token = NULL, init_expires_at = NULL
  WHERE id = p_game_id AND status = 'initializing' AND state IS NULL AND init_token = p_init_token
    AND jsonb_typeof(p_state) = 'object'
  RETURNING * INTO g;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.online_game_presence (game_id, user_id) VALUES (g.id, g.p1_id), (g.id, g.p2_id)
    ON CONFLICT (game_id, user_id) DO UPDATE SET last_seen_at = now();
  RETURN public.online_game_json(g);
END;
$$;

-- A match plus the time spent in this turn, both read with the database clock.
CREATE FUNCTION public.read_online_game(p_game_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('game', public.online_game_json(g),
    'elapsed_ms', GREATEST(0, floor(extract(epoch FROM (now() - g.turn_started_at)) * 1000))::bigint)
  FROM public.online_games g WHERE g.id = p_game_id;
$$;

-- Fruit change and colour acceptance. NULL means somebody else changed the match first.
CREATE FUNCTION public.resolve_online_fruit(
  p_game_id uuid, p_user_id uuid, p_expected_version int, p_expected_kind text,
  p_fruit text, p_state jsonb, p_warning jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.online_games;
BEGIN
  UPDATE public.online_games SET
    p1_fruit = CASE WHEN p_fruit IS NOT NULL AND p1_id = p_user_id THEN p_fruit ELSE p1_fruit END,
    p2_fruit = CASE WHEN p_fruit IS NOT NULL AND p2_id = p_user_id THEN p_fruit ELSE p2_fruit END,
    state = COALESCE(p_state, state), match_warning = p_warning,
    status = CASE WHEN p_warning->>'kind' = 'ok' THEN 'active' ELSE 'pending_fruit' END,
    turn_started_at = now() + interval '5 seconds'
  WHERE id = p_game_id AND p_user_id IN (p1_id, p2_id) AND status = 'pending_fruit'
    AND state_version = p_expected_version AND match_warning->>'kind' = p_expected_kind
    AND (p_expected_kind <> 'same' OR match_warning->>'forceChangeUserId' = p_user_id::text)
  RETURNING * INTO g;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN public.online_game_json(g);
END;
$$;

CREATE FUNCTION public.save_online_move(
  p_game_id uuid, p_player_id uuid, p_expected_version int, p_move_id text, p_state jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.online_games;
BEGIN
  UPDATE public.online_games SET state = p_state, last_move_id = p_move_id, turn_started_at = now()
  WHERE id = p_game_id AND status = 'active' AND state_version = p_expected_version
    AND CASE state->>'current' WHEN '1' THEN p1_id WHEN '2' THEN p2_id END = p_player_id
  RETURNING * INTO g;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.online_game_presence SET last_seen_at = now()
    WHERE game_id = p_game_id AND user_id = p_player_id;
  RETURN public.online_game_json(g);
END;
$$;

-- Internal: closes a match whose row the caller holds locked, and counts it once.
CREATE FUNCTION public.apply_online_result(p_game_id uuid, p_winner int, p_state jsonb, p_move_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.online_games;
BEGIN
  UPDATE public.online_games SET status = 'finished', winner = p_winner, state = p_state,
    last_move_id = COALESCE(p_move_id, last_move_id), stats_applied_at = now()
  WHERE id = p_game_id AND status IN ('active', 'pending_fruit') AND stats_applied_at IS NULL
  RETURNING * INTO g;
  IF NOT FOUND THEN RAISE EXCEPTION 'Match cannot be closed'; END IF;
  -- Ordered by player, so two closings sharing players cannot deadlock.
  INSERT INTO public.player_stats AS s (user_id, wins, losses, draws, games_played, total_score)
    SELECT r.user_id, (p_winner IS NOT DISTINCT FROM r.player)::int,
      (p_winner IS NOT NULL AND p_winner <> r.player)::int, (p_winner IS NULL)::int, 1,
      (p_state->'players'->(r.player::text)->>'score')::int
    FROM (VALUES (g.p1_id, 1), (g.p2_id, 2)) AS r(user_id, player)
    ORDER BY r.user_id
  ON CONFLICT (user_id) DO UPDATE SET
    wins = s.wins + EXCLUDED.wins, losses = s.losses + EXCLUDED.losses, draws = s.draws + EXCLUDED.draws,
    games_played = s.games_played + 1, total_score = s.total_score + EXCLUDED.total_score;
  RETURN public.online_game_json(g);
END;
$$;

CREATE FUNCTION public.finish_online_game(
  p_game_id uuid, p_winner int, p_is_draw boolean, p_state jsonb,
  p_p1_score int, p_p2_score int, p_last_move_id text, p_expected_version int
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.online_games;
BEGIN
  SELECT * INTO g FROM public.online_games WHERE id = p_game_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
  IF g.status = 'finished' OR g.stats_applied_at IS NOT NULL THEN
    RETURN jsonb_build_object('applied', false, 'game', public.online_game_json(g));
  END IF;
  IF g.status NOT IN ('active', 'pending_fruit') THEN RAISE EXCEPTION 'Match is not open'; END IF;
  IF p_expected_version IS DISTINCT FROM g.state_version THEN
    RETURN jsonb_build_object('applied', false, 'stale', true, 'game', public.online_game_json(g));
  END IF;
  IF p_is_draw IS NULL
     OR (p_is_draw AND (p_winner IS NOT NULL OR p_state->>'winner' IS NOT NULL
         OR p_state->>'isDraw' IS DISTINCT FROM 'true'))
     OR (NOT p_is_draw AND (p_winner IS NULL OR p_winner NOT IN (1, 2)
         OR (p_state->>'winner')::int IS DISTINCT FROM p_winner)) THEN
    RAISE EXCEPTION 'Inconsistent match result';
  END IF;
  IF p_p1_score IS NULL OR p_p2_score IS NULL OR p_p1_score < 0 OR p_p2_score < 0
     OR (p_state->'players'->'1'->>'score')::int IS DISTINCT FROM p_p1_score
     OR (p_state->'players'->'2'->>'score')::int IS DISTINCT FROM p_p2_score THEN
    RAISE EXCEPTION 'Inconsistent match score';
  END IF;
  RETURN jsonb_build_object('applied', true,
    'game', public.apply_online_result(p_game_id, p_winner, p_state, p_last_move_id));
END;
$$;

CREATE FUNCTION public.heartbeat_online_game(p_game_id uuid, p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_result jsonb;
BEGIN
  INSERT INTO public.online_game_presence (game_id, user_id, last_seen_at)
    SELECT id, p_user_id, now() FROM public.online_games
    WHERE id = p_game_id AND p_user_id IN (p1_id, p2_id) AND status IN ('pending_fruit', 'active')
  ON CONFLICT (game_id, user_id) DO UPDATE SET last_seen_at = now();
  SELECT jsonb_build_object('version', state_version,
      'elapsed_ms', floor(extract(epoch FROM (now() - turn_started_at)) * 1000)::bigint)
    INTO v_result FROM public.online_games
    WHERE id = p_game_id AND p_user_id IN (p1_id, p2_id);
  RETURN v_result;
END;
$$;

-- The two-minute grace is fixed here: no caller can shorten it. The rival's
-- presence is read under lock, so a heartbeat that arrives first always counts.
CREATE FUNCTION public.claim_opponent_disconnect(p_game_id uuid, p_claimer_id uuid, p_expected_version int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  c_grace constant interval := interval '120 seconds';
  g public.online_games;
  v_winner int;
  v_seen timestamptz;
  v_left interval;
BEGIN
  SELECT * INTO g FROM public.online_games WHERE id = p_game_id FOR UPDATE;
  IF NOT FOUND OR p_claimer_id NOT IN (g.p1_id, g.p2_id) THEN RAISE EXCEPTION 'Not a player of this match'; END IF;
  IF g.status = 'finished' OR g.stats_applied_at IS NOT NULL THEN
    RETURN jsonb_build_object('applied', false, 'game', public.online_game_json(g));
  END IF;
  IF g.status NOT IN ('active', 'pending_fruit') THEN RAISE EXCEPTION 'Match is not open'; END IF;
  IF p_expected_version IS DISTINCT FROM g.state_version THEN
    RETURN jsonb_build_object('applied', false, 'stale', true, 'game', public.online_game_json(g));
  END IF;
  v_winner := CASE WHEN p_claimer_id = g.p1_id THEN 1 ELSE 2 END;
  SELECT last_seen_at INTO v_seen FROM public.online_game_presence
    WHERE game_id = g.id AND user_id = CASE WHEN v_winner = 1 THEN g.p2_id ELSE g.p1_id END
    FOR UPDATE;
  v_left := COALESCE(v_seen, g.created_at) + c_grace - clock_timestamp();
  IF v_left > interval '0' THEN
    RETURN jsonb_build_object('applied', false, 'reason', 'opponent_alive',
      'remaining_ms', ceil(extract(epoch FROM v_left) * 1000)::bigint, 'game', public.online_game_json(g));
  END IF;
  RETURN jsonb_build_object('applied', true, 'game', public.apply_online_result(g.id, v_winner,
    (g.state - 'onlineMove') || jsonb_build_object('winner', v_winner, 'message', 'Rival desconectado'), NULL));
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.protect_online_game_identity(), public.enforce_single_active_online_game(),
  public.online_game_json(public.online_games), public.apply_online_result(uuid, int, jsonb, text),
  public.matchmake_online_player(uuid, text, text, text, boolean, text[]), public.leave_online_queue(uuid),
  public.initialize_online_game(uuid, uuid, jsonb), public.read_online_game(uuid),
  public.resolve_online_fruit(uuid, uuid, int, text, text, jsonb, jsonb),
  public.save_online_move(uuid, uuid, int, text, jsonb),
  public.finish_online_game(uuid, int, boolean, jsonb, int, int, text, int),
  public.heartbeat_online_game(uuid, uuid), public.claim_opponent_disconnect(uuid, uuid, int)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.matchmake_online_player(uuid, text, text, text, boolean, text[]), public.leave_online_queue(uuid),
  public.initialize_online_game(uuid, uuid, jsonb), public.read_online_game(uuid),
  public.resolve_online_fruit(uuid, uuid, int, text, text, jsonb, jsonb),
  public.save_online_move(uuid, uuid, int, text, jsonb),
  public.finish_online_game(uuid, int, boolean, jsonb, int, int, text, int),
  public.heartbeat_online_game(uuid, uuid), public.claim_opponent_disconnect(uuid, uuid, int)
TO service_role;
