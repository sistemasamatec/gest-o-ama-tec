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
      className={`flex flex-col items-center gap-[4px] transition-all duration-300 relative py-2 px-3 rounded-xl cursor-pointer hover:scale-105 ${active ? "text-brand-accent" : darkMode ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-slate-900"}`}
    >
      <div
        className={`transition-all duration-300 ${active ? "-translate-y-1 drop-shadow-md text-brand-accent" : "opacity-80"}`}
        style={{ width: "22px", height: "22px", display: "flex", justifyContent: "center", alignItems: "center" }}
      >
        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { size: 22 }) : icon}
      </div>
      <span
        className={`text-[12px] font-[500] tracking-[0.2px] transition-all ${active ? "opacity-100 font-[600]" : "opacity-70"}`}
      >
        {label}
      </span>
      {active && (
        <motion.div
           layoutId="nav-indicator"
           className="absolute -bottom-[2px] w-1.5 h-1.5 bg-brand-accent rounded-full"
           transition={{ type: "spring", stiffness: 300, damping: 20 }}
        />
      )}
    </button>
  );
}
