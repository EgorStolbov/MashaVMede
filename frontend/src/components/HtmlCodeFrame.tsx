import { useEffect, useMemo, useRef, useState } from "react";
import historyExercisesSrc from "../lib/HistoryExercises.js?raw";
import exerciseRuntimeCss from "../lib/exercise-runtime.css?raw";
import { withUploadBase } from "../lib/uploads";

const BASE_CSS = `
html, body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 8px;
  margin: 0;
  line-height: 1.6;
  color: #1a1a1a;
  overflow-x: hidden;
  overflow-wrap: break-word;
  word-wrap: break-word;
  -webkit-text-size-adjust: 100%;
  max-width: 100%;
  box-sizing: border-box;
  -webkit-user-select: none;
  -moz-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
::selection { background: transparent; }
input, textarea, select, [contenteditable="true"] {
  -webkit-user-select: text;
  -moz-user-select: text;
  user-select: text;
  -webkit-touch-callout: default;
}
input::selection, textarea::selection, [contenteditable="true"]::selection {
  background: #bfdbfe;
}
*, *::before, *::after { box-sizing: border-box; }
img, video, iframe, svg { max-width: 100%; height: auto; }
.tab-content-inner {
  max-width: 100%;
  min-width: 0;
  overflow-wrap: break-word;
  word-wrap: break-word;
}
.tab-content-inner h2,
.tab-content-inner h3,
.example-card .card-title {
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.example-card .card-title > span {
  min-width: 0;
  overflow-wrap: break-word;
}
/* Subtitles often use margin-left:auto in a flex row — force wrap on narrow screens */
.example-card .card-title > span[style*="margin-left"] {
  flex: 1 1 100%;
  margin-left: 0 !important;
}
.parasite-item .name,
.parasite-item .desc,
.system-item .loc-name,
.system-item .loc-parasite,
.definition-card,
.card-desc {
  overflow-wrap: anywhere;
  word-break: break-word;
}
@media (max-width: 700px) {
  .parasite-grid,
  .system-grid {
    grid-template-columns: 1fr !important;
  }
  .example-card .card-title {
    flex-direction: column;
    align-items: flex-start !important;
  }
}
.table-scroll {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  margin: 1em 0;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}
table {
  border-collapse: collapse;
  width: 100%;
  margin: 0;
  display: table;
  table-layout: fixed;
}
th, td {
  border: 1px solid #d1d5db;
  padding: 8px 12px;
  text-align: left;
  white-space: normal;
  overflow-wrap: break-word;
  word-wrap: break-word;
  vertical-align: top;
}
th { background: #f3f4f6; font-weight: 600; }
a { color: #2563eb; }
blockquote {
  border-left: 4px solid #6d28d9;
  margin: 1em 0;
  padding: 0.5em 1em;
  background: #f5f3ff;
  border-radius: 0 8px 8px 0;
}
code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
pre {
  background: #1e293b;
  color: #e2e8f0;
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
pre code { background: none; color: inherit; padding: 0; }
button, .task-btn, .test-btn {
  min-height: 44px;
  touch-action: manipulation;
}
@media (max-width: 600px) {
  body { padding: 4px; }
  th, td { padding: 6px 8px; font-size: 12px; }
}
`;

const COPY_PROTECT_SCRIPT = `
(function () {
  function isEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    return !!(el.closest && el.closest("input, textarea, select, [contenteditable='true']"));
  }
  function block(e) {
    if (isEditable(e.target)) return;
    e.preventDefault();
    return false;
  }
  ["copy", "cut", "contextmenu", "dragstart", "selectstart"].forEach(function (type) {
    document.addEventListener(type, block, true);
  });
  document.addEventListener("keydown", function (e) {
    if (isEditable(e.target)) return;
    var key = (e.key || "").toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    if (mod && (key === "c" || key === "x" || key === "a" || key === "s" || key === "u" || key === "p")) {
      e.preventDefault();
    }
    if (key === "f12" || (e.shiftKey && mod && (key === "i" || key === "j" || key === "c"))) {
      e.preventDefault();
    }
  }, true);
})();
`;

/** Forward modifier / PrintScreen state to parent — parent window does not receive keys while focus is in the iframe. */
const MODIFIER_FORWARD_SCRIPT = `
(function () {
  function send(e) {
    try {
      var key = (e.key || "").toLowerCase();
      var code = e.code || "";
      parent.postMessage({
        type: "mashavmede-shot-mods",
        metaKey: !!e.metaKey,
        ctrlKey: !!e.ctrlKey,
        shiftKey: !!e.shiftKey,
        altKey: !!e.altKey,
        printScreen: key === "printscreen" || code === "PrintScreen" || code === "Print"
      }, "*");
    } catch (err) {}
  }
  document.addEventListener("keydown", send, true);
  document.addEventListener("keyup", send, true);
  window.addEventListener("blur", function () {
    try {
      parent.postMessage({
        type: "mashavmede-shot-mods",
        metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, printScreen: false
      }, "*");
    } catch (err) {}
  });
})();
`;

const RESIZE_SCRIPT = `
(function () {
  function wrapTables() {
    try {
      document.querySelectorAll("table").forEach(function (table) {
        if (table.closest(".table-scroll")) return;
        var wrap = document.createElement("div");
        wrap.className = "table-scroll";
        table.parentNode.insertBefore(wrap, table);
        wrap.appendChild(table);
      });
    } catch (e) {}
  }
  function sendHeight() {
    try {
      var h = Math.max(
        document.body ? document.body.scrollHeight : 0,
        document.documentElement ? document.documentElement.scrollHeight : 0
      );
      if (h < 120) h = 120;
      parent.postMessage({ type: "pomogator-frame-height", height: h }, "*");
    } catch (e) {}
  }
  wrapTables();
  window.addEventListener("load", function () { wrapTables(); sendHeight(); });
  window.addEventListener("resize", sendHeight);
  document.addEventListener("click", function () { setTimeout(sendHeight, 50); });
  if (typeof ResizeObserver !== "undefined" && document.body) {
    new ResizeObserver(sendHeight).observe(document.body);
  }
  setTimeout(sendHeight, 50);
  setTimeout(sendHeight, 300);
  setTimeout(sendHeight, 1000);
  setTimeout(sendHeight, 2500);
})();
`;

function escapeForScript(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script");
}

/** Remove <script> from HTML; return inline script bodies (src= scripts dropped). */
function splitHtmlAndScripts(html: string): { html: string; scripts: string[] } {
  const scripts: string[] = [];
  const cleaned = (html || "").replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (_match, attrs: string, body: string) => {
      if (/\bsrc\s*=/i.test(attrs || "")) return "";
      const code = String(body || "").trim();
      if (code) scripts.push(code);
      return "";
    }
  );
  return { html: cleaned, scripts };
}

export function buildHtmlCodeSrcDoc(html: string, css: string, js: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const appBase = import.meta.env.BASE_URL || "/";
  const baseHref = `${origin}${appBase}`;

  // Migrated pages often keep the same IIFE in both html and js — running twice
  // double-toggles "Показать ответ". Prefer explicit js; else scripts from html.
  const { html: htmlWithoutScripts, scripts: scriptsFromHtml } = splitHtmlAndScripts(html || "");
  const effectiveJs = (js || "").trim() || scriptsFromHtml.join("\n\n");

  const needsExercises =
    /HistoryExercises\s*\./.test(effectiveJs) || /HistoryExercises\s*\./.test(htmlWithoutScripts);
  const safeHtml = withUploadBase(htmlWithoutScripts);
  const safeCss = withUploadBase(css || "");
  const safeJs = effectiveJs.replace(/(["'`])\/uploads\//g, `$1${appBase}uploads/`);

  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="${baseHref}">
<style>
${BASE_CSS}
${needsExercises ? exerciseRuntimeCss : ""}
${safeCss}
</style>
</head>
<body>
${safeHtml}
${needsExercises ? `<script>${escapeForScript(historyExercisesSrc)}\n<\/script>` : ""}
<script>
try {
${escapeForScript(safeJs)}
} catch (e) { console.error("[html-code]", e); }
<\/script>
<script>${COPY_PROTECT_SCRIPT}<\/script>
<script>${MODIFIER_FORWARD_SCRIPT}<\/script>
<script>${RESIZE_SCRIPT}<\/script>
</body>
</html>`;
}

interface HtmlCodeFrameProps {
  html?: string;
  css?: string;
  js?: string;
  minHeight?: number;
  title?: string;
}

export default function HtmlCodeFrame({
  html = "",
  css = "",
  js = "",
  minHeight = 400,
  title = "Содержимое",
}: HtmlCodeFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(minHeight);

  const srcDoc = useMemo(() => buildHtmlCodeSrcDoc(html, css, js), [html, css, js]);

  useEffect(() => {
    setHeight(minHeight);
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== "pomogator-frame-height") return;
      if (iframeRef.current && event.source !== iframeRef.current.contentWindow) return;
      const next = Number(data.height);
      if (Number.isFinite(next) && next > 0) {
        setHeight(Math.max(minHeight, Math.ceil(next) + 8));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [srcDoc, minHeight]);

  return (
    <iframe
      ref={iframeRef}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-modals allow-same-origin allow-forms allow-popups"
      style={{
        width: "100%",
        height,
        minHeight,
        border: "none",
        borderRadius: 8,
        display: "block",
        background: "#fff",
      }}
      title={title}
    />
  );
}
