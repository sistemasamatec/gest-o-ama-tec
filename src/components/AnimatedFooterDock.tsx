import React from "react";
import { motion } from "motion/react";
import type { SystemAccentColor, SystemFooterEffect } from "../types";
import { SYSTEM_ACCENT_PALETTES } from "../lib/systemTheme";

export interface FooterDockItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  title?: string;
}

interface AnimatedFooterDockProps {
  items: FooterDockItem[];
  activeId: string;
  effect?: SystemFooterEffect;
  accentColor?: SystemAccentColor;
  darkMode?: boolean;
  layoutScope?: string;
  compact?: boolean;
  className?: string;
}

const SPRING_TRANSITION = {
  type: "spring" as const,
  stiffness: 380,
  damping: 28,
  mass: 0.8,
};

export const AnimatedFooterDock: React.FC<AnimatedFooterDockProps> = React.memo(({
  items,
  activeId,
  effect = "liquid-glass",
  accentColor = "blue",
  darkMode = true,
  layoutScope = "main-dock",
  compact = false,
  className = "",
}) => {
  const palette = SYSTEM_ACCENT_PALETTES[accentColor] || SYSTEM_ACCENT_PALETTES.blue;
  const accentHex = palette.accent;
  const ringRgb = palette.ringRgb;

  // Use rich dark glass surfaces for neon effects so glow, beam & wave shine clearly even in light mode
  const isNeonDock =
    effect === "dark-neon-lens" ||
    effect === "neon-wave" ||
    effect === "spotlight" ||
    effect === "bounce" ||
    effect === "floating-button";

  const dockBgHex = darkMode || isNeonDock ? "#091821" : "#f8fafc";

  const blurClass = compact ? "" : "backdrop-blur-xl";
  const dockContainerClass =
    effect === "neon-wave"
      ? `bg-[#091821]/95 ${blurClass}`
      : isNeonDock
        ? `bg-[#091821]/92 ${blurClass}`
        : darkMode
          ? `bg-[#0f172a]/88 ${blurClass}`
          : `bg-white/90 ${blurClass}`;

  const dockBorderStyle: React.CSSProperties =
    effect === "neon-wave"
      ? {
          border: `1.5px solid rgba(${ringRgb}, 0.72)`,
          boxShadow: compact
            ? `0 6px 16px -6px rgba(2, 6, 23, 0.65), 0 0 10px -4px rgba(${ringRgb}, 0.3)`
            : `0 12px 34px -8px rgba(2, 6, 23, 0.72), 0 0 18px -4px rgba(${ringRgb}, 0.35), inset 0 1px 0 rgba(${ringRgb}, 0.25)`,
        }
      : isNeonDock
        ? {
            border: `1px solid rgba(${ringRgb}, 0.28)`,
            boxShadow: compact
              ? "0 6px 16px -6px rgba(2, 6, 23, 0.6)"
              : "0 14px 36px -10px rgba(2, 6, 23, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.10)",
          }
        : darkMode
          ? {
              border: "1px solid rgba(255, 255, 255, 0.16)",
              boxShadow: compact
                ? "0 6px 16px -6px rgba(2, 6, 23, 0.6)"
                : "0 14px 36px -10px rgba(2, 6, 23, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
            }
          : {
              border: "1px solid rgba(255, 255, 255, 0.92)",
              boxShadow: compact
                ? "0 6px 16px -6px rgba(15, 23, 42, 0.14)"
                : "0 14px 34px -10px rgba(15, 23, 42, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
            };

  const useDarkText = !darkMode && !isNeonDock;

  return (
    <div className={`w-full overflow-x-auto no-scrollbar pt-6 pb-1 px-2 flex justify-center ${className}`}>
      <div
        className={`relative inline-flex items-center rounded-full ${
          compact ? "px-1.5 py-1.5 gap-0.5" : "px-2.5 py-2 gap-1 sm:gap-1.5"
        } transition-colors duration-200 ${dockContainerClass}`}
        style={dockBorderStyle}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          const iconSize = compact ? 16 : 20;
          const renderedIcon = React.isValidElement(item.icon)
            ? React.cloneElement(item.icon as React.ReactElement<any>, { size: iconSize })
            : item.icon;

          const baseTextClass = isActive
            ? useDarkText
              ? "text-slate-900"
              : "text-white"
            : useDarkText
              ? "text-slate-500 hover:text-slate-800"
              : "text-slate-300/75 hover:text-white";

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.title || item.label}
              className={`relative flex flex-col items-center justify-center cursor-pointer select-none whitespace-nowrap rounded-full transition-colors duration-150 ${
                compact ? "min-w-[52px] px-2 py-1.5" : "min-w-[64px] sm:min-w-[74px] px-2.5 sm:px-3 py-1.5"
              } ${baseTextClass}`}
            >
              {/* 1. LIQUID GLASS */}
              {effect === "liquid-glass" && isActive && (
                <motion.div
                  layoutId={`${layoutScope}-liquid-glass`}
                  transition={SPRING_TRANSITION}
                  className="absolute inset-0.5 rounded-full pointer-events-none"
                  style={{
                    background: darkMode
                      ? `linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(${ringRgb}, 0.24) 100%)`
                      : `linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(${ringRgb}, 0.16) 100%)`,
                    border: darkMode
                      ? "1px solid rgba(255, 255, 255, 0.42)"
                      : `1px solid rgba(${ringRgb}, 0.42)`,
                    boxShadow: `0 6px 18px -4px rgba(${ringRgb}, 0.35), inset 0 1px 1px rgba(255,255,255,0.55)`,
                  }}
                />
              )}

              {/* 2. DARK NEON LENS */}
              {effect === "dark-neon-lens" && isActive && (
                <motion.div
                  layoutId={`${layoutScope}-dark-neon-lens`}
                  transition={SPRING_TRANSITION}
                  className="absolute inset-0.5 rounded-full pointer-events-none"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, rgba(${ringRgb}, 0.42) 0%, rgba(${ringRgb}, 0.12) 72%, transparent 100%)`,
                    border: `1.5px solid rgba(${ringRgb}, 0.92)`,
                    boxShadow: `0 0 18px rgba(${ringRgb}, 0.55), inset 0 0 10px rgba(${ringRgb}, 0.25)`,
                  }}
                />
              )}

              {/* 4. NEON WAVE CREST */}
              {effect === "neon-wave" && isActive && (
                <motion.div
                  layoutId={`${layoutScope}-neon-wave`}
                  transition={SPRING_TRANSITION}
                  className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
                    compact ? "-top-[13px] w-[66px] h-[14px]" : "-top-[15px] w-[86px] h-[16px]"
                  }`}
                >
                  <svg
                    viewBox="0 0 88 16"
                    className="w-full h-full overflow-visible"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M 0 14.5 C 20 14.5, 26 2, 44 2 C 62 2, 68 14.5, 88 14.5 L 88 16 L 0 16 Z"
                      fill={dockBgHex}
                    />
                    <path
                      d="M 0 14.5 C 20 14.5, 26 2, 44 2 C 62 2, 68 14.5, 88 14.5"
                      fill="none"
                      stroke={accentHex}
                      strokeWidth="2"
                      strokeLinecap="round"
                      style={
                        compact
                          ? undefined
                          : {
                              filter: `drop-shadow(0 0 6px rgba(${ringRgb}, 0.95))`,
                            }
                      }
                    />
                  </svg>
                </motion.div>
              )}

              {/* 5. SPOTLIGHT TOP BAR + CONICAL BEAM */}
              {effect === "spotlight" && isActive && (
                <>
                  <motion.div
                    layoutId={`${layoutScope}-spotlight-bar`}
                    transition={SPRING_TRANSITION}
                    className="absolute -top-[1px] left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full pointer-events-none"
                    style={{
                      backgroundColor: accentHex,
                      boxShadow: `0 0 12px rgba(${ringRgb}, 0.95)`,
                    }}
                  />
                  <motion.div
                    layoutId={`${layoutScope}-spotlight-beam`}
                    transition={SPRING_TRANSITION}
                    className="absolute top-[2px] bottom-0 left-1/2 -translate-x-1/2 w-16 pointer-events-none"
                    style={{
                      clipPath: "polygon(28% 0%, 72% 0%, 100% 100%, 0% 100%)",
                      background: `linear-gradient(180deg, rgba(${ringRgb}, 0.44) 0%, rgba(${ringRgb}, 0.14) 68%, transparent 100%)`,
                    }}
                  />
                </>
              )}

              {/* 6. FLOATING BUTTON ORB */}
              {effect === "floating-button" && isActive && (
                <motion.div
                  layoutId={`${layoutScope}-floating-btn`}
                  transition={SPRING_TRANSITION}
                  className={`absolute left-1/2 -translate-x-1/2 rounded-full pointer-events-none ${
                    compact ? "-top-3.5 w-8 h-8" : "-top-4.5 w-10 h-10"
                  }`}
                  style={{
                    background: `radial-gradient(circle at 35% 28%, rgba(255,255,255,0.45) 0%, ${accentHex} 45%, rgba(${ringRgb}, 0.96) 100%)`,
                    border: "1.5px solid rgba(255,255,255,0.75)",
                    boxShadow: `0 8px 22px rgba(${ringRgb}, 0.7), 0 0 12px rgba(${ringRgb}, 0.45)`,
                  }}
                />
              )}

              {/* 3. BOUNCE ORB */}
              {effect === "bounce" && isActive && (
                <motion.div
                  layoutId={`${layoutScope}-bounce-orb`}
                  transition={{ type: "spring", stiffness: 460, damping: 20 }}
                  className={`absolute left-1/2 -translate-x-1/2 rounded-full pointer-events-none ${
                    compact ? "-top-5 w-8 h-8" : "-top-6 w-10 h-10"
                  }`}
                  style={{
                    background: `radial-gradient(circle at 50% 45%, rgba(${ringRgb}, 0.36) 0%, #091821 92%)`,
                    border: `1.5px solid ${accentHex}`,
                    boxShadow: `0 6px 18px rgba(${ringRgb}, 0.55)`,
                  }}
                />
              )}

              {/* ICON */}
              <motion.div
                className="relative z-10 flex items-center justify-center"
                animate={
                  isActive
                    ? effect === "bounce"
                      ? { y: compact ? -18 : -23, scale: 1.08 }
                      : effect === "floating-button"
                        ? { y: compact ? -10 : -14, scale: 1.08 }
                        : effect === "neon-wave"
                          ? { y: -5, scale: 1.08 }
                          : effect === "liquid-glass" || effect === "dark-neon-lens"
                            ? { y: -1, scale: 1.08 }
                            : { y: -1, scale: 1.04 }
                    : { y: 0, scale: 1 }
                }
                transition={SPRING_TRANSITION}
                style={{
                  color:
                    isActive && (effect === "neon-wave" || effect === "spotlight" || effect === "bounce" || effect === "dark-neon-lens")
                      ? "#ffffff"
                      : undefined,
                  filter:
                    !compact && isActive && isNeonDock
                      ? `drop-shadow(0 0 8px rgba(${ringRgb}, 0.75))`
                      : undefined,
                }}
              >
                {renderedIcon}
              </motion.div>

              {/* LABEL */}
              <span
                className={`relative z-10 mt-1 truncate max-w-[68px] transition-all duration-200 ${
                  compact ? "text-[9px]" : "text-[10px]"
                } ${
                  isActive
                    ? effect === "bounce"
                      ? "opacity-0"
                      : "font-bold opacity-100"
                    : "font-medium opacity-75"
                }`}
              >
                {item.label}
              </span>

              {/* BOUNCE BOTTOM DOT */}
              {effect === "bounce" && isActive && (
                <motion.span
                  layoutId={`${layoutScope}-bounce-dot`}
                  transition={SPRING_TRANSITION}
                  className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full pointer-events-none"
                  style={{
                    backgroundColor: accentHex,
                    boxShadow: `0 0 8px rgba(${ringRgb}, 0.95)`,
                  }}
                />
              )}

              {/* CLASSIC BOTTOM BAR */}
              {effect === "classic" && isActive && (
                <motion.span
                  layoutId={`${layoutScope}-classic-bar`}
                  transition={SPRING_TRANSITION}
                  className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-1 rounded-full pointer-events-none"
                  style={{ backgroundColor: accentHex }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});
