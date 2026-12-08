import { describe, it, expect } from "vitest";
import {
  DEFAULT_LOGIN_BACKGROUND_URL,
  DEFAULT_SYSTEM_THEME,
  clampBackdropBlur,
  clampOverlayOpacity,
  normalizeSystemTheme,
  resolveSystemDarkPreference,
} from "../systemTheme";

describe("systemTheme", () => {
  it("usa a imagem do Deserto do Namibe como fundo padrão de login e acesso", () => {
    expect(DEFAULT_LOGIN_BACKGROUND_URL).toContain("/assets/aistudio/");
    expect(DEFAULT_LOGIN_BACKGROUND_URL).toContain(".webp");
    expect(DEFAULT_SYSTEM_THEME.loginBackgroundUrl).toBe(DEFAULT_LOGIN_BACKGROUND_URL);
    expect(DEFAULT_SYSTEM_THEME.loginBackgroundPresetId).toBe("namibe-coast");
    expect(DEFAULT_SYSTEM_THEME.applyToPortalHub).toBe(true);
    expect(DEFAULT_SYSTEM_THEME.backdropBlur).toBe(0);
    expect(DEFAULT_SYSTEM_THEME.animateBackground).toBe(true);
    expect(DEFAULT_SYSTEM_THEME.footerEffect).toBe("liquid-glass");
    expect(DEFAULT_SYSTEM_THEME.showDesktopFooterDock).toBe(true);
  });

  it("normaliza valores inválidos e limita opacidade e desfoque dentro dos intervalos seguros", () => {
    const normalized = normalizeSystemTheme({
      overlayOpacity: 5,
      backdropBlur: -10,
      appearanceMode: "invalido" as any,
      accentColor: "roxo" as any,
      surfaceStyle: "neon" as any,
      footerEffect: "desconhecido" as any,
      showDesktopFooterDock: true,
      loginBackgroundUrl: "  https://exemplo.com/fundo.webp  ",
    });

    expect(normalized.overlayOpacity).toBe(0.85);
    expect(normalized.backdropBlur).toBe(0);
    expect(normalized.appearanceMode).toBe("system");
    expect(normalized.accentColor).toBe("blue");
    expect(normalized.surfaceStyle).toBe("glass");
    expect(normalized.animateBackground).toBe(true);
    expect(normalized.footerEffect).toBe("liquid-glass");
    expect(normalized.showDesktopFooterDock).toBe(true);
    expect(normalized.loginBackgroundUrl).toBe("https://exemplo.com/fundo.webp");

    const withNeonWave = normalizeSystemTheme({
      footerEffect: "neon-wave",
      portalFooterEffect: "floating-button",
    });
    expect(withNeonWave.footerEffect).toBe("neon-wave");
    expect(withNeonWave.portalFooterEffect).toBe("floating-button");

    const withInvalidPortal = normalizeSystemTheme({
      footerEffect: "spotlight",
      portalFooterEffect: "invalido" as any,
    });
    expect(withInvalidPortal.footerEffect).toBe("spotlight");
    expect(withInvalidPortal.portalFooterEffect).toBeUndefined();
  });

  it("faz clamp correto da opacidade e do desfoque", () => {
    expect(clampOverlayOpacity(0.02)).toBe(0.05);
    expect(clampOverlayOpacity(0.6)).toBe(0.6);
    expect(clampBackdropBlur(99)).toBe(20);
    expect(clampBackdropBlur(4.4)).toBe(4);
  });

  it("resolve preferência claro/escuro corretamente para modos explícitos", () => {
    expect(resolveSystemDarkPreference("dark")).toBe(true);
    expect(resolveSystemDarkPreference("light")).toBe(false);
  });
});
