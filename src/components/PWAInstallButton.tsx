import React from 'react';
import { Download, Share, Plus, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  collapsed?: boolean;
  darkMode?: boolean;
}

export function PWAInstallButton({ collapsed = false, darkMode = false }: PWAInstallButtonProps) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    showIOSModal,
    setShowIOSModal,
    installApp,
  } = usePWAInstall();

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        id="btn-pwa-install"
        onClick={() => void installApp()}
        title={collapsed ? 'Instalar Aplicação' : undefined}
        className={`w-full min-h-[40px] flex items-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent cursor-pointer ${
          darkMode
            ? 'text-sky-300 bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/20'
            : 'text-brand-700 bg-brand-50/90 hover:bg-brand-100/80 border border-brand-200/70'
        } ${collapsed ? 'justify-center px-0 gap-0' : 'px-3 py-2 gap-3'}`}
      >
        <Download size={17} className="shrink-0" />
        {!collapsed && (
          <span className="text-xs font-bold uppercase tracking-wider whitespace-nowrap">
            Instalar App
          </span>
        )}
      </button>

      {showIOSModal && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setShowIOSModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 shadow-2xl text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-black uppercase tracking-tight">
                Instalar Ama Tec 365
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                aria-label="Fechar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              Para usar o sistema offline no iPhone/iPad como aplicação:
            </p>
            <ol className="space-y-3 text-xs">
              <li className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Share size={15} />
                </span>
                <span>
                  Toque no botão <strong>Partilhar</strong> na barra do Safari.
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Plus size={15} />
                </span>
                <span>
                  Escolha <strong>Adicionar ao ecrã principal</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="w-full mt-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
