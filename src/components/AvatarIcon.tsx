import type { Instrument } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const PATHS: Record<Instrument, string> = {
  voz: "M12 3a3 3 0 0 1 3 3v6a3 3 0 1 1-6 0V6a3 3 0 0 1 3-3Zm-6 9a6 6 0 0 0 12 0M12 18v3m-3 0h6",
  guitarra:
    "M15.5 3.5 20 8l-2 2-1-1-2 2 1 1-1.5 1.5-1-1-2.5 2.5a3 3 0 1 1-4-4l6-6a3 3 0 0 1 4.5-.5ZM8 16l-2.5 2.5",
  bajo: "M15.5 3.5 20 8l-2 2-1-1-2.5 2.5 1 1-1.5 1.5-1-1-2.5 2.5a3.2 3.2 0 1 1-4.3-4.3l7.3-7.3a3 3 0 0 1 4.5-.4Z",
  bateria:
    "M4 9a8 4 0 1 1 16 0v6a8 4 0 1 1-16 0V9Zm0 0a8 4 0 0 0 16 0M9 5 7 2m8 3 2-3",
  teclados:
    "M3 8h18v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8Zm3 0v6m3-6v6m3-6v6m3-6v6m3-6v6M3 8l1-3h16l1 3",
};

export function AvatarIcon({
  instrument,
  size = 40,
  className,
}: {
  instrument: Instrument;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        className,
      )}
      style={{
        width: size,
        height: size,
        background:
          "radial-gradient(circle at 35% 30%, var(--bg-elevated-2), var(--bg-elevated))",
        border: "1px solid var(--border-strong)",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--neon-amber)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ width: size * 0.56, height: size * 0.56 }}
      >
        <path d={PATHS[instrument]} />
      </svg>
    </div>
  );
}
