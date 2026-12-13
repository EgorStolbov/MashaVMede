import { useEffect, useRef } from "react";
import "../lib/HistoryExercises.js";

interface Props {
  html: string;
  scripts?: string[];
}

export default function InteractiveContent({ html, scripts }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    root.querySelectorAll("table").forEach((table) => {
      if (table.closest(".table-scroll")) return;
      const wrap = document.createElement("div");
      wrap.className = "table-scroll";
      table.parentNode?.insertBefore(wrap, table);
      wrap.appendChild(table);
    });

    if (!scripts?.length) return;

    const cleanup: (() => void)[] = [];
    scripts.forEach((scriptCode) => {
      const script = document.createElement("script");
      script.textContent = scriptCode;
      root.appendChild(script);
      cleanup.push(() => script.remove());
    });

    return () => cleanup.forEach((fn) => fn());
  }, [html, scripts]);

  return (
    <div
      ref={containerRef}
      className="course-content"
      dangerouslySetInnerHTML={{ __html: html }}
      style={{ lineHeight: 1.7 }}
    />
  );
}
