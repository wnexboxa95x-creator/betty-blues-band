import Image from "next/image";
import { cn } from "@/lib/utils";

const ASPECT_RATIO = 672 / 900; // logo.webp is 900x672

const WIDTHS = {
  xs: 84,
  sm: 110,
  md: 180,
  lg: 320,
};

export function LogoMark({ size = "md", className }: { size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const width = WIDTHS[size];
  const height = Math.round(width * ASPECT_RATIO);

  return (
    <Image
      src="/logo.webp"
      alt="Betty Blues"
      width={width}
      height={height}
      priority
      className={cn("h-auto", className)}
      style={{ width, maxWidth: "100%" }}
    />
  );
}
