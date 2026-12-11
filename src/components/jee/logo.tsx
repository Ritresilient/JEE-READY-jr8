import { useJee } from "@/lib/jee/store";

export function Logo({ variant = "full" }: { variant?: "full" | "mark" }) {
  const theme = useJee((s) => s.settings.theme);
  const dark = theme !== "light";
  const src =
    variant === "mark"
      ? dark
        ? "/brand/mark-dark.png"
        : "/brand/mark-light.png"
      : dark
        ? "/brand/wordmark-dark.png"
        : "/brand/wordmark-light.png";
  return (
    <img
      src={src}
      alt={variant === "mark" ? "" : "JEE : READY"}
      className={variant === "mark" ? "h-9 w-9 object-contain" : "h-10 w-auto max-w-[10.75rem] object-contain object-left"}
    />
  );
}
