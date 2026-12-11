import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...parts: Parameters<typeof clsx>) {
  return twMerge(clsx(parts));
}

export function Page({
  kicker,
  title,
  lede,
  actions,
  children,
}: {
  kicker: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl">
          <p className="text-xs font-medium tracking-wide text-cyan uppercase">{kicker}</p>
          <h1 className="font-display mt-1 text-3xl tracking-tight text-fg">{title}</h1>
          {lede ? <p className="mt-2 text-sm leading-relaxed text-muted">{lede}</p> : null}
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("card p-4", className)}>{children}</section>;
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "quiet" }) {
  const styles = {
    primary: "bg-primary text-primary-fg hover:opacity-90",
    ghost: "bg-surface-2 text-fg hover:opacity-90",
    danger: "bg-bad text-on-bad hover:opacity-90",
    quiet: "bg-transparent text-muted hover:bg-surface-2 hover:text-fg",
  }[variant];
  return (
    <button
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
        styles,
        className,
      )}
      {...props}
    />
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="mb-1 block text-xs font-medium text-muted">{children}</span>;
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl bg-surface-2 px-4 py-8 text-center">
      <p className="font-medium text-fg">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>
    </div>
  );
}

export function Meter({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-surface-2"
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(v * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="h-full rounded-full bg-primary" style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function Chip({
  active,
  children,
  onClick,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full px-3 text-sm",
        active ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted",
      )}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

type ConfirmReq = {
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
};

let pushConfirm: ((req: ConfirmReq) => void) | null = null;

export function confirmAction(opts: { title: string; body: string; confirmLabel?: string; danger?: boolean }) {
  return new Promise<boolean>((resolve) => {
    if (!pushConfirm) {
      resolve(false);
      return;
    }
    pushConfirm({ ...opts, resolve });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState<ConfirmReq | null>(null);
  const titleId = useId();
  useEffect(() => {
    pushConfirm = setReq;
    return () => {
      pushConfirm = null;
    };
  }, []);
  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        req.resolve(false);
        setReq(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req]);
  if (!req) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button className="absolute inset-0 bg-bg/70" aria-label="Dismiss" onClick={() => { req.resolve(false); setReq(null); }} />
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="card relative z-10 w-full max-w-md p-5 shadow-none" style={{ boxShadow: "var(--pop)" }}>
        <h2 id={titleId} className="font-display text-xl">{req.title}</h2>
        <p className="mt-2 text-sm text-muted">{req.body}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => { req.resolve(false); setReq(null); }}>Cancel</Button>
          <Button
            variant={req.danger ? "danger" : "primary"}
            onClick={() => { req.resolve(true); setReq(null); }}
          >
            {req.confirmLabel ?? "Confirm"}
          </Button>
        </div>
      </div>
    </div>
  );
}
