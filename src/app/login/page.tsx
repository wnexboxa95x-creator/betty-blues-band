"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Input, Label } from "@/components/ui";
import { LogoMark } from "@/components/LogoMark";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError("Email o contraseña incorrectos.");
      return;
    }
    // A full navigation (not router.push) so the browser re-sends the
    // just-written session cookie with the next request — router.push()
    // fires its RSC fetch before that cookie write has settled, so the
    // proxy still sees no session and bounces back to /login.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/";
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <div
        className="pointer-events-none fixed inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse 700px 400px at 50% 0%, rgba(233,84,31,0.12), transparent 70%)",
        }}
      />
      <div className="relative mb-10 text-center">
        <LogoMark size="lg" />
      </div>

      <form onSubmit={handleSubmit} className="panel-rust relative w-full max-w-sm space-y-4 p-7">
        <div>
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com"
          />
        </div>
        <div>
          <Label htmlFor="login-password">Contraseña</Label>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        {error && (
          <p role="alert" aria-live="polite" className="text-sm text-[var(--danger)]">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Entrando…" : "Entrar"}
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--text-faint)]">
          ¿No tienes cuenta? Pídesela al admin de la banda.
        </p>
      </form>
    </div>
  );
}
