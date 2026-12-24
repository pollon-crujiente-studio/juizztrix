import { SceneBackground } from "@/components/SceneBackground";
import FitToScreen from "@/components/FitToScreen";
import JuizzTrixLogo from "@/components/JuizzTrixLogo";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head:()=>({meta:[{title:"Nueva contraseña · JuizzTrix!"},{name:"description",content:"Recupera tu acceso a JuizzTrix."},{property:"og:title",content:"Nueva contraseña · JuizzTrix!"},{property:"og:description",content:"Recupera tu acceso a JuizzTrix."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}]}),
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Contraseña actualizada");
    navigate({ to: "/" });
  };

  return (
    <main className="lounge-auth select-none">
      <SceneBackground day={1} variant="real" phase="sunshine"/>
      <FitToScreen className="max-w-md">
      <form onSubmit={handleSubmit} className="w-full max-w-md glass-board rounded-3xl p-6 md:p-8 shadow-xl space-y-4">
        <h1 className="text-display text-2xl text-center" style={{ color: "var(--primary)" }}>Nueva contraseña</h1>
        <input
          type="password"
          placeholder="Nueva contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          className="w-full bg-white/80 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/50"
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full text-display text-lg py-3 rounded-2xl text-primary-foreground shadow-lg disabled:opacity-60"
          style={{ background: "var(--gradient-juice)" }}
        >
          {busy ? "..." : "Guardar"}
        </button>
      </form>
      </FitToScreen>
    </main>
  );
}