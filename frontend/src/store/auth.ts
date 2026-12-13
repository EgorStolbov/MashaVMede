import { create } from "zustand";
import { authAPI } from "../api";

interface User {
  id: number;
  username: string;
  role: "ADMIN" | "USER" | "TESTER";
  email?: string | null;
  points?: number;
  referralCode?: string | null;
  maxDevices?: number | null;
  deviceCount?: number;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  /** Creates account and sends verification email; does not log in. */
  register: (
    username: string,
    email: string,
    password: string,
    consent?: { consentAccepted: boolean; consentVersion: string }
  ) => Promise<{ email: string }>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  setUserPoints: (points: number) => void;
}

function persistUser(user: User | null) {
  if (user) localStorage.setItem("pomogator:user", JSON.stringify(user));
  else localStorage.removeItem("pomogator:user");
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: (() => {
    try {
      const saved = localStorage.getItem("pomogator:user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  })(),
  token: localStorage.getItem("pomogator:token"),
  loading: !!localStorage.getItem("pomogator:token"),

  login: async (username, password) => {
    const { data } = await authAPI.login(username, password);
    localStorage.setItem("pomogator:token", data.token);
    localStorage.setItem("pomogator:user", JSON.stringify(data.user));
    set({ user: data.user, token: data.token, loading: false });
  },

  register: async (username, email, password, consent) => {
    const { data } = await authAPI.register(username, email, password, consent);
    return { email: data.email as string };
  },

  logout: () => {
    localStorage.removeItem("pomogator:token");
    localStorage.removeItem("pomogator:user");
    set({ user: null, token: null, loading: false });
  },

  checkAuth: async () => {
    const token = localStorage.getItem("pomogator:token");
    if (!token) {
      set({ user: null, token: null, loading: false });
      return;
    }
    // Only show the global splash on the initial session check.
    const initial = get().loading;
    try {
      if (initial) set({ loading: true });
      const { data } = await authAPI.me();
      localStorage.setItem("pomogator:user", JSON.stringify(data));
      set({ user: data, token, loading: false });
    } catch {
      localStorage.removeItem("pomogator:token");
      localStorage.removeItem("pomogator:user");
      set({ user: null, token: null, loading: false });
    }
  },

  setUserPoints: (points: number) => {
    const user = get().user;
    if (!user) return;
    const next = { ...user, points };
    persistUser(next);
    set({ user: next });
  },
}));
