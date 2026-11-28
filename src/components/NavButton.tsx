import React from "react";
import { motion } from "motion/react";

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  darkMode?: boolean;
}

export function NavButton({
  active,
  onClick,
  icon,
  label,
  darkMode,
}: NavButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-[4px] transition-all duration-300 relative py-1.5 px-3 rounded-2xl cursor-pointer whitespace-nowrap ${
        active
          ? "text-brand-accent bg-brand-accent/12 dark:bg-brand-accent/18 border border-brand-accent/25 shadow-xs"
          : darkMode
            ? "text-slate-400 hover:text-slate-200 border border-transparent"
            : "text-slate-500 hover:text-slate-900 border border-transparent"
      }`}
    >
      <div
        className={`transition-all duration-300 ${active ? "-translate-y-0.5 drop-shadow-md text-brand-accent" : "opacity-80"}`}
        style={{ width: "22px", height: "22px", display: "flex", justifyContent: "center", alignItems: "center" }}
      >
        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { size: 22 }) : icon}
      </div>
      <span
        className={`text-[11px] font-[500] tracking-[0.2px] transition-all ${active ? "opacity-100 font-[700]" : "opacity-75"}`}
      >
        {label}
      </span>
      {active && (
        <motion.div
           layoutId="nav-indicator"
           className="absolute -bottom-[2px] w-4 h-1 bg-brand-accent rounded-full"
           transition={{ type: "spring", stiffness: 300, damping: 20 }}
        />
      )}
    </button>
  );
}
