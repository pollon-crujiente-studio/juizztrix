import { SceneBackground } from "@/components/SceneBackground";
import FitToScreen from "@/components/FitToScreen";
import JuizzTrixLogo from "@/components/JuizzTrixLogo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => ({
    meta: [
      { title: "Iniciar sesión · JuizzTrix!" },
      { name: "description", content: "Inicia sesión para jugar online a JuizzTrix." },
      { property: "og:title", content: "Iniciar sesión · JuizzTrix!" },
      { property: "og:description", content: "Juega online con tu perfil de JuizzTrix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  const handleGoogle = async () => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("No se pudo iniciar sesión con Google");
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { display_name: displayName || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("¡Cuenta creada! Revisa tu correo para activarla.");
        setMode("signin");
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/" });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Te hemos enviado un enlace para reiniciar tu contraseña.");
        setMode("signin");
      }
    } catch (err: any) {
      toast.error(err?.message || "Error inesperado");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="lounge-auth select-none">
      <SceneBackground day={1} variant="real" phase="sunshine"/>
      <FitToScreen className="max-w-md">
      <div className="w-full max-w-md glass-board rounded-3xl p-6 md:p-8 shadow-xl">
        <div className="text-center mb-6">
          <JuizzTrixLogo className="w-full h-auto max-h-20 mb-2"/>
          <h1 className="text-display text-2xl md:text-3xl" style={{ color: "var(--primary)" }}>
            {mode === "signup" ? "Crea tu cuenta" : mode === "reset" ? "Recuperar contraseña" : "Inicia sesión"}
          </h1>
          <p className="text-display text-sm text-foreground/70 mt-1">
            Necesitas una cuenta para jugar Online.
          </p>
        </div>

        {mode !== "reset" && (
          <button
            onClick={handleGoogle}
            disabled={busy}
            className="w-full flex items-center justify-center gap-3 bg-white text-gray-800 rounded-2xl py-3 font-semibold shadow hover:scale-[1.02] active:scale-95 transition-transform disabled:opacity-60"
          >
            <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.2 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.1 29 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.1 29 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5 0 9.5-1.9 12.9-5l-6-4.9c-2 1.4-4.4 2.4-6.9 2.4-5.2 0-9.6-3.3-11.3-8l-6.6 5.1C9.5 39.5 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.6l6 4.9c-.4.4 6.7-4.9 6.7-14.5 0-1.2-.1-2.3-.4-3.5z"/></svg>
            Continuar con Google
          </button>
        )}

        {mode !== "reset" && (
          <div className="my-4 flex items-center gap-3 text-foreground/50 text-sm">
            <div className="flex-1 h-px bg-foreground/10" /> o <div className="flex-1 h-px bg-foreground/10" />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "signup" && (
            <input
              type="text"
              placeholder="Nombre de jugador"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={32}
              className="w-full bg-white/80 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/50"
            />
          )}
          <input
            type="email"
            placeholder="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full bg-white/80 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/50"
          />
          {mode !== "reset" && (
            <input
              type="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full bg-white/80 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/50"
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full text-display text-lg py-3 rounded-2xl text-primary-foreground shadow-lg hover:scale-[1.02] active:scale-95 transition-transform disabled:opacity-60"
            style={{ background: "var(--gradient-juice)" }}
          >
            {busy ? "..." : mode === "signup" ? "Crear cuenta" : mode === "reset" ? "Enviar enlace" : "Entrar"}
          </button>
        </form>

        <div className="mt-5 text-center text-display text-sm space-y-2">
          {mode === "signin" && (
            <>
              <button onClick={() => setMode("signup")} className="text-primary hover:underline block w-full">
                ¿No tienes cuenta? Crear una
              </button>
              <button onClick={() => setMode("reset")} className="text-foreground/60 hover:underline block w-full">
                ¿Olvidaste tu contraseña?
              </button>
            </>
          )}
          {mode === "signup" && (
            <button onClick={() => setMode("signin")} className="text-primary hover:underline">
              Ya tengo cuenta
            </button>
          )}
          {mode === "reset" && (
            <button onClick={() => setMode("signin")} className="text-primary hover:underline">
              Volver al login
            </button>
          )}
          <Link to="/" className="text-foreground/60 hover:underline block">
            ← Volver al menú
          </Link>
        </div>
      </div>
      </FitToScreen>
    </main>
  );
}