import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";

const base = import.meta.env.BASE_URL || "/";
const pageviewUrl = `${base}api/analytics/pageview`.replace(/([^:]\/)\/+/g, "$1");

function getOrCreateSessionId(): string {
  const key = "pomogator:session";
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `s-${Date.now()}`;
  }
}

/** Sends pageview beacons for admin visit stats. */
export default function VisitTracker() {
  const location = useLocation();
  const lastPath = useRef("");

  useEffect(() => {
    const path = location.pathname + location.search;
    if (path === lastPath.current) return;
    lastPath.current = path;

    const sessionId = getOrCreateSessionId();
    const token = localStorage.getItem("pomogator:token");
    axios
      .post(
        pageviewUrl,
        { path },
        {
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": sessionId,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      )
      .catch(() => {});
  }, [location.pathname, location.search]);

  return null;
}
