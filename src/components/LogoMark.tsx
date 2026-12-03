import { cn } from "@/lib/utils";

export function LogoMark({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const sizes = {
    sm: "text-xl",
    md: "text-3xl",
    lg: "text-6xl md:text-7xl",
  };

  return (
    <div className={cn("font-display leading-none", sizes[size], className)}>
      <span className="text-neon">Betty</span>
      <span className="block text-neon-orange" style={{ color: "var(--neon-orange)" }}>
        Blues
      </span>
    </div>
  );
}
