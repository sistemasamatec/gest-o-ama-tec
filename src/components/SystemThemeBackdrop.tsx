import React, { useEffect, useState } from "react";
import type { SystemThemeConfig } from "../types";
import {
  DEFAULT_LOGIN_BACKGROUND_URL,
  SYSTEM_ACCENT_PALETTES,
  SYSTEM_THEME_PRESETS,
} from "../lib/systemTheme";

interface SystemThemeBackdropProps {
  theme: SystemThemeConfig;
  darkMode?: boolean;
  variant?: "login" | "hub" | "portal" | "workspace";
  className?: string;
}

export function SystemThemeBackdrop({
  theme,
  darkMode = false,
  variant = "login",
  className = "",
}: SystemThemeBackdropProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const imageUrl = (theme.loginBackgroundUrl || "").trim();
  const hasImage = imageUrl.length > 0 && !imgFailed;
  const shouldAnimate = theme.animateBackground !== false && variant !== "workspace";

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const matchedPreset =
    SYSTEM_THEME_PRESETS.find((p) => p.id === theme.loginBackgroundPresetId) ||
    SYSTEM_THEME_PRESETS[0];
  const palette = SYSTEM_ACCENT_PALETTES[theme.accentColor] || SYSTEM_ACCENT_PALETTES.blue;

  const baseOpacity =
    variant === "workspace"
      ? Math.max(0.74, Math.min(0.92, theme.overlayOpacity + 0.45))
      : variant === "portal"
        ? Math.max(0.35, Math.min(0.84, theme.overlayOpacity + 0.16))
        : variant === "hub"
          ? Math.max(0.32, Math.min(0.82, theme.overlayOpacity + 0.14))
          : theme.overlayOpacity;

  const blurPx =
    variant === "workspace"
      ? Math.min(6, Math.max(0, theme.backdropBlur))
      : Math.min(12, Math.max(0, theme.backdropBlur));

  const imageFilter =
    blurPx > 0
      ? `blur(${blurPx}px)`
      : shouldAnimate
        ? undefined
        : "contrast(1.03) saturate(1.05)";

  // Preserves vibrant center detail while keeping edges and card area crisp and readable
  const overlayBackground =
    variant === "workspace"
      ? darkMode
        ? `rgba(7, 11, 20, ${baseOpacity})`
        : `rgba(238, 244, 251, ${baseOpacity})`
      : darkMode || variant === "hub"
        ? `radial-gradient(ellipse at center, rgba(6, 11, 22, ${Math.max(0.08, baseOpacity * 0.55)}) 0%, rgba(5, 8, 16, ${Math.min(0.88, baseOpacity + 0.22)}) 100%)`
        : `radial-gradient(ellipse at center, rgba(10, 18, 32, ${Math.max(0.04, baseOpacity * 0.4)}) 0%, rgba(8, 15, 28, ${Math.min(0.75, baseOpacity + 0.12)}) 100%)`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${className}`}
      style={{ zIndex: 0, contain: "strict" }}
    >
      {/* Curated gradient layer (always present as base & zero-broken-image fallback) */}
      <div
        className="absolute inset-0"
        style={{ background: matchedPreset.gradientFallback }}
      />

      {/* Active background image with optional smooth horizontal panoramic movement */}
      {hasImage && (
        <img
          src={imageUrl}
          alt=""
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => {
            if (imageUrl !== DEFAULT_LOGIN_BACKGROUND_URL) {
              setImgFailed(true);
            }
          }}
          className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
            shouldAnimate ? "animate-system-bg-pan" : ""
          }`}
          style={{
            ...(imageFilter ? { filter: imageFilter } : {}),
            ...(!shouldAnimate && blurPx > 0 ? { transform: "scale(1.04)" } : {}),
          }}
        />
      )}

      {/* Subtle protective vignette scrim */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{ background: overlayBackground }}
      />

      {/* Subtle accent halo */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(900px 520px at 15% 10%, rgba(${palette.ringRgb}, ${variant === "workspace" ? "0.08" : "0.10"}), transparent 62%)`,
        }}
      />
    </div>
  );
}
