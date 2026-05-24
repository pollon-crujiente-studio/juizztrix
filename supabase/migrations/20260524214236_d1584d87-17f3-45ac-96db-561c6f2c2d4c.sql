-- Restrict matchmaking queue reads to the owner
DROP POLICY IF EXISTS "Queue viewable by authenticated" ON public.matchmaking_queue;
CREATE POLICY "Users view own queue row"
  ON public.matchmaking_queue
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Restrict player stats reads to the owner
DROP POLICY IF EXISTS "Stats viewable by authenticated" ON public.player_stats;
CREATE POLICY "Users view own stats"
  ON public.player_stats
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Protect identity columns on online_games from being rewritten by either player
CREATE OR REPLACE FUNCTION public.protect_online_game_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.p1_id IS DISTINCT FROM OLD.p1_id
     OR NEW.p2_id IS DISTINCT FROM OLD.p2_id
     OR NEW.p1_name IS DISTINCT FROM OLD.p1_name
     OR NEW.p2_name IS DISTINCT FROM OLD.p2_name
     OR NEW.p1_fruit IS DISTINCT FROM OLD.p1_fruit
     OR NEW.p2_fruit IS DISTINCT FROM OLD.p2_fruit
     OR NEW.variant IS DISTINCT FROM OLD.variant
     OR NEW.sunset_day IS DISTINCT FROM OLD.sunset_day
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    IF current_setting('request.jwt.claim.role', true) <> 'service_role' THEN
      RAISE EXCEPTION 'Identity columns on online_games are read-only for players';
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_online_game_identity_trg ON public.online_games;
CREATE TRIGGER protect_online_game_identity_trg
  BEFORE UPDATE ON public.online_games
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_online_game_identity();

-- Realtime channel authorization
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own realtime topics" ON realtime.messages;
CREATE POLICY "Users read own realtime topics"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    realtime.topic() = ('mm-' || auth.uid()::text)
    OR EXISTS (
      SELECT 1 FROM public.online_games og
      WHERE realtime.topic() = ('game-' || og.id::text)
        AND (og.p1_id = auth.uid() OR og.p2_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users write own realtime topics" ON realtime.messages;
CREATE POLICY "Users write own realtime topics"
  ON realtime.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    realtime.topic() = ('mm-' || auth.uid()::text)
    OR EXISTS (
      SELECT 1 FROM public.online_games og
      WHERE realtime.topic() = ('game-' || og.id::text)
        AND (og.p1_id = auth.uid() OR og.p2_id = auth.uid())
    )
  );