"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Theme = "dark" | "light";

export type CyberThemeId =
  | "cyber-blue"
  | "matrix-green"
  | "cyber-red"
  | "midnight-purple"
  | "arctic-blue"
  | "stealth-black"
  | "oled-black"
  | "professional-light"
  | "neon-violet"
  | "tactical-dark";

export interface CyberThemePreset {
  id: CyberThemeId;
  name: string;
  mode: Theme;
  description: string;
  primaryHex: string;
  secondaryHex: string;
  vars: Record<string, string>;
}

export const CYBER_THEMES: CyberThemePreset[] = [
  {
    id: "cyber-blue",
    name: "Cyber Blue",
    mode: "dark",
    description: "Default deep navy command center with electric blue and violet accents.",
    primaryHex: "#3b82f6",
    secondaryHex: "#8b5cf6",
    vars: {
      "--background": "222 60% 4%",
      "--card": "221 47% 8%",
      "--border": "218 35% 16%",
      "--primary": "217 91% 60%",
      "--secondary": "262 83% 66%",
      "--ring": "217 91% 62%",
    },
  },
  {
    id: "matrix-green",
    name: "Matrix Green",
    mode: "dark",
    description: "Terminal phosphor green on obsidian dark surfaces.",
    primaryHex: "#10b981",
    secondaryHex: "#22d3ee",
    vars: {
      "--background": "160 40% 3%",
      "--card": "160 32% 7%",
      "--border": "160 28% 15%",
      "--primary": "158 84% 44%",
      "--secondary": "188 86% 53%",
      "--ring": "158 84% 48%",
    },
  },
  {
    id: "cyber-red",
    name: "Cyber Red",
    mode: "dark",
    description: "High-alert SOC crimson and amber tactical theme.",
    primaryHex: "#ef4444",
    secondaryHex: "#f97316",
    vars: {
      "--background": "0 30% 4%",
      "--card": "0 24% 8%",
      "--border": "0 24% 16%",
      "--primary": "0 84% 60%",
      "--secondary": "25 95% 53%",
      "--ring": "0 84% 62%",
    },
  },
  {
    id: "midnight-purple",
    name: "Midnight Purple",
    mode: "dark",
    description: "Deep indigo night with ultraviolet highlights.",
    primaryHex: "#a855f7",
    secondaryHex: "#ec4899",
    vars: {
      "--background": "265 45% 4%",
      "--card": "265 36% 8%",
      "--border": "265 30% 17%",
      "--primary": "271 91% 65%",
      "--secondary": "330 81% 60%",
      "--ring": "271 91% 65%",
    },
  },
  {
    id: "arctic-blue",
    name: "Arctic Blue",
    mode: "dark",
    description: "Crisp ice-cyan and slate blue atmospheric palette.",
    primaryHex: "#06b6d4",
    secondaryHex: "#38bdf8",
    vars: {
      "--background": "210 50% 5%",
      "--card": "210 40% 9%",
      "--border": "205 32% 18%",
      "--primary": "189 94% 43%",
      "--secondary": "199 89% 60%",
      "--ring": "189 94% 48%",
    },
  },
  {
    id: "stealth-black",
    name: "Stealth Black",
    mode: "dark",
    description: "Low-glare charcoal matte with muted steel blue.",
    primaryHex: "#60a5fa",
    secondaryHex: "#94a3b8",
    vars: {
      "--background": "220 15% 5%",
      "--card": "220 13% 9%",
      "--border": "220 12% 17%",
      "--primary": "213 94% 68%",
      "--secondary": "215 20% 65%",
      "--ring": "213 94% 68%",
    },
  },
  {
    id: "oled-black",
    name: "OLED Black",
    mode: "dark",
    description: "True #000000 pure black canvas for OLED displays.",
    primaryHex: "#38bdf8",
    secondaryHex: "#818cf8",
    vars: {
      "--background": "0 0% 0%",
      "--card": "220 20% 4%",
      "--border": "220 16% 14%",
      "--primary": "199 89% 60%",
      "--secondary": "234 89% 74%",
      "--ring": "199 89% 60%",
    },
  },
  {
    id: "professional-light",
    name: "Professional Light",
    mode: "light",
    description: "Clean high-contrast daylight enterprise theme.",
    primaryHex: "#2563eb",
    secondaryHex: "#7c3aed",
    vars: {
      "--background": "220 47% 97%",
      "--card": "0 0% 100%",
      "--border": "216 25% 88%",
      "--primary": "217 91% 55%",
      "--secondary": "262 83% 61%",
      "--ring": "217 91% 60%",
    },
  },
  {
    id: "neon-violet",
    name: "Neon Violet",
    mode: "dark",
    description: "Synthwave electric violet with cyan telemetry accents.",
    primaryHex: "#8b5cf6",
    secondaryHex: "#06b6d4",
    vars: {
      "--background": "248 48% 5%",
      "--card": "248 38% 9%",
      "--border": "248 30% 18%",
      "--primary": "258 90% 66%",
      "--secondary": "189 94% 43%",
      "--ring": "258 90% 66%",
    },
  },
  {
    id: "tactical-dark",
    name: "Tactical Dark",
    mode: "dark",
    description: "Amber-gold defense console on dark graphite.",
    primaryHex: "#f59e0b",
    secondaryHex: "#10b981",
    vars: {
      "--background": "215 28% 5%",
      "--card": "215 24% 9%",
      "--border": "215 20% 17%",
      "--primary": "38 92% 50%",
      "--secondary": "158 84% 44%",
      "--ring": "38 92% 50%",
    },
  },
];

type ThemeContextValue = {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
  cyberTheme: CyberThemeId;
  setCyberTheme: (id: CyberThemeId) => void;
  activePreset: CyberThemePreset;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyPresetVars(preset: CyberThemePreset) {
  const root = document.documentElement;
  root.classList.toggle("dark", preset.mode === "dark");
  Object.entries(preset.vars).forEach(([k, v]) => {
    root.style.setProperty(k, v);
  });
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [cyberTheme, setCyberThemeState] = useState<CyberThemeId>("cyber-blue");

  useEffect(() => {
    const storedCyber = window.localStorage.getItem("scamshield-cyber-theme") as CyberThemeId | null;
    const storedTheme = window.localStorage.getItem("scamshield-theme") as Theme | null;
    const found = CYBER_THEMES.find((t) => t.id === storedCyber);
    if (found) {
      setCyberThemeState(found.id);
      setThemeState(found.mode);
      applyPresetVars(found);
      return;
    }
    const initial = storedTheme === "light" || storedTheme === "dark" ? storedTheme : "dark";
    const fallback = initial === "light" ? CYBER_THEMES.find((t) => t.id === "professional-light")! : CYBER_THEMES[0];
    setCyberThemeState(fallback.id);
    setThemeState(initial);
    applyPresetVars(fallback);
  }, []);

  const setCyberTheme = useCallback((id: CyberThemeId) => {
    const preset = CYBER_THEMES.find((t) => t.id === id) || CYBER_THEMES[0];
    setCyberThemeState(preset.id);
    setThemeState(preset.mode);
    window.localStorage.setItem("scamshield-cyber-theme", preset.id);
    window.localStorage.setItem("scamshield-theme", preset.mode);
    applyPresetVars(preset);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    const targetId: CyberThemeId = next === "light" ? "professional-light" : "cyber-blue";
    setCyberTheme(targetId);
  }, [setCyberTheme]);

  const toggle = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const activePreset = CYBER_THEMES.find((t) => t.id === cyberTheme) || CYBER_THEMES[0];

  return (
    <ThemeContext.Provider value={{ theme, toggle, setTheme, cyberTheme, setCyberTheme, activePreset }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
