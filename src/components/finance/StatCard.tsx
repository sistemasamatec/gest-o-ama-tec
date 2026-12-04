import React from "react";
import { motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

export interface StatCardProps {
  id?: string;
  label: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  delta?: number | null;
  deltaSuffix?: string;
  deltaLabel?: string;
  isPositiveGood?: boolean;
  accent?: "primary" | "success" | "danger" | "indigo" | "amber";
  className?: string;
}

const ACCENT_STYLES: Record<NonNullable<StatCardProps["accent"]>, string> = {
  primary:
    "bg-brand-accent/12 dark:bg-brand-accent/20 text-brand-600 dark:text-sky-300 border-brand-accent/25",
  success:
    "bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/25",
  danger:
    "bg-red-500/12 dark:bg-red-500/20 text-red-600 dark:text-red-300 border-red-500/25",
  indigo:
    "bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border-indigo-500/25",
  amber:
    "bg-amber-500/12 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/25",
};

export const StatCard: React.FC<StatCardProps> = ({
  id,
  label,
  value,
  subtitle,
  icon,
  delta,
  deltaSuffix = "%",
  deltaLabel = "vs mês anterior",
  isPositiveGood = true,
  accent = "primary",
  className = "",
}) => {
  const hasDelta = delta !== undefined && delta !== null && !Number.isNaN(delta);
  const isZero = hasDelta && Math.abs(delta!) < 0.05;
  const isUp = hasDelta && delta! > 0;
  const isGood = isZero ? null : isUp ? isPositiveGood : !isPositiveGood;

  const badgeTone = !hasDelta || isZero
    ? "bg-slate-900/5 dark:bg-white/8 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-white/10"
    : isGood
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
      : "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/25";

  return (
    <motion.div
      id={id}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-shadow duration-200 hover:border-brand-accent/35 dark:hover:border-sky-400/35 hover:shadow-[0_14px_30px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_16px_36px_rgba(2,6,23,0.55)] min-w-0 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
            {label}
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-display font-black tracking-tight text-slate-900 dark:text-white tabular-nums truncate">
            {value}
          </p>
        </div>

        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${ACCENT_STYLES[accent]}`}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
        {subtitle ? (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {subtitle}
          </span>
        ) : (
          <span />
        )}

        {hasDelta && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${badgeTone}`}
            title={deltaLabel}
          >
            {isZero ? (
              <Minus size={12} />
            ) : isUp ? (
              <ArrowUpRight size={12} />
            ) : (
              <ArrowDownRight size={12} />
            )}
            <span>
              {isUp ? "+" : ""}
              {delta!.toFixed(1)}
              {deltaSuffix}
            </span>
          </span>
        )}
      </div>
    </motion.div>
  );
};
