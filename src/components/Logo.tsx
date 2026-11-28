import React, { useState } from "react";

export interface LogoProps {
  size?: "small" | "large" | "medium";
  className?: string;
  alt?: string;
  showLink?: boolean;
}

export function Logo({
  size = "small",
  className = "",
  alt = "Ama Tec Logo",
  showLink = false,
}: LogoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [currentSrc, setCurrentSrc] = useState("/icon-512.png");

  const sizeClasses = {
    small: "w-10 h-10 rounded-xl",
    medium: "w-14 h-14 rounded-xl",
    large: "w-24 h-24 sm:w-28 sm:h-28 rounded-2xl",
  };

  const handleImageError = () => {
    if (currentSrc === "/icon-512.png") {
      setCurrentSrc("/logo.svg");
    } else if (currentSrc === "/logo.svg") {
      setCurrentSrc("/icon-192.png");
    } else {
      setImageFailed(true);
    }
  };

  // Inline SVG Vector Fallback with pristine AmaTec Circuit 'A'
  const fallbackSvg = (
    <svg
      viewBox="0 0 512 512"
      className={`object-contain block shrink-0 ${sizeClasses[size] || sizeClasses.small} ${className}`}
      aria-label={alt}
      role="img"
    >
      <defs>
        <linearGradient id="amatacLogoBgGrad" x1="10%" y1="5%" x2="90%" y2="95%">
          <stop offset="0%" stopColor="#14263b" />
          <stop offset="25%" stopColor="#11384e" />
          <stop offset="55%" stopColor="#0b586d" />
          <stop offset="85%" stopColor="#067e8f" />
          <stop offset="100%" stopColor="#019aa6" />
        </linearGradient>
        <filter id="amatacLogoNodeShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#021017" floodOpacity="0.45" />
        </filter>
      </defs>
      <rect width="512" height="512" rx="112" ry="112" fill="url(#amatacLogoBgGrad)" />
      <g
        filter="url(#amatacLogoNodeShadow)"
        stroke="#FFFFFF"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#FFFFFF"
      >
        <line x1="256" y1="172" x2="174" y2="345" />
        <line x1="270" y1="200" x2="338" y2="345" />
        <line x1="228" y1="292" x2="258" y2="228" />
        <polyline points="202,345 220,308 292,308 310,345" fill="none" />
        <circle cx="256" cy="172" r="13.5" stroke="none" />
        <circle cx="270" cy="200" r="13.5" stroke="none" />
        <circle cx="228" cy="292" r="13.5" stroke="none" />
        <circle cx="174" cy="345" r="13.5" stroke="none" />
        <circle cx="202" cy="345" r="13.5" stroke="none" />
        <circle cx="310" cy="345" r="13.5" stroke="none" />
        <circle cx="338" cy="345" r="13.5" stroke="none" />
      </g>
    </svg>
  );

  const imageElement = imageFailed ? (
    fallbackSvg
  ) : (
    <img
      src={currentSrc}
      alt={alt}
      className={`object-contain block shrink-0 ${sizeClasses[size] || sizeClasses.small} ${className}`}
      referrerPolicy="no-referrer"
      loading="eager"
      onError={handleImageError}
    />
  );

  if (showLink) {
    return (
      <a href="/" className="inline-flex items-center justify-center shrink-0" title="Ama Tec">
        {imageElement}
      </a>
    );
  }

  return (
    <div id="erp-logo-container" className="inline-flex items-center justify-center shrink-0">
      {imageElement}
    </div>
  );
}
