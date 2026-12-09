import React, { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Eye,
  Home,
  Image as ImageIcon,
  Layers,
  Menu,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Upload,
  Wallet,
  Wrench,
} from "lucide-react";
import type {
  SystemAccentColor,
  SystemAppearanceMode,
  SystemFooterEffect,
  SystemSurfaceStyle,
  SystemThemeConfig,
} from "../types";
import {
  DEFAULT_LOGIN_BACKGROUND_URL,
  DEFAULT_SYSTEM_THEME,
  FOOTER_EFFECT_OPTIONS,
  SYSTEM_ACCENT_PALETTES,
  SYSTEM_THEME_PRESETS,
  previewSystemTheme,
  resolveSystemDarkPreference,
  saveSystemTheme,
  useSystemTheme,
} from "../lib/systemTheme";
import { AnimatedFooterDock, type FooterDockItem } from "./AnimatedFooterDock";
import { uploadFile } from "../lib/fileStorage";
import { useAuth } from "../contexts/AuthContext";
import { useAudit } from "../hooks/useAudit";

interface SystemThemeSettingsProps {
  darkMode: boolean;
  onSetDarkMode?: (dark: boolean) => void;
  showToast: (message: string, type?: "success" | "error") => void;
}

export const SystemThemeSettings: React.FC<SystemThemeSettingsProps> = ({
  darkMode,
  onSetDarkMode,
  showToast,
}) => {
  const { currentUserData } = useAuth();
  const { logAction } = useAudit();
  const activeTheme = useSystemTheme();

  const [draft, setDraft] = useState<SystemThemeConfig>(activeTheme);
  const [previewSurface, setPreviewSurface] = useState<"login" | "hub">("login");
  const [footerTarget, setFooterTarget] = useState<"erp" | "portal">("erp");
  const [heroDockTab, setHeroDockTab] = useState<string>("os");
  const [cardDockTabs, setCardDockTabs] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState(activeTheme.loginBackgroundUrl || "");
  const lastSavedTimestampRef = React.useRef<string | undefined>(activeTheme.updatedAt);

  useEffect(() => {
    if (activeTheme.updatedAt && activeTheme.updatedAt !== lastSavedTimestampRef.current) {
      lastSavedTimestampRef.current = activeTheme.updatedAt;
      setDraft(activeTheme);
      setCustomUrlInput(activeTheme.loginBackgroundUrl || "");
    }
  }, [activeTheme]);

  // Apply accent color, surface variables, and real footer dock live preview while configuring (debounced to avoid full-App re-render thrashing during slider drags)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      previewSystemTheme(draft);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    return () => {
      previewSystemTheme(null);
    };
  }, []);

  const handleSelectPreset = (presetId: string) => {
    const preset = SYSTEM_THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      loginBackgroundPresetId: preset.id,
      loginBackgroundUrl: preset.backgroundUrl,
      overlayOpacity: preset.recommendedOverlay,
      accentColor: preset.recommendedAccent,
    }));
    setCustomUrlInput(preset.backgroundUrl);
  };

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Selecione um ficheiro de imagem válido (JPG, PNG ou WEBP).", "error");
      return;
    }

    setUploadingImage(true);
    try {
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `system_themes/amatec/wallpaper_${Date.now()}_${cleanName}`;
      const uploadedUrl = await uploadFile(storagePath, file, file.type || "image/jpeg");

      setDraft((prev) => ({
        ...prev,
        loginBackgroundPresetId: "custom",
        loginBackgroundUrl: uploadedUrl,
      }));
      setCustomUrlInput(uploadedUrl);
      showToast("Imagem carregada. Clique em Guardar Tema para aplicar a todos os acessos.");
    } catch (err: any) {
      showToast(err?.message || "Não foi possível carregar a imagem.", "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleApplyUrlInput = () => {
    const clean = customUrlInput.trim();
    if (!clean) {
      showToast("Introduza um URL válido ou escolha um tema predefinido.", "error");
      return;
    }
    if (!clean.startsWith("https://") && !clean.startsWith("/assets/") && !clean.startsWith("data:image/")) {
      showToast("O URL deve começar por https:// ou /assets/.", "error");
      return;
    }
    setDraft((prev) => ({
      ...prev,
      loginBackgroundPresetId: clean === DEFAULT_LOGIN_BACKGROUND_URL ? "namibe-coast" : "custom",
      loginBackgroundUrl: clean,
    }));
  };

  const handleAppearanceChange = (mode: SystemAppearanceMode) => {
    setDraft((prev) => ({ ...prev, appearanceMode: mode }));
    if (onSetDarkMode) {
      onSetDarkMode(resolveSystemDarkPreference(mode));
    }
  };

  const handleSaveTheme = async () => {
    setSaving(true);
    try {
      const saved = await saveSystemTheme(
        draft,
        currentUserData?.name || currentUserData?.email || "Administrador",
      );
      lastSavedTimestampRef.current = saved.updatedAt;
      setDraft(saved);
      if (onSetDarkMode) {
        onSetDarkMode(resolveSystemDarkPreference(saved.appearanceMode));
      }
      void logAction(
        "UPDATE_SYSTEM_THEME",
        "settings",
        `Tema do sistema atualizado (predefinição: ${saved.loginBackgroundPresetId}, destaque: ${saved.accentColor}, rodapé ERP: ${saved.footerEffect}, rodapé Portal: ${saved.portalFooterEffect || saved.footerEffect})`,
      );
      showToast("Tema do sistema e fundo de acesso guardados com sucesso!");
    } catch (err: any) {
      console.error("[SystemThemeSettings] Erro ao guardar tema:", err);
      showToast(err?.message || "Erro ao guardar o tema do sistema.", "error");
    } finally {
      setSaving(false);
    }
  };

  const persistDraftPatch = async (patch: Partial<SystemThemeConfig>, successMessage?: string) => {
    const nextDraft: SystemThemeConfig = { ...draft, ...patch };
    setDraft(nextDraft);
    try {
      const saved = await saveSystemTheme(
        nextDraft,
        currentUserData?.name || currentUserData?.email || "Administrador",
      );
      lastSavedTimestampRef.current = saved.updatedAt;
      setDraft(saved);
      if (successMessage) showToast(successMessage);
    } catch (err: any) {
      console.warn("[SystemThemeSettings] Alteração aplicada localmente (erro ao sincronizar na nuvem):", err?.message);
      if (successMessage) showToast(successMessage);
    }
  };

  const handleSelectFooterEffect = (effectId: SystemFooterEffect) => {
    const meta = FOOTER_EFFECT_OPTIONS.find((item) => item.id === effectId);
    if (footerTarget === "portal") {
      void persistDraftPatch(
        { portalFooterEffect: effectId },
        `Rodapé dos Portais definido para "${meta?.name || effectId}".`,
      );
    } else {
      const keepPortalSynced = !draft.portalFooterEffect || draft.portalFooterEffect === draft.footerEffect;
      void persistDraftPatch(
        {
          footerEffect: effectId,
          ...(keepPortalSynced ? { portalFooterEffect: effectId } : {}),
        },
        `Rodapé ${keepPortalSynced ? "do sistema e portais" : "do Sistema ERP"} definido para "${meta?.name || effectId}".`,
      );
    }
  };

  const handleToggleDesktopDock = (enabled: boolean) => {
    void persistDraftPatch(
      { showDesktopFooterDock: enabled },
      enabled ? "Barra de rodapé ativada também no computador." : "Barra de rodapé exibida apenas em ecrãs móveis.",
    );
  };

  const handleResetDefault = async () => {
    const resetConfig: SystemThemeConfig = { ...DEFAULT_SYSTEM_THEME };
    setDraft(resetConfig);
    setCustomUrlInput(resetConfig.loginBackgroundUrl);
    setSaving(true);
    try {
      const saved = await saveSystemTheme(
        resetConfig,
        currentUserData?.name || currentUserData?.email || "Administrador",
      );
      lastSavedTimestampRef.current = saved.updatedAt;
      if (onSetDarkMode) {
        onSetDarkMode(resolveSystemDarkPreference(resetConfig.appearanceMode));
      }
      showToast("Tema padrão (Deserto do Namibe — Angola) restaurado!");
    } catch (err: any) {
      showToast(err?.message || "Erro ao restaurar tema padrão.", "error");
    } finally {
      setSaving(false);
    }
  };

  const matchedPreset =
    SYSTEM_THEME_PRESETS.find((p) => p.id === draft.loginBackgroundPresetId) ||
    SYSTEM_THEME_PRESETS[0];
  const activePalette = SYSTEM_ACCENT_PALETTES[draft.accentColor] || SYSTEM_ACCENT_PALETTES.blue;
  const erpFooterEffect: SystemFooterEffect = draft.footerEffect || "liquid-glass";
  const portalFooterEffect: SystemFooterEffect = draft.portalFooterEffect || erpFooterEffect;
  const activeFooterEffect: SystemFooterEffect =
    footerTarget === "portal" ? portalFooterEffect : erpFooterEffect;
  const activeFooterMeta =
    FOOTER_EFFECT_OPTIONS.find((item) => item.id === activeFooterEffect) || FOOTER_EFFECT_OPTIONS[0];

  const buildSampleDockItems = (onSelectTab: (tabId: string) => void): FooterDockItem[] => [
    { id: "home", label: "Início", icon: <Home />, onClick: () => onSelectTab("home") },
    { id: "os", label: "OS", icon: <Wrench />, onClick: () => onSelectTab("os") },
    { id: "bookings", label: "Agenda", icon: <Calendar />, onClick: () => onSelectTab("bookings") },
    { id: "finance", label: "Caixa", icon: <Wallet />, onClick: () => onSelectTab("finance") },
    { id: "menu", label: "Menu", icon: <Menu />, onClick: () => onSelectTab("menu") },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Action Header */}
      <div
        className={`p-6 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
          darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className="p-2.5 rounded-2xl text-white shrink-0"
            style={{ backgroundColor: activePalette.c600 }}
          >
            <Palette size={20} />
          </div>
          <div>
            <h3 className={`text-base font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
              Tema do Sistema & Fundo de Acesso
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personalize a imagem de fundo das páginas de login, portal de atendimento e convites, além da paleta visual do ERP.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetDefault}
            disabled={saving || uploadingImage}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
              darkMode
                ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
                : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <RotateCcw size={14} />
            <span>Restaurar Padrão</span>
          </button>

          <button
            type="button"
            onClick={handleSaveTheme}
            disabled={saving || uploadingImage}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm transition-all active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: activePalette.c600 }}
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save size={15} />
            )}
            <span>{saving ? "A Guardar..." : "Guardar Tema"}</span>
          </button>
        </div>
      </div>

      {/* Live Preview + Overlay Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div
          className={`xl:col-span-7 p-6 rounded-3xl border space-y-4 shadow-sm ${
            darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Eye size={16} className="text-slate-400" />
              <h4 className={`text-xs font-black uppercase tracking-wider ${darkMode ? "text-white" : "text-slate-900"}`}>
                Pré-visualização em Tempo Real
              </h4>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setPreviewSurface("login")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  previewSurface === "login"
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Página de Login
              </button>
              <button
                type="button"
                onClick={() => setPreviewSurface("hub")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  previewSurface === "hub"
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Portal de Acesso
              </button>
            </div>
          </div>

          {/* Interactive Miniature Backdrop Preview */}
          <div className="relative h-64 sm:h-72 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center p-4 bg-slate-950">
            <div
              className="absolute inset-0"
              style={{ background: matchedPreset.gradientFallback }}
            />
            {draft.loginBackgroundUrl && (
              <img
                src={draft.loginBackgroundUrl}
                alt="Pré-visualização do fundo de acesso"
                referrerPolicy="no-referrer"
                className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-300 ${
                  draft.animateBackground !== false ? "animate-system-bg-pan" : ""
                }`}
                style={{
                  filter:
                    draft.backdropBlur > 0
                      ? `blur(${draft.backdropBlur}px) contrast(1.03) saturate(1.05)`
                      : "contrast(1.05) saturate(1.08)",
                  ...(draft.animateBackground === false && draft.backdropBlur > 0
                    ? { transform: "scale(1.04)" }
                    : {}),
                }}
              />
            )}
            <div
              className="absolute inset-0 transition-all duration-300"
              style={{
                background: `radial-gradient(ellipse at center, rgba(6, 11, 22, ${Math.max(0.05, draft.overlayOpacity * 0.5)}) 0%, rgba(5, 8, 16, ${Math.min(0.88, draft.overlayOpacity + 0.16)}) 100%)`,
              }}
            />

            {previewSurface === "login" ? (
              <div
                className={`relative z-10 w-64 rounded-2xl p-4 shadow-2xl border ${
                  draft.surfaceStyle === "solid"
                    ? darkMode
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-white border-slate-200 text-slate-900"
                    : darkMode
                      ? "bg-slate-900/82 backdrop-blur-xl border-white/15 text-white"
                      : "bg-white/88 backdrop-blur-xl border-white/80 text-slate-900"
                }`}
              >
                <div className="flex flex-col items-center text-center space-y-2">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-xs shadow-md"
                    style={{ backgroundColor: activePalette.c600 }}
                  >
                    AT
                  </div>
                  <div className="text-xs font-black uppercase tracking-tight">Ama Tec 365</div>
                  <div className="w-full h-7 rounded-lg bg-slate-500/15 border border-slate-400/20" />
                  <div
                    className="w-full h-7 rounded-lg flex items-center justify-center text-[10px] font-bold text-white"
                    style={{ backgroundColor: activePalette.c600 }}
                  >
                    Entrar no Sistema
                  </div>
                </div>
              </div>
            ) : (
              <div className="relative z-10 w-full max-w-sm space-y-3 text-center">
                <p className="text-sm font-black text-white tracking-tight">
                  Como podemos ajudar hoje?
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {["Portal Cliente", "Pracinha 365", "Assistência"].map((label) => (
                    <div
                      key={label}
                      className="rounded-xl p-2.5 bg-[#0E1729]/82 backdrop-blur-xl border border-white/15 text-left"
                    >
                      <div
                        className="w-5 h-5 rounded-md mb-1.5"
                        style={{ backgroundColor: activePalette.accent }}
                      />
                      <div className="text-[10px] font-bold text-white truncate">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Contrast & Blur Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600 dark:text-slate-300">Contraste da Camada (Overlay)</span>
                <span className="font-mono text-slate-500">{Math.round(draft.overlayOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.85}
                step={0.05}
                value={draft.overlayOpacity}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, overlayOpacity: parseFloat(e.target.value) }))
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600 dark:text-slate-300">Desfoque de Fundo (Blur)</span>
                <span className="font-mono text-slate-500">{draft.backdropBlur} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={draft.backdropBlur}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, backdropBlur: parseInt(e.target.value, 10) }))
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Appearance Mode, Accent Color & Scope */}
        <div
          className={`xl:col-span-5 p-6 rounded-3xl border space-y-6 shadow-sm ${
            darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
          }`}
        >
          <div>
            <h4 className={`text-xs font-black uppercase tracking-wider mb-3 ${darkMode ? "text-white" : "text-slate-900"}`}>
              Modo de Aparência
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "light" as SystemAppearanceMode, label: "Claro", icon: Sun },
                { id: "dark" as SystemAppearanceMode, label: "Escuro", icon: Moon },
                { id: "system" as SystemAppearanceMode, label: "Sistema", icon: Monitor },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = draft.appearanceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAppearanceChange(opt.id)}
                    className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                        : darkMode
                          ? "border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-800"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon size={16} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h4 className={`text-xs font-black uppercase tracking-wider mb-3 ${darkMode ? "text-white" : "text-slate-900"}`}>
              Cor de Destaque do Sistema
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(SYSTEM_ACCENT_PALETTES) as SystemAccentColor[]).map((key) => {
                const pal = SYSTEM_ACCENT_PALETTES[key];
                const selected = draft.accentColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, accentColor: key }))}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      selected
                        ? darkMode
                          ? "border-white/40 bg-slate-800 text-white"
                          : "border-slate-900 bg-slate-50 text-slate-900"
                        : darkMode
                          ? "border-slate-700 bg-slate-800/40 text-slate-300 hover:bg-slate-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 flex items-center justify-center text-white"
                      style={{ backgroundColor: pal.swatch }}
                    >
                      {selected && <Check size={10} />}
                    </span>
                    <span className="truncate">{pal.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h4 className={`text-xs font-black uppercase tracking-wider mb-3 ${darkMode ? "text-white" : "text-slate-900"}`}>
              Superfície dos Cartões
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "glass" as SystemSurfaceStyle, label: "Vidro Translúcido", desc: "Backdrop blur" },
                { id: "solid" as SystemSurfaceStyle, label: "Cartão Sólido", desc: "Máxima nitidez" },
              ].map((surf) => {
                const selected = draft.surfaceStyle === surf.id;
                return (
                  <button
                    key={surf.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, surfaceStyle: surf.id }))}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40"
                        : darkMode
                          ? "border-slate-700 bg-slate-800/40 hover:bg-slate-800"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <div className={`text-xs font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                      {surf.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{surf.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                  Movimento panorâmico horizontal
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Desloca suavemente a imagem de um lado para outro mantendo a nitidez.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.animateBackground !== false}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, animateBackground: e.target.checked }))
                }
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                  Aplicar no Portal de Acesso & Parceiros
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mostra o fundo no ecrã inicial, consulta OS e portal de parceiros.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.applyToPortalHub}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, applyToPortalHub: e.target.checked }))
                }
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                  Aplicar fundo subtil no ambiente ERP
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Estende uma camada suave do tema para a área interna após login.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.applyToWorkspace}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, applyToWorkspace: e.target.checked }))
                }
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Footer Dock Effects & Live Interactive Showcase */}
      <div
        className={`p-6 rounded-3xl border space-y-5 shadow-sm ${
          darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className="p-2.5 rounded-2xl text-white shrink-0"
              style={{ backgroundColor: activePalette.c600 }}
            >
              <Layers size={18} />
            </div>
            <div>
              <h4 className={`text-sm font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                Efeitos da Barra de Rodapé (Dock Animado)
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Escolha o efeito visual da barra de navegação inferior para o sistema móvel e Portal do Cliente. Clique nos ícones para testar ao vivo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label
              className={`flex items-center gap-3 px-4 py-2 rounded-2xl border cursor-pointer ${
                darkMode ? "bg-slate-800/70 border-slate-700" : "bg-slate-50 border-slate-200"
              }`}
            >
              <div>
                <p className={`text-xs font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                  Mostrar também no Desktop
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exibe a barra animada no computador
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.showDesktopFooterDock !== false}
                onChange={(e) => handleToggleDesktopDock(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={handleSaveTheme}
              disabled={saving || uploadingImage}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm transition-all active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: activePalette.c600 }}
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>{saving ? "A Guardar..." : "Guardar Efeito"}</span>
            </button>
          </div>
        </div>

        {/* Target Switcher: Sistema ERP vs Portais */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold self-start">
            <button
              type="button"
              onClick={() => setFooterTarget("erp")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                footerTarget === "erp"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Rodapé Sistema ERP ({FOOTER_EFFECT_OPTIONS.find((o) => o.id === erpFooterEffect)?.name})
            </button>
            <button
              type="button"
              onClick={() => setFooterTarget("portal")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                footerTarget === "portal"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Rodapé Portais ({FOOTER_EFFECT_OPTIONS.find((o) => o.id === portalFooterEffect)?.name})
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Pode definir o mesmo efeito ou um estilo diferente para o ERP e para o Portal do Cliente / Público.
          </p>
        </div>

        {/* Active Effect Spotlight Stage */}
        <div
          className="rounded-2xl p-5 border border-white/10 flex flex-col items-center justify-center gap-3 overflow-hidden"
          style={{
            background:
              "radial-gradient(600px 240px at 50% 0%, rgba(20, 184, 166, 0.16), transparent 65%), linear-gradient(135deg, #06141b 0%, #0a2029 52%, #051017 100%)",
          }}
        >
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-teal-200/80">
            <span>{footerTarget === "portal" ? "PORTAIS" : "SISTEMA ERP"}</span>
            <span>·</span>
            <span>{activeFooterMeta.numberLabel}</span>
            <span>·</span>
            <span className="text-white">{activeFooterMeta.name}</span>
          </div>
          <AnimatedFooterDock
            layoutScope="theme-settings-footer-hero"
            effect={activeFooterEffect}
            accentColor={draft.accentColor}
            darkMode={true}
            activeId={heroDockTab}
            items={buildSampleDockItems((tabId) => setHeroDockTab(tabId))}
          />
          <p className="text-[11px] text-slate-300/80 text-center">
            {activeFooterMeta.description}
          </p>
        </div>

        {/* All 7 Effects Interactive Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {FOOTER_EFFECT_OPTIONS.map((opt) => {
            const isSelected = activeFooterEffect === opt.id;
            const currentTab = cardDockTabs[opt.id] || "bookings";
            return (
              <div
                key={opt.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectFooterEffect(opt.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectFooterEffect(opt.id);
                  }
                }}
                className={`rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? "border-blue-600 ring-2 ring-blue-500/25 bg-blue-50/40 dark:bg-blue-950/20"
                    : darkMode
                      ? "border-slate-800 bg-slate-800/40 hover:border-slate-600"
                      : "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          isSelected
                            ? "bg-blue-600 text-white"
                            : darkMode
                              ? "bg-slate-700 text-slate-200"
                              : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {opt.numberLabel}
                      </span>
                      <h5 className={`text-xs font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {opt.name}
                      </h5>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {opt.description}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <Check size={12} />
                    </span>
                  )}
                </div>

                <div
                  className="rounded-xl px-1 pb-2 pt-0.5 border border-white/10"
                  style={{
                    background: "linear-gradient(145deg, #06141b 0%, #091d26 100%)",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <AnimatedFooterDock
                    compact
                    layoutScope={`theme-preview-${opt.id}`}
                    effect={opt.id}
                    accentColor={draft.accentColor}
                    darkMode={true}
                    activeId={currentTab}
                    items={buildSampleDockItems((tabId) => {
                      setCardDockTabs((prev) => ({ ...prev, [opt.id]: tabId }));
                      handleSelectFooterEffect(opt.id);
                    })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Presets Gallery + Custom Wallpaper Upload */}
      <div
        className={`p-6 rounded-3xl border space-y-5 shadow-sm ${
          darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ImageIcon size={18} className="text-slate-400" />
            <div>
              <h4 className={`text-sm font-black ${darkMode ? "text-white" : "text-slate-900"}`}>
                Galeria de Fundos & Imagem Personalizada
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Escolha um tema pronto ou carregue uma fotografia própria para a tela de acesso.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-white dark:bg-slate-800 hover:opacity-90 transition-all cursor-pointer shrink-0">
            <Upload size={14} />
            <span>{uploadingImage ? "A enviar imagem..." : "Carregar Nova Imagem"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUploadWallpaper}
              disabled={uploadingImage}
              className="hidden"
            />
          </label>
        </div>

        {/* Preset Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SYSTEM_THEME_PRESETS.map((preset) => {
            const isSelected = draft.loginBackgroundPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`group text-left rounded-2xl overflow-hidden border transition-all cursor-pointer ${
                  isSelected
                    ? "border-blue-600 ring-2 ring-blue-500/25"
                    : darkMode
                      ? "border-slate-700 hover:border-slate-500"
                      : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="relative h-28 w-full overflow-hidden bg-slate-950">
                  <div
                    className="absolute inset-0"
                    style={{ background: preset.gradientFallback }}
                  />
                  {preset.backgroundUrl && (
                    <img
                      src={preset.backgroundUrl}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                      <Check size={13} />
                    </span>
                  )}
                </div>
                <div className={`p-3 ${darkMode ? "bg-slate-800/70" : "bg-slate-50"}`}>
                  <p className={`text-xs font-bold truncate ${darkMode ? "text-white" : "text-slate-900"}`}>
                    {preset.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {preset.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Direct Image URL Input */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
          <div className="flex-1 space-y-1">
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Ou utilize um URL direto da imagem
            </label>
            <input
              type="text"
              value={customUrlInput}
              onChange={(e) => setCustomUrlInput(e.target.value)}
              placeholder="https://... ou /assets/..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium outline-none ${
                darkMode
                  ? "bg-slate-800 border-slate-700 text-white"
                  : "bg-slate-50 border-slate-200 text-slate-900"
              }`}
            />
          </div>
          <button
            type="button"
            onClick={handleApplyUrlInput}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              darkMode
                ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
                : "bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200"
            }`}
          >
            <Sparkles size={14} />
            <span>Aplicar URL</span>
          </button>
        </div>
      </div>
    </div>
  );
};
