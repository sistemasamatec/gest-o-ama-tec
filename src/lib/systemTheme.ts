import { useEffect, useState } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import type {
  SystemAccentColor,
  SystemAppearanceMode,
  SystemFooterEffect,
  SystemSurfaceStyle,
  SystemThemeConfig,
} from "../types";

export const DEFAULT_LOGIN_BACKGROUND_URL =
  "/assets/aistudio/angola-partilha-aquele-que-e-considerado-o-deserto-mais-antigo-do-mundo-com-a-namibia-e-a-africa-do-sul-o-...to-do-namibe-na-sua-seccao-angolana-inclui-o-parque-nacional-do-iona-uma-das-maiores-areas-_cf4fab0b_260515173933_800x600_73057698.webp";

export const SYSTEM_THEME_STORAGE_KEY = "amatec_system_theme_v2";
const SYSTEM_THEME_EVENT = "amatec:system-theme-updated";
const SYSTEM_THEME_PREVIEW_EVENT = "amatec:system-theme-preview";

export interface SystemThemePreset {
  id: string;
  name: string;
  subtitle: string;
  backgroundUrl: string;
  gradientFallback: string;
  recommendedOverlay: number;
  recommendedAccent: SystemAccentColor;
}

export const SYSTEM_THEME_PRESETS: SystemThemePreset[] = [
  {
    id: "namibe-coast",
    name: "Deserto do Namibe — Angola",
    subtitle: "Dunas do Namibe e Oceano Atlântico (Padrão)",
    backgroundUrl: DEFAULT_LOGIN_BACKGROUND_URL,
    gradientFallback:
      "radial-gradient(1100px 680px at 18% 20%, rgba(217, 119, 6, 0.34), transparent 62%), radial-gradient(960px 640px at 88% 32%, rgba(14, 116, 144, 0.42), transparent 60%), linear-gradient(135deg, #1b1712 0%, #0b1929 55%, #07101f 100%)",
    recommendedOverlay: 0.24,
    recommendedAccent: "blue",
  },
  {
    id: "atlantic-horizon",
    name: "Horizonte Atlântico",
    subtitle: "Gradiente técnico azul profundo",
    backgroundUrl: "",
    gradientFallback:
      "radial-gradient(1000px 620px at 15% -5%, rgba(59, 130, 246, 0.36), transparent 60%), radial-gradient(880px 580px at 88% 14%, rgba(6, 182, 212, 0.28), transparent 58%), linear-gradient(160deg, #091326 0%, #070d1b 52%, #040711 100%)",
    recommendedOverlay: 0.35,
    recommendedAccent: "cyan",
  },
  {
    id: "savanna-dusk",
    name: "Crepúsculo Dourado",
    subtitle: "Tons quentes terracota e ardósia",
    backgroundUrl: "",
    gradientFallback:
      "radial-gradient(960px 620px at 20% 15%, rgba(217, 119, 6, 0.32), transparent 60%), radial-gradient(900px 600px at 82% 80%, rgba(180, 83, 9, 0.22), transparent 60%), linear-gradient(155deg, #1a120d 0%, #12141c 55%, #090c14 100%)",
    recommendedOverlay: 0.4,
    recommendedAccent: "amber",
  },
  {
    id: "graphite-minimal",
    name: "Grafite Minimalista",
    subtitle: "Superfície neutra de alto contraste",
    backgroundUrl: "",
    gradientFallback:
      "radial-gradient(900px 560px at 50% 0%, rgba(100, 116, 139, 0.24), transparent 62%), linear-gradient(180deg, #0f172a 0%, #090d16 100%)",
    recommendedOverlay: 0.3,
    recommendedAccent: "slate",
  },
];

export const SYSTEM_ACCENT_PALETTES: Record<
  SystemAccentColor,
  {
    label: string;
    swatch: string;
    accent: string;
    c500: string;
    c600: string;
    c700: string;
    ringRgb: string;
  }
> = {
  blue: {
    label: "Azul AmaTec",
    swatch: "#2563eb",
    accent: "#3b82f6",
    c500: "#3b82f6",
    c600: "#2563eb",
    c700: "#1d4ed8",
    ringRgb: "59, 130, 246",
  },
  cyan: {
    label: "Ciano Técnico",
    swatch: "#0891b2",
    accent: "#06b6d4",
    c500: "#06b6d4",
    c600: "#0891b2",
    c700: "#0e7490",
    ringRgb: "6, 182, 212",
  },
  emerald: {
    label: "Esmeralda",
    swatch: "#059669",
    accent: "#10b981",
    c500: "#10b981",
    c600: "#059669",
    c700: "#047857",
    ringRgb: "16, 185, 129",
  },
  amber: {
    label: "Âmbar Namibe",
    swatch: "#d97706",
    accent: "#f59e0b",
    c500: "#f59e0b",
    c600: "#d97706",
    c700: "#b45309",
    ringRgb: "245, 158, 11",
  },
  slate: {
    label: "Grafite",
    swatch: "#475569",
    accent: "#64748b",
    c500: "#64748b",
    c600: "#475569",
    c700: "#334155",
    ringRgb: "100, 116, 139",
  },
};

export interface FooterEffectMeta {
  id: SystemFooterEffect;
  numberLabel: string;
  name: string;
  description: string;
}

export const FOOTER_EFFECT_OPTIONS: FooterEffectMeta[] = [
  {
    id: "liquid-glass",
    numberLabel: "01",
    name: "Liquid Glass",
    description: "Cápsula translúcida com reflexo vítreo deslizante",
  },
  {
    id: "dark-neon-lens",
    numberLabel: "02",
    name: "Dark Neon Lens",
    description: "Lente luminosa com anel néon e aura radial",
  },
  {
    id: "bounce",
    numberLabel: "03",
    name: "Bounce",
    description: "Ícone elevado com salto elástico e ponto indicador",
  },
  {
    id: "neon-wave",
    numberLabel: "04",
    name: "Neon Wave",
    description: "Onda néon contínua na borda superior da barra",
  },
  {
    id: "spotlight",
    numberLabel: "05",
    name: "Spotlight",
    description: "Feixe de luz superior direcionado ao item ativo",
  },
  {
    id: "floating-button",
    numberLabel: "06",
    name: "Floating Button",
    description: "Botão circular flutuante iluminado acima da barra",
  },
  {
    id: "classic",
    numberLabel: "07",
    name: "Clássico",
    description: "Barra inferior simples com indicador discreto",
  },
];

export const DEFAULT_SYSTEM_THEME: SystemThemeConfig = {
  loginBackgroundUrl: DEFAULT_LOGIN_BACKGROUND_URL,
  loginBackgroundPresetId: "namibe-coast",
  overlayOpacity: 0.24,
  backdropBlur: 0,
  appearanceMode: "system",
  accentColor: "blue",
  surfaceStyle: "glass",
  applyToPortalHub: true,
  applyToWorkspace: false,
  animateBackground: true,
  footerEffect: "liquid-glass",
  portalFooterEffect: undefined,
  showDesktopFooterDock: true,
};

const VALID_APPEARANCE: SystemAppearanceMode[] = ["light", "dark", "system"];
const VALID_ACCENTS: SystemAccentColor[] = ["blue", "cyan", "emerald", "amber", "slate"];
const VALID_SURFACES: SystemSurfaceStyle[] = ["glass", "solid"];
const VALID_FOOTER_EFFECTS: SystemFooterEffect[] = [
  "liquid-glass",
  "dark-neon-lens",
  "bounce",
  "neon-wave",
  "spotlight",
  "floating-button",
  "classic",
];

export function clampOverlayOpacity(value: unknown, fallback = DEFAULT_SYSTEM_THEME.overlayOpacity): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(0.85, Math.max(0.05, Math.round(num * 100) / 100));
}

export function clampBackdropBlur(value: unknown, fallback = DEFAULT_SYSTEM_THEME.backdropBlur): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(20, Math.max(0, Math.round(num)));
}

export function normalizeSystemTheme(raw?: Partial<SystemThemeConfig> | null): SystemThemeConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SYSTEM_THEME };
  }

  const presetId =
    typeof raw.loginBackgroundPresetId === "string" && raw.loginBackgroundPresetId.trim()
      ? raw.loginBackgroundPresetId.trim()
      : DEFAULT_SYSTEM_THEME.loginBackgroundPresetId;

  const hasExplicitUrl = typeof raw.loginBackgroundUrl === "string";
  const matchedPreset = SYSTEM_THEME_PRESETS.find((p) => p.id === presetId);
  const loginBackgroundUrl = hasExplicitUrl
    ? raw.loginBackgroundUrl!.trim()
    : matchedPreset
      ? matchedPreset.backgroundUrl
      : DEFAULT_LOGIN_BACKGROUND_URL;

  const appearanceMode = VALID_APPEARANCE.includes(raw.appearanceMode as SystemAppearanceMode)
    ? (raw.appearanceMode as SystemAppearanceMode)
    : DEFAULT_SYSTEM_THEME.appearanceMode;

  const accentColor = VALID_ACCENTS.includes(raw.accentColor as SystemAccentColor)
    ? (raw.accentColor as SystemAccentColor)
    : DEFAULT_SYSTEM_THEME.accentColor;

  const surfaceStyle = VALID_SURFACES.includes(raw.surfaceStyle as SystemSurfaceStyle)
    ? (raw.surfaceStyle as SystemSurfaceStyle)
    : DEFAULT_SYSTEM_THEME.surfaceStyle;

  const footerEffect = VALID_FOOTER_EFFECTS.includes(raw.footerEffect as SystemFooterEffect)
    ? (raw.footerEffect as SystemFooterEffect)
    : DEFAULT_SYSTEM_THEME.footerEffect;

  const portalFooterEffect = VALID_FOOTER_EFFECTS.includes(raw.portalFooterEffect as SystemFooterEffect)
    ? (raw.portalFooterEffect as SystemFooterEffect)
    : undefined;

  return {
    loginBackgroundUrl,
    loginBackgroundPresetId: presetId,
    overlayOpacity: clampOverlayOpacity(raw.overlayOpacity),
    backdropBlur: clampBackdropBlur(raw.backdropBlur),
    appearanceMode,
    accentColor,
    surfaceStyle,
    applyToPortalHub: raw.applyToPortalHub !== undefined ? Boolean(raw.applyToPortalHub) : true,
    applyToWorkspace: raw.applyToWorkspace !== undefined ? Boolean(raw.applyToWorkspace) : false,
    animateBackground: raw.animateBackground !== undefined ? Boolean(raw.animateBackground) : true,
    footerEffect,
    portalFooterEffect,
    showDesktopFooterDock: raw.showDesktopFooterDock !== undefined ? Boolean(raw.showDesktopFooterDock) : true,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : undefined,
  };
}

export function getCachedSystemTheme(): SystemThemeConfig {
  try {
    if (typeof window === "undefined") return { ...DEFAULT_SYSTEM_THEME };
    const raw = window.localStorage.getItem(SYSTEM_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SYSTEM_THEME };
    return normalizeSystemTheme(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SYSTEM_THEME };
  }
}

export function cacheSystemTheme(config: SystemThemeConfig): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(SYSTEM_THEME_STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.warn("[systemTheme] Failed to cache theme locally:", err);
  }
}

export function resolveSystemDarkPreference(mode: SystemAppearanceMode): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  return false;
}

export function applySystemThemeVariables(config: SystemThemeConfig): void {
  if (typeof document === "undefined") return;
  const palette = SYSTEM_ACCENT_PALETTES[config.accentColor] || SYSTEM_ACCENT_PALETTES.blue;
  const root = document.documentElement;
  root.style.setProperty("--color-brand-accent", palette.accent);
  root.style.setProperty("--color-brand-500", palette.c500);
  root.style.setProperty("--color-brand-600", palette.c600);
  root.style.setProperty("--color-brand-700", palette.c700);
  root.style.setProperty("--amatec-accent-rgb", palette.ringRgb);
  root.dataset.surfaceStyle = config.surfaceStyle;
}

export function previewSystemTheme(config: SystemThemeConfig | null): void {
  if (typeof window === "undefined") return;
  if (config) {
    const normalized = normalizeSystemTheme(config);
    applySystemThemeVariables(normalized);
    window.dispatchEvent(new CustomEvent(SYSTEM_THEME_PREVIEW_EVENT, { detail: normalized }));
  } else {
    const saved = getCachedSystemTheme();
    applySystemThemeVariables(saved);
    window.dispatchEvent(new CustomEvent(SYSTEM_THEME_PREVIEW_EVENT, { detail: null }));
  }
}

export async function saveSystemTheme(
  input: SystemThemeConfig,
  updatedBy?: string,
): Promise<SystemThemeConfig> {
  const normalized = normalizeSystemTheme({
    ...input,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || input.updatedBy || "Administrador",
  });

  const payload: Record<string, any> = {
    loginBackgroundUrl: normalized.loginBackgroundUrl,
    loginBackgroundPresetId: normalized.loginBackgroundPresetId,
    overlayOpacity: normalized.overlayOpacity,
    backdropBlur: normalized.backdropBlur,
    appearanceMode: normalized.appearanceMode,
    accentColor: normalized.accentColor,
    surfaceStyle: normalized.surfaceStyle,
    applyToPortalHub: normalized.applyToPortalHub,
    applyToWorkspace: normalized.applyToWorkspace,
    animateBackground: normalized.animateBackground ?? true,
    footerEffect: normalized.footerEffect ?? "liquid-glass",
    portalFooterEffect: normalized.portalFooterEffect ?? normalized.footerEffect ?? "liquid-glass",
    showDesktopFooterDock: normalized.showDesktopFooterDock ?? true,
    updatedAt: normalized.updatedAt,
    updatedBy: normalized.updatedBy,
  };

  cacheSystemTheme(normalized);
  applySystemThemeVariables(normalized);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SYSTEM_THEME_EVENT, { detail: normalized }));
  }

  await setDoc(doc(db, "settings", "systemTheme"), payload, { merge: true });
  return normalized;
}

export function useSystemTheme(): SystemThemeConfig {
  const [savedTheme, setSavedTheme] = useState<SystemThemeConfig>(() => {
    const initial = getCachedSystemTheme();
    applySystemThemeVariables(initial);
    return initial;
  });
  const [previewTheme, setPreviewTheme] = useState<SystemThemeConfig | null>(null);

  useEffect(() => {
    const handleLocalUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<SystemThemeConfig>).detail;
      if (detail) {
        const normalized = normalizeSystemTheme(detail);
        applySystemThemeVariables(normalized);
        setSavedTheme(normalized);
        setPreviewTheme(null);
      }
    };

    const handlePreviewUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<SystemThemeConfig | null>).detail;
      if (detail) {
        const normalized = normalizeSystemTheme(detail);
        applySystemThemeVariables(normalized);
        setPreviewTheme(normalized);
      } else {
        setPreviewTheme(null);
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === SYSTEM_THEME_STORAGE_KEY && ev.newValue) {
        try {
          const parsed = normalizeSystemTheme(JSON.parse(ev.newValue));
          applySystemThemeVariables(parsed);
          setSavedTheme(parsed);
        } catch {
          // ignore malformed storage value
        }
      }
    };

    window.addEventListener(SYSTEM_THEME_EVENT, handleLocalUpdate);
    window.addEventListener(SYSTEM_THEME_PREVIEW_EVENT, handlePreviewUpdate);
    window.addEventListener("storage", handleStorage);

    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onSnapshot(
        doc(db, "settings", "systemTheme"),
        (snap) => {
          if (snap.exists()) {
            const next = normalizeSystemTheme(snap.data() as Partial<SystemThemeConfig>);
            cacheSystemTheme(next);
            applySystemThemeVariables(next);
            setSavedTheme(next);
          }
        },
        (err) => {
          console.warn("[systemTheme] Live subscription fallback to cached/default theme:", err?.code || err?.message);
        },
      );
    } catch (err) {
      console.warn("[systemTheme] Failed to subscribe to systemTheme:", err);
    }

    return () => {
      window.removeEventListener(SYSTEM_THEME_EVENT, handleLocalUpdate);
      window.removeEventListener(SYSTEM_THEME_PREVIEW_EVENT, handlePreviewUpdate);
      window.removeEventListener("storage", handleStorage);
      unsubscribe?.();
    };
  }, []);

  return previewTheme || savedTheme;
}
