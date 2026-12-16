"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAppData } from "@/lib/AppDataContext";
import { createClient } from "@/lib/supabase/client";
import { AvatarIcon } from "@/components/AvatarIcon";
import { LogoMark } from "@/components/LogoMark";
import { NotificationSetup } from "@/components/NotificationSetup";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { cn } from "@/lib/utils";

const NAV: Array<{ href: string; label: string; icon: string; adminOnly?: boolean }> = [
  { href: "/", label: "Resumen", icon: "home" },
  { href: "/calendario", label: "Calendario", icon: "calendar" },
  { href: "/mensajes", label: "Mensajes", icon: "chat" },
  { href: "/setlist", label: "Setlist", icon: "music" },
  { href: "/usuarios", label: "Músicos", icon: "users", adminOnly: true },
];

const ICONS: Record<string, string> = {
  home: "M4 11.5 12 4l8 7.5M6 10v9h12v-9",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4m8-4v4",
  chat: "M4 5h16v11H8l-4 4z",
  music: "M9 18V5l11-2v13M9 10l11-2M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm11-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  users: "M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0Zm-8 4a6 6 0 0 0-6 6h20a6 6 0 0 0-6-6",
};

function NavIcon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile } = useAppData();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Full navigation, same reasoning as the login page: let the cleared
    // session cookie settle before the next request hits the proxy.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  const items = NAV.filter((item) => !item.adminOnly || profile.app_role === "admin");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl">
      <ServiceWorkerRegister />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--bg-elevated)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--text)]"
      >
        Saltar al contenido
      </a>
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[var(--border)] px-5 py-6 md:flex">
        <Link href="/">
          <LogoMark size="sm" />
        </Link>

        <nav className="mt-10 flex flex-1 flex-col gap-1">
          {items.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--rust-dim)] text-[var(--neon-amber)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated-2)] hover:text-[var(--text)]",
                )}
              >
                <NavIcon name={item.icon} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <NotificationSetup />

        <div className="flex items-center gap-3 border-t border-[var(--border)] pt-4">
          <AvatarIcon instrument={profile.instrument} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile.full_name}</p>
            <p className="truncate text-xs text-[var(--text-faint)]">{profile.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="cursor-pointer rounded-lg p-2 text-[var(--text-faint)] hover:bg-[var(--bg-elevated-2)] hover:text-[var(--danger)]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/">
          <LogoMark size="xs" />
        </Link>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="cursor-pointer rounded-lg p-2 text-[var(--text)]"
          aria-label="Menú"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="h-6 w-6">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-[var(--bg)] pt-28 md:hidden">
          <nav className="flex flex-col gap-1 p-4">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-3 text-base font-medium",
                  pathname === item.href
                    ? "bg-[var(--rust-dim)] text-[var(--neon-amber)]"
                    : "text-[var(--text-muted)]",
                )}
              >
                <NavIcon name={item.icon} />
                {item.label}
              </Link>
            ))}
            <div className="mt-4 border-t border-[var(--border)] pt-4">
              <NotificationSetup />
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-left text-base font-medium text-[var(--danger)]"
            >
              Cerrar sesión
            </button>
          </nav>
        </div>
      )}

      <main id="main-content" className="min-w-0 flex-1 px-4 pt-28 pb-16 md:px-10 md:pt-10">
        {children}
      </main>
    </div>
  );
}
