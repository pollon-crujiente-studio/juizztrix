import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface PlayerProfile {
  id: string;
  display_name: string;
  avatar_emoji: string;
}

export interface PlayerStats {
  wins: number;
  losses: number;
  draws: number;
  games_played: number;
  total_score: number;
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let settled = false;
    const finishLoading = () => {
      if (settled) return;
      settled = true;
      setLoading(false);
    };
    const fallback = window.setTimeout(finishLoading, 4000);
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      finishLoading();
    });
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
        setUser(data.session?.user ?? null);
      })
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(fallback);
        finishLoading();
      });
    return () => {
      window.clearTimeout(fallback);
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setStats(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const [{ data: p }, { data: st }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("player_stats").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      if (cancelled) return;
      if (p) setProfile(p as PlayerProfile);
      if (st) setStats(st as PlayerStats);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return { session, user, profile, stats, loading, signOut };
}