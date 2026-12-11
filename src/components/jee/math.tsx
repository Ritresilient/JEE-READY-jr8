import { useEffect, useMemo, useRef } from "react";
import katex from "katex";

export function Tex({ tex, display = false }: { tex: string; display?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      katex.render(tex, el, { throwOnError: false, displayMode: display, trust: false, strict: "ignore" });
    } catch {
      el.textContent = tex;
    }
  }, [tex, display]);
  return <span ref={ref} />;
}

type Part = { math: boolean; display: boolean; text: string };

function splitMath(input: string): Part[] {
  const parts: Part[] = [];
  let i = 0;
  while (i < input.length) {
    if (input.startsWith("$$", i)) {
      const end = input.indexOf("$$", i + 2);
      if (end === -1) break;
      parts.push({ math: true, display: true, text: input.slice(i + 2, end) });
      i = end + 2;
      continue;
    }
    if (input[i] === "$") {
      const end = input.indexOf("$", i + 1);
      if (end === -1) break;
      parts.push({ math: true, display: false, text: input.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    const next = input.indexOf("$", i);
    const stop = next === -1 ? input.length : next;
    parts.push({ math: false, display: false, text: input.slice(i, stop) });
    i = stop;
  }
  return parts;
}

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const parts = useMemo(() => splitMath(text), [text]);
  return (
    <div className={`text-sm leading-relaxed whitespace-pre-wrap ${className}`}>
      {parts.map((part, i) =>
        part.math ? <Tex key={i} tex={part.text} display={part.display} /> : <span key={i}>{part.text}</span>,
      )}
    </div>
  );
}
