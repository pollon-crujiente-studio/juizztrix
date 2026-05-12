
-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_emoji TEXT NOT NULL DEFAULT '🍹',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are viewable by authenticated users"
  ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Player stats
CREATE TABLE public.player_stats (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  wins INT NOT NULL DEFAULT 0,
  losses INT NOT NULL DEFAULT 0,
  draws INT NOT NULL DEFAULT 0,
  games_played INT NOT NULL DEFAULT 0,
  total_score INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.player_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Stats viewable by authenticated"
  ON public.player_stats FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users update own stats"
  ON public.player_stats FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own stats"
  ON public.player_stats FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Matchmaking queue
CREATE TABLE public.matchmaking_queue (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  variant TEXT NOT NULL,
  fruit TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.matchmaking_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Queue viewable by authenticated"
  ON public.matchmaking_queue FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert own queue"
  ON public.matchmaking_queue FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own queue"
  ON public.matchmaking_queue FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX matchmaking_lookup ON public.matchmaking_queue (variant, created_at);

-- Online games
CREATE TABLE public.online_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant TEXT NOT NULL,
  sunset_day INT,
  p1_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  p2_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  p1_fruit TEXT NOT NULL,
  p2_fruit TEXT NOT NULL,
  p1_name TEXT NOT NULL,
  p2_name TEXT NOT NULL,
  state JSONB,
  status TEXT NOT NULL DEFAULT 'active',
  winner INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.online_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players can view their game"
  ON public.online_games FOR SELECT TO authenticated
  USING (auth.uid() = p1_id OR auth.uid() = p2_id);
CREATE POLICY "Players can update their game"
  ON public.online_games FOR UPDATE TO authenticated
  USING (auth.uid() = p1_id OR auth.uid() = p2_id);
CREATE POLICY "Authenticated can insert games"
  ON public.online_games FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = p1_id OR auth.uid() = p2_id);

-- Auto-create profile + stats on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_emoji)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_emoji', '🍹')
  );
  INSERT INTO public.player_stats (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER stats_updated BEFORE UPDATE ON public.player_stats
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER games_updated BEFORE UPDATE ON public.online_games
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Realtime
ALTER TABLE public.matchmaking_queue REPLICA IDENTITY FULL;
ALTER TABLE public.online_games REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.matchmaking_queue;
ALTER PUBLICATION supabase_realtime ADD TABLE public.online_games;
