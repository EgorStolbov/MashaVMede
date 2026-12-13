import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const AUTH_PATHS = [
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
];
const MSG_TYPE = "mashavmede-shot-mods";

function isAuthPath(pathname: string) {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "") || "";
  let path = pathname;
  if (base && path.startsWith(base)) {
    path = path.slice(base.length) || "/";
  }
  return AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

function isPrintScreen(e: KeyboardEvent) {
  const key = (e.key || "").toLowerCase();
  const code = e.code || "";
  return key === "printscreen" || code === "PrintScreen" || code === "Print";
}

type ModState = {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  printScreen: boolean;
};

function modsFromFlags(e: {
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  printScreen?: boolean;
}): ModState {
  return {
    metaKey: !!e.metaKey,
    ctrlKey: !!e.ctrlKey,
    shiftKey: !!e.shiftKey,
    altKey: !!e.altKey,
    printScreen: !!e.printScreen,
  };
}

function anyMod(m: ModState) {
  return m.metaKey || m.ctrlKey || m.shiftKey || m.altKey || m.printScreen;
}

/**
 * Course HTML runs inside same-origin iframes. While focus is there, the parent
 * page does not receive keydown — so we forward mods via postMessage and also
 * wire iframe documents from the parent when possible.
 */
export default function ScreenshotProtection() {
  const location = useLocation();
  const disabled = isAuthPath(location.pathname);
  const [blanked, setBlanked] = useState(false);

  useEffect(() => {
    if (disabled) {
      document.documentElement.classList.remove("screenshot-blanked");
      setBlanked(false);
      return;
    }

    let state: ModState = {
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      printScreen: false,
    };
    let printLatch = false;

    const apply = () => {
      const on = anyMod(state) || printLatch;
      if (on) {
        document.documentElement.classList.add("screenshot-blanked");
        setBlanked(true);
      } else {
        document.documentElement.classList.remove("screenshot-blanked");
        setBlanked(false);
      }
    };

    const setState = (next: ModState, latchPrint = false) => {
      state = next;
      if (latchPrint || next.printScreen) printLatch = true;
      apply();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isPrintScreen(e)) {
        printLatch = true;
        setState(modsFromFlags(e), true);
        try {
          e.preventDefault();
          e.stopPropagation();
        } catch {
          /* ignore */
        }
        return;
      }
      setState(modsFromFlags(e));
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isPrintScreen(e)) {
        printLatch = true;
        setState({ ...modsFromFlags(e), printScreen: true }, true);
        try {
          e.preventDefault();
          e.stopPropagation();
        } catch {
          /* ignore */
        }
        return;
      }
      setState(modsFromFlags(e));
    };

    const onMouseUpDown = (e: MouseEvent) => {
      setState(
        modsFromFlags({
          metaKey: e.metaKey,
          ctrlKey: e.ctrlKey,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
        })
      );
    };

    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== MSG_TYPE) return;
      if (data.printScreen) printLatch = true;
      setState(
        modsFromFlags({
          metaKey: data.metaKey,
          ctrlKey: data.ctrlKey,
          shiftKey: data.shiftKey,
          altKey: data.altKey,
          printScreen: data.printScreen,
        }),
        !!data.printScreen
      );
    };

    const wired = new WeakSet<Document>();

    const wireIframeDoc = (doc: Document | null | undefined) => {
      if (!doc || wired.has(doc)) return;
      wired.add(doc);
      const forward = (e: KeyboardEvent) => {
        const ps = isPrintScreen(e);
        if (ps) printLatch = true;
        setState(
          modsFromFlags({
            metaKey: e.metaKey,
            ctrlKey: e.ctrlKey,
            shiftKey: e.shiftKey,
            altKey: e.altKey,
            printScreen: ps,
          }),
          ps
        );
      };
      doc.addEventListener("keydown", forward, true);
      doc.addEventListener("keyup", forward, true);
    };

    const wireAllIframes = () => {
      document.querySelectorAll("iframe").forEach((frame) => {
        const iframe = frame as HTMLIFrameElement;
        const tryWire = () => {
          try {
            wireIframeDoc(iframe.contentDocument);
          } catch {
            /* cross-origin */
          }
        };
        tryWire();
        iframe.addEventListener("load", tryWire);
      });
    };

    const mo = new MutationObserver(() => wireAllIframes());
    mo.observe(document.documentElement, { childList: true, subtree: true });
    wireAllIframes();
    const wireInterval = window.setInterval(wireAllIframes, 1500);

    // Also bind directly to the focused element (same-document course HTML)
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      if ((t as HTMLElement & { __shotKeys?: boolean }).__shotKeys) return;
      (t as HTMLElement & { __shotKeys?: boolean }).__shotKeys = true;
      t.addEventListener("keydown", onKeyDown as EventListener, true);
      t.addEventListener("keyup", onKeyUp as EventListener, true);
      if (t.tagName === "IFRAME") {
        try {
          wireIframeDoc((t as HTMLIFrameElement).contentDocument);
        } catch {
          /* cross-origin */
        }
      }
    };

    const clearLatches = () => {
      printLatch = false;
      state = {
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        printScreen: false,
      };
      apply();
    };

    const onWindowFocus = () => {
      // Clear print latch when user returns; modifier flags re-sync on next event
      printLatch = false;
      apply();
    };

    const onVisibility = () => {
      if (!document.hidden) clearLatches();
    };

    const onBeforePrint = () => {
      printLatch = true;
      apply();
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("mousedown", onMouseUpDown, true);
    window.addEventListener("mouseup", onMouseUpDown, true);
    window.addEventListener("message", onMessage);
    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("focus", onWindowFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeprint", onBeforePrint);

    return () => {
      mo.disconnect();
      window.clearInterval(wireInterval);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("mousedown", onMouseUpDown, true);
      window.removeEventListener("mouseup", onMouseUpDown, true);
      window.removeEventListener("message", onMessage);
      document.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeprint", onBeforePrint);
      document.documentElement.classList.remove("screenshot-blanked");
    };
  }, [disabled]);

  if (disabled || !blanked) return null;

  return (
    <div className="screenshot-protect-overlay" role="presentation" aria-hidden>
      <div className="screenshot-protect-card">
        <strong>Съёмка экрана ограничена</strong>
        <p>Отпустите Cmd / Ctrl / Shift / Win или кликните по вкладке сайта.</p>
      </div>
    </div>
  );
}
