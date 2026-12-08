import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ClipboardList,
  ShoppingCart,
  Wrench,
  ArrowRight,
  Sun,
  Moon,
  Phone,
  MapPin,
  Headphones,
  Lock,
  Tv,
  ExternalLink,
  Home,
  Building2,
} from "lucide-react";
import { Logo } from "./Logo";
import { FEATURED_REPAIRED_EQUIPMENT } from "../data/equipmentCategories";
import { useSystemTheme } from "../lib/systemTheme";
import { SystemThemeBackdrop } from "./SystemThemeBackdrop";
import { AnimatedFooterDock } from "./AnimatedFooterDock";

interface ClientWelcomeHubProps {
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export function ClientWelcomeHub({
  darkMode: externalDarkMode,
  onToggleDarkMode,
}: ClientWelcomeHubProps) {
  const systemTheme = useSystemTheme();
  const [activeDockTab, setActiveDockTab] = useState<string>("hub");
  const [internalDarkMode, setInternalDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem("darkMode");
      return saved ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const darkMode =
    externalDarkMode !== undefined ? externalDarkMode : internalDarkMode;

  const toggleDarkMode = () => {
    if (onToggleDarkMode) {
      onToggleDarkMode();
    } else {
      const next = !internalDarkMode;
      setInternalDarkMode(next);
      try {
        localStorage.setItem("darkMode", JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      if (next) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  };

  const navigateTo = (path: string) => {
    window.location.hash = path;
  };

  // Cursor follow spotlight effect for cards
  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    card.style.setProperty("--mx", `${x}%`);
    card.style.setProperty("--my", `${y}%`);
  };

  return (
    <div
      id="client-welcome-hub"
      className="min-h-screen relative flex flex-col justify-between overflow-x-hidden selection:bg-[#39E7FF] selection:text-[#04121a] bg-[#050810] text-[#EEF3FB] font-sans"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {systemTheme.applyToPortalHub ? (
        <SystemThemeBackdrop theme={systemTheme} darkMode={true} variant="hub" />
      ) : (
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            background: `
              radial-gradient(1100px 700px at 18% -10%, rgba(76, 124, 255, 0.20), transparent 60%),
              radial-gradient(900px 620px at 88% 8%, rgba(57, 231, 255, 0.14), transparent 55%),
              linear-gradient(180deg, #0A1120 0%, #050810 40%)
            `,
          }}
        />
      )}

      {/* Grid veil subtle overlay */}
      <div
        className={`fixed inset-0 pointer-events-none z-0 ${systemTheme.applyToPortalHub ? "opacity-[0.06]" : "opacity-20"}`}
        style={{
          backgroundImage: `
            linear-gradient(rgba(148, 168, 204, 0.14) 1px, transparent 1px),
            linear-gradient(90deg, rgba(148, 168, 204, 0.14) 1px, transparent 1px)
          `,
          backgroundSize: "64px 64px",
          maskImage:
            "radial-gradient(900px 500px at 50% 0%, #000 0%, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(900px 500px at 50% 0%, #000 0%, transparent 75%)",
        }}
      />

      {/* Custom Keyframe Styles for Signature Radar Ring & Pulse */}
      <style>{`
        @keyframes amatec-ripple {
          0% { transform: scale(0.86); opacity: 0.85; }
          75% { opacity: 0; }
          100% { transform: scale(1.38); opacity: 0; }
        }
        @keyframes amatec-pulse-dot {
          0% { box-shadow: 0 0 0 0 rgba(57, 231, 255, 0.65); }
          70% { box-shadow: 0 0 0 8px rgba(57, 231, 255, 0); }
          100% { box-shadow: 0 0 0 0 rgba(57, 231, 255, 0); }
        }
        .animate-amatec-ripple-1 {
          animation: amatec-ripple 2.6s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
        }
        .animate-amatec-ripple-2 {
          animation: amatec-ripple 2.6s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
          animation-delay: 1.3s;
        }
        .animate-amatec-pulse-dot {
          animation: amatec-pulse-dot 2.2s infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-amatec-ripple-1,
          .animate-amatec-ripple-2,
          .animate-amatec-pulse-dot {
            animation: none !important;
          }
        }
      `}</style>

      {/* Header Bar */}
      <header
        id="client-hub-header"
        className="sticky top-0 z-40 w-full bg-[#060A14]/75 backdrop-blur-xl border-b border-[rgba(148,168,204,0.14)] transition-colors"
      >
        <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          {/* Brand mark */}
          <div className="flex items-center gap-3 min-w-0">
            <Logo
              size="small"
              className="shadow-[0_8px_24px_-8px_rgba(57,231,255,0.55)] border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-bold tracking-tight text-[#EEF3FB] font-['Space_Grotesk']">
                  AMA TEC 365
                </span>
                <span className="text-[10px] font-medium font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#39E7FF]/10 text-[#39E7FF] border border-[#39E7FF]/30">
                  Atendimento
                </span>
              </div>
              <p className="text-[11px] text-[#6B788F] font-medium truncate">
                Portal de Serviços e Comércio Geral
              </p>
            </div>
          </div>

          {/* Header Controls */}
          <div className="flex items-center gap-2">
            <button
              id="client-hub-theme-toggle"
              type="button"
              onClick={toggleDarkMode}
              aria-label="Alternar tema"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#AAB6CC] border border-[rgba(148,168,204,0.14)] bg-[#0E1729] hover:text-[#EEF3FB] hover:border-[rgba(148,168,204,0.28)] hover:-translate-y-0.5 transition-all duration-200"
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Hub */}
      <main
        id="client-hub-main"
        className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 flex flex-col justify-center relative z-10"
      >
        {/* Hero Section */}
        <section className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 flex flex-col items-center">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-2 text-[11px] font-mono tracking-[0.14em] uppercase text-[#1FB8CC] mb-4"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#39E7FF] animate-amatec-pulse-dot" />
            <span>Estado do sistema — operacional</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="text-3xl sm:text-4xl md:text-5xl lg:text-[46px] font-bold tracking-tight text-[#EEF3FB] leading-[1.12] mb-4 font-['Space_Grotesk'] max-w-[18ch] [text-wrap:balance]"
          >
            Como podemos{" "}
            <span className="bg-gradient-to-r from-[#39E7FF] via-[#7CF2FF] to-[#4C7CFF] bg-clip-text text-transparent">
              ajudar
            </span>{" "}
            hoje?
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="text-sm sm:text-base text-[#AAB6CC] leading-relaxed max-w-2xl mb-8"
          >
            Consulte o estado da sua Ordem de Serviço, explore a nossa pracinha de
            equipamentos e produtos, ou solicite assistência técnica especializada
            — tudo num só lugar.
          </motion.p>

          {/* Signature Radar Button CTA */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="relative inline-flex mb-3 group"
          >
            {/* Animated Radar Pulse Rings */}
            <div className="absolute -inset-3.5 rounded-full pointer-events-none">
              <div className="absolute inset-0 rounded-full border-[1.5px] border-[#39E7FF]/60 animate-amatec-ripple-1" />
              <div className="absolute inset-0 rounded-full border-[1.5px] border-[#39E7FF]/60 animate-amatec-ripple-2" />
            </div>

            <button
              id="hero-portal-primary-btn"
              type="button"
              onClick={() => navigateTo("#/portal")}
              className="relative z-10 inline-flex items-center gap-2.5 px-8 py-4 rounded-full font-semibold text-base text-[#04121a] bg-gradient-to-r from-[#39E7FF] via-[#7CF2FF] to-[#4C7CFF] bg-[length:200%_100%] shadow-[0_14px_34px_-12px_rgba(57,231,255,0.65),inset_0_2px_0_rgba(255,255,255,0.35)] hover:shadow-[0_20px_42px_-12px_rgba(57,231,255,0.85),inset_0_2px_0_rgba(255,255,255,0.45)] hover:-translate-y-1 hover:scale-[1.02] active:translate-y-0 active:scale-[0.98] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] font-['Space_Grotesk'] cursor-pointer"
            >
              <span>Aceder ao Portal</span>
              <ArrowRight
                size={18}
                className="group-hover:translate-x-1.5 transition-transform duration-200"
              />
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="text-xs text-[#6B788F] font-normal"
          >
            Acesso rápido com os 4 últimos dígitos do seu contacto — sem senha
            para memorizar.
          </motion.div>
        </section>

        {/* 3 Main Access Cards Grid */}
        <div
          id="client-hub-cards-grid"
          className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6 mb-10"
        >
          {/* Card 1: Portal do Cliente */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            onMouseMove={handleCardMouseMove}
            onClick={() => navigateTo("#/portal")}
            className="group cursor-pointer relative overflow-hidden rounded-2xl p-6 sm:p-7 border border-[rgba(148,168,204,0.22)] bg-[#0E1729]/82 backdrop-blur-xl hover:border-[#39E7FF]/45 hover:-translate-y-1.5 hover:shadow-[0_22px_44px_-22px_rgba(57,231,255,0.28)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col justify-between"
          >
            {/* Cursor spotlight layer */}
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
              style={{
                background:
                  "radial-gradient(360px 180px at var(--mx, 50%) var(--my, 0%), rgba(57, 231, 255, 0.14), transparent 65%)",
              }}
            />

            <div className="relative z-10">
              <div className="flex items-start justify-between mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#4C7CFF]/15 border border-[#4C7CFF]/30 text-[#4C7CFF] flex items-center justify-center group-hover:-rotate-6 group-hover:scale-105 transition-transform duration-300">
                  <ClipboardList size={22} />
                </div>
                <span className="text-[10px] font-medium font-mono uppercase tracking-wider px-2 py-1 rounded-md text-[#AAB6CC] border border-[rgba(148,168,204,0.14)] bg-[#0E1729]/60">
                  Acompanhamento
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-semibold text-[#EEF3FB] mb-2 font-['Space_Grotesk'] group-hover:text-[#39E7FF] transition-colors">
                Portal do Cliente
              </h2>
              <p className="text-xs sm:text-[13.5px] text-[#AAB6CC] leading-relaxed mb-6">
                Consulte o estado da sua Ordem de Serviço, aprove orçamentos,
                descarregue relatórios técnicos e visualize faturas em tempo
                real.
              </p>
            </div>

            <div className="relative z-10 pt-4 border-t border-[rgba(148,168,204,0.1)] flex items-center justify-between text-[#39E7FF] font-semibold text-xs sm:text-[13.5px]">
              <span>Aceder ao Portal</span>
              <ArrowRight
                size={16}
                className="group-hover:translate-x-1.5 transition-transform duration-200"
              />
            </div>
          </motion.div>

          {/* Card 2: Pracinha Ama Tec 365 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onMouseMove={handleCardMouseMove}
            onClick={() => navigateTo("#/mercado")}
            className="group cursor-pointer relative overflow-hidden rounded-2xl p-6 sm:p-7 border border-[rgba(57,231,255,0.30)] bg-[#0E1729]/82 backdrop-blur-xl hover:border-[#39E7FF]/60 hover:-translate-y-1.5 hover:shadow-[0_22px_44px_-22px_rgba(57,231,255,0.35)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col justify-between"
          >
            {/* Cursor spotlight layer */}
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
              style={{
                background:
                  "radial-gradient(360px 180px at var(--mx, 50%) var(--my, 0%), rgba(57, 231, 255, 0.18), transparent 65%)",
              }}
            />

            <div className="relative z-10">
              <div className="flex items-start justify-between mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#39E7FF]/15 border border-[#39E7FF]/35 text-[#39E7FF] flex items-center justify-center group-hover:-rotate-6 group-hover:scale-105 transition-transform duration-300 shadow-sm shadow-[#39E7FF]/10">
                  <ShoppingCart size={22} />
                </div>
                <span className="text-[10px] font-bold font-mono uppercase tracking-wider px-2 py-1 rounded-md text-[#04121a] bg-gradient-to-r from-[#39E7FF] to-[#4C7CFF]">
                  Pracinha 365
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-semibold text-[#EEF3FB] mb-2 font-['Space_Grotesk'] group-hover:text-[#39E7FF] transition-colors">
                Pracinha Ama Tec 365
              </h2>
              <p className="text-xs sm:text-[13.5px] text-[#AAB6CC] leading-relaxed mb-6">
                Catálogo comercial com computadores, impressoras, redes, CCTV,
                energia solar, eletrodomésticos, veículos e ferramentas com
                carrinho e encomendas diretas.
              </p>
            </div>

            <div className="relative z-10 pt-4 border-t border-[rgba(148,168,204,0.1)] flex items-center justify-between text-[#39E7FF] font-semibold text-xs sm:text-[13.5px]">
              <span>Ver Artigos & Equipamentos</span>
              <ArrowRight
                size={16}
                className="group-hover:translate-x-1.5 transition-transform duration-200"
              />
            </div>
          </motion.div>

          {/* Card 3: Solicitar Serviços Técnicos */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onMouseMove={handleCardMouseMove}
            onClick={() => navigateTo("#/connect-public")}
            className="group cursor-pointer relative overflow-hidden rounded-2xl p-6 sm:p-7 border border-[rgba(148,168,204,0.22)] bg-[#0E1729]/82 backdrop-blur-xl hover:border-[#9C8CFF]/50 hover:-translate-y-1.5 hover:shadow-[0_22px_44px_-22px_rgba(140,120,255,0.28)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col justify-between"
          >
            {/* Cursor spotlight layer */}
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
              style={{
                background:
                  "radial-gradient(360px 180px at var(--mx, 50%) var(--my, 0%), rgba(140, 120, 255, 0.16), transparent 65%)",
              }}
            />

            <div className="relative z-10">
              <div className="flex items-start justify-between mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#8C78FF]/15 border border-[#8C78FF]/30 text-[#9C8CFF] flex items-center justify-center group-hover:-rotate-6 group-hover:scale-105 transition-transform duration-300">
                  <Wrench size={22} />
                </div>
                <span className="text-[10px] font-medium font-mono uppercase tracking-wider px-2 py-1 rounded-md text-[#AAB6CC] border border-[rgba(148,168,204,0.14)] bg-[#0E1729]/60">
                  Assistência
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-semibold text-[#EEF3FB] mb-2 font-['Space_Grotesk'] group-hover:text-[#9C8CFF] transition-colors">
                Serviços Técnicos
              </h2>
              <p className="text-xs sm:text-[13.5px] text-[#AAB6CC] leading-relaxed mb-6">
                Reparação de{" "}
                <strong className="text-[#EEF3FB] font-semibold">
                  TVs, Máquinas de Lavar, Air Fryers, Café, Micro-ondas, Fornos e
                  Exaustores
                </strong>
                , informática, redes e energia solar.
              </p>
            </div>

            <div className="relative z-10 pt-4 border-t border-[rgba(148,168,204,0.1)] flex items-center justify-between text-[#9C8CFF] font-semibold text-xs sm:text-[13.5px]">
              <span>Solicitar Assistência</span>
              <ArrowRight
                size={16}
                className="group-hover:translate-x-1.5 transition-transform duration-200"
              />
            </div>
          </motion.div>
        </div>

        {/* Featured Repaired Equipment Showcase */}
        <section className="mb-10 p-5 sm:p-6 rounded-2xl bg-[#0E1729]/82 backdrop-blur-xl border border-[rgba(148,168,204,0.18)]">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[rgba(148,168,204,0.1)]">
            <div>
              <h3 className="text-sm font-bold text-[#EEF3FB] flex items-center gap-2 font-['Space_Grotesk']">
                <Tv size={16} className="text-[#39E7FF]" />
                <span>Principais Equipamentos que Reparamos na Ama Tec</span>
              </h3>
              <p className="text-xs text-[#AAB6CC]">
                Bancada técnica própria com peças de substituição e garantia em todas as intervenções.
              </p>
            </div>

            <button
              onClick={() => navigateTo("#/portal")}
              className="text-xs font-semibold text-[#39E7FF] hover:underline flex items-center gap-1 shrink-0"
            >
              <span>Ver Catálogo Completo</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {FEATURED_REPAIRED_EQUIPMENT.slice(0, 8).map((eq, i) => (
              <div
                key={i}
                onClick={() => navigateTo("#/portal")}
                className="p-3 rounded-xl bg-[#121D33]/70 border border-[rgba(148,168,204,0.1)] hover:border-[#39E7FF]/45 hover:-translate-y-0.5 hover:bg-[#16233d] cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center gap-2.5 group"
              >
                <span className="text-xl p-2 rounded-lg bg-[#0E1729] shrink-0 group-hover:scale-110 transition-transform">
                  {eq.icon}
                </span>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-[#EEF3FB] truncate group-hover:text-[#39E7FF] transition-colors">
                    {eq.shortName}
                  </h4>
                  <p className="text-[10px] text-[#6B788F] truncate">
                    {eq.badge}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Fast Contact Bar */}
        <section
          id="client-hub-contact-strip"
          className="bg-[#0E1729]/82 backdrop-blur-xl rounded-2xl p-5 border border-[rgba(148,168,204,0.18)] flex flex-col md:flex-row items-center justify-between gap-4 text-[13.5px]"
        >
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 sm:gap-6 text-[#AAB6CC]">
            <div className="flex items-center gap-2.5">
              <Phone size={16} className="text-[#39E7FF] shrink-0" />
              <span>
                Vendas & Encomendas:{" "}
                <a
                  href="tel:+244951158866"
                  className="font-semibold text-[#EEF3FB] hover:text-[#39E7FF] transition-colors"
                >
                  +244 951 158 866
                </a>
              </span>
            </div>
            <span className="hidden sm:inline text-[#6B788F]">•</span>
            <div className="flex items-center gap-2.5">
              <Headphones size={16} className="text-[#4C7CFF] shrink-0" />
              <span>
                Suporte & Serviços:{" "}
                <a
                  href="tel:+244930372597"
                  className="font-semibold text-[#EEF3FB] hover:text-[#39E7FF] transition-colors"
                >
                  +244 930 372 597
                </a>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[#AAB6CC] text-xs md:text-right">
            <MapPin size={15} className="text-[#39E7FF] shrink-0" />
            <span>Kilamba Kiaxi, Av. Pedro de Castro Van-Dúnem "Loy", Luanda</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        id="client-hub-footer"
        className={`w-full max-w-[1400px] mx-auto px-4 sm:px-6 pt-6 mt-4 border-t border-[rgba(148,168,204,0.14)] relative z-10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B788F] ${
          systemTheme.showDesktopFooterDock !== false ? "pb-28" : "pb-28 lg:pb-8"
        }`}
      >
        <div>
          <p>© 2026 AMA TEC Prestação de Serviços & Comércio Geral (SU)</p>
        </div>

        {/* Discreet Staff Access Button */}
        <div className="flex items-center gap-4">
          <a
            id="staff-login-link"
            href="#/staff"
            className="group relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold font-['Space_Grotesk'] text-[#04121a] bg-gradient-to-r from-[#39E7FF] via-[#7CF2FF] to-[#4C7CFF] shadow-[0_4px_14px_-4px_rgba(57,231,255,0.4),inset_0_1px_0_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_-3px_rgba(57,231,255,0.75),inset_0_1px_0_rgba(255,255,255,0.7)] hover:-translate-y-0.5 active:translate-y-0 active:scale-95 transition-all duration-200 cursor-pointer"
            title="Acesso exclusivo para técnicos e colaboradores"
          >
            <Lock
              size={12}
              className="text-[#04121a]/80 group-hover:text-[#04121a] group-hover:scale-110 group-hover:-rotate-6 transition-all duration-200"
            />
            <span className="tracking-tight">Acesso Técnico</span>
          </a>
        </div>
      </footer>

      {/* Animated Navigation Footer Dock */}
      <nav
        aria-label="Navegação rápida do portal"
        className={`${
          systemTheme.showDesktopFooterDock !== false ? "fixed" : "lg:hidden fixed"
        } bottom-0 left-0 right-0 z-40 pointer-events-none pb-[calc(0.5rem+env(safe-area-inset-bottom,8px))]`}
      >
        <div className="pointer-events-auto">
          <AnimatedFooterDock
            layoutScope="welcome-hub-dock"
            effect={systemTheme.portalFooterEffect || systemTheme.footerEffect || "liquid-glass"}
            accentColor={systemTheme.accentColor}
            darkMode={true}
            activeId={activeDockTab}
            items={[
              {
                id: "hub",
                label: "Início",
                icon: <Home size={20} />,
                onClick: () => {
                  setActiveDockTab("hub");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                },
              },
              {
                id: "portal",
                label: "Portal",
                icon: <ClipboardList size={20} />,
                onClick: () => {
                  setActiveDockTab("portal");
                  navigateTo("#/portal");
                },
              },
              {
                id: "mercado",
                label: "Pracinha",
                icon: <ShoppingCart size={20} />,
                onClick: () => {
                  setActiveDockTab("mercado");
                  navigateTo("#/mercado");
                },
              },
              {
                id: "servicos",
                label: "Serviços",
                icon: <Wrench size={20} />,
                onClick: () => {
                  setActiveDockTab("servicos");
                  navigateTo("#/connect-public");
                },
              },
              {
                id: "parceiro",
                label: "Parceiros",
                icon: <Building2 size={20} />,
                onClick: () => {
                  setActiveDockTab("parceiro");
                  navigateTo("#/parceiro");
                },
              },
              {
                id: "staff",
                label: "Equipa",
                icon: <Lock size={20} />,
                onClick: () => {
                  setActiveDockTab("staff");
                  navigateTo("#/staff");
                },
              },
            ]}
          />
        </div>
      </nav>
    </div>
  );
}
