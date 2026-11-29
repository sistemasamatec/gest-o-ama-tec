import React, { useState } from "react";
import { Star } from "lucide-react";
import { STAR_LABELS } from "./reviewsApi";

interface StarDisplayProps {
  value: number; // 0..5, aceita décimas
  size?: number;
  className?: string;
}

/** Estrelas só de leitura com preenchimento parcial (ex.: 4,7). */
export function StarDisplay({ value, size = 14, className = "" }: StarDisplayProps) {
  const v = Math.max(0, Math.min(5, value || 0));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${v.toFixed(1)} de 5 estrelas`} role="img">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, v - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-slate-300 dark:text-slate-600" />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star size={size} className="text-amber-400 fill-amber-400" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

interface StarInputProps {
  value: number;
  onChange: (v: number) => void;
  size?: number;
  label: string;
  showCaption?: boolean;
  disabled?: boolean;
}

/** Estrelas interativas acessíveis (toque, rato e teclado). */
export function StarInput({ value, onChange, size = 32, label, showCaption = true, disabled }: StarInputProps) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div>
      <div role="radiogroup" aria-label={label} className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} ${i === 1 ? "estrela" : "estrelas"} — ${STAR_LABELS[i]}`}
            disabled={disabled}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(i)}
            className="p-1 rounded-lg transition-transform active:scale-90 hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-50"
          >
            <Star
              size={size}
              className={i <= shown ? "text-amber-400 fill-amber-400" : "text-slate-300 dark:text-slate-600"}
            />
          </button>
        ))}
      </div>
      {showCaption && (
        <p className="text-xs font-bold mt-1 min-h-[1rem] text-slate-500 dark:text-slate-400">
          {shown ? STAR_LABELS[shown] : "Toque numa estrela para classificar"}
        </p>
      )}
    </div>
  );
}
