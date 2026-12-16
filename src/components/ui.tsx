"use client";

import { cn } from "@/lib/utils";
import { useEffect } from "react";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer";
  const sizes = { sm: "px-3 py-1.5 text-sm", md: "px-4 py-2.5 text-sm" };
  const variants = {
    primary:
      "bg-[var(--neon-orange)] text-[#1a0d06] hover:bg-[var(--neon-amber)] shadow-[0_0_20px_-4px_rgba(233,84,31,0.6)]",
    secondary:
      "bg-[var(--bg-elevated-2)] text-[var(--text)] border border-[var(--border-strong)] hover:border-[var(--neon-orange)]",
    ghost: "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-elevated-2)]",
    danger: "bg-[var(--danger-dim)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-[#1a0d06]",
  };
  return <button className={cn(base, sizes[size], variants[variant], className)} {...props} />;
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--neon-orange)] transition-colors",
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--neon-orange)] transition-colors",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--neon-orange)] transition-colors resize-none",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
    >
      {children}
    </label>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "danger" | "amber";
}) {
  const tones = {
    neutral: "bg-[var(--bg-elevated-2)] text-[var(--text-muted)] border-[var(--border)]",
    success: "bg-[var(--success-dim)] text-[var(--success)] border-transparent",
    danger: "bg-[var(--danger-dim)] text-[var(--danger)] border-transparent",
    amber: "bg-[var(--rust-dim)] text-[var(--neon-amber)] border-[var(--rust)]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    // overflow-y-auto on the outer layer + min-h-full on the inner centering
    // wrapper (instead of centering the scrollable layer itself) is what
    // keeps a modal taller than the viewport reachable: with items-center
    // directly on the scrollable element, the content that overflows above
    // the fold has nowhere to scroll to and is permanently cut off.
    <div className="fixed inset-0 z-50 overflow-y-auto p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex min-h-full items-center justify-center">
        <div className="panel w-full max-w-md p-6 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl tracking-wide">{title}</h2>
            <button
              onClick={onClose}
              className="text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="panel flex flex-col items-center justify-center gap-2 border-dashed py-14 text-center text-[var(--text-muted)]">
      {children}
    </div>
  );
}
