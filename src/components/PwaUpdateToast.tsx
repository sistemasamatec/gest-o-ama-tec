import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const PwaUpdateToast: React.FC = () => {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const [showReload, setShowReload] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let refreshing = false;
    const hadControllerAtStart = Boolean(navigator.serviceWorker.controller);

    // Listen for VitePWA custom event from main.tsx registerSW
    const handleVitePwaUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{
        updateSW?: (reloadPage?: boolean) => Promise<void>;
      }>;
      if (customEvent.detail?.updateSW) {
        updateSWRef.current = customEvent.detail.updateSW;
      }
      setShowReload(true);
    };

    window.addEventListener('amatec-pwa-update-available', handleVitePwaUpdate);

    // Listen when new SW activates after SKIP_WAITING
    const handleControllerChange = () => {
      if (!hadControllerAtStart) return;

      const lastReload = Number(sessionStorage.getItem('pwa_last_reload') || 0);
      const now = Date.now();
      if (now - lastReload < 10000) {
        console.warn('PWA update reload loop prevented.');
        return;
      }

      if (!refreshing) {
        refreshing = true;
        sessionStorage.setItem('pwa_last_reload', String(now));
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker.getRegistration().then((registration) => {
      if (!registration) return;

      if (registration.waiting) {
        setWaitingWorker(registration.waiting);
        setShowReload(true);
      }

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            setWaitingWorker(newWorker);
            setShowReload(true);
          }
        });
      });
    });

    return () => {
      window.removeEventListener('amatec-pwa-update-available', handleVitePwaUpdate);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  const handleUpdate = () => {
    setIsUpdating(true);
    if (updateSWRef.current) {
      void updateSWRef.current(true);
    } else if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    setShowReload(false);
  };

  return (
    <AnimatePresence>
      {showReload && (
        <motion.div
          id="pwa-update-toast"
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="fixed bottom-5 right-5 z-[99990] max-w-sm w-[calc(100vw-2.5rem)] sm:w-auto"
        >
          <div className="bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-700/80 text-white p-4 rounded-2xl shadow-2xl flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center flex-shrink-0 border border-blue-500/30">
              <Sparkles size={18} className="animate-pulse" />
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-200">
                Nova versão disponível
              </h4>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Atualização pronta com melhorias no sistema. Deseja aplicar agora?
              </p>

              <div className="flex items-center gap-2 mt-3">
                <button
                  id="btn-pwa-update-now"
                  type="button"
                  onClick={handleUpdate}
                  disabled={isUpdating}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-blue-900/30 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw size={13} className={isUpdating ? 'animate-spin' : ''} />
                  {isUpdating ? 'A atualizar...' : 'Atualizar'}
                </button>
                <button
                  id="btn-pwa-dismiss"
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  Depois
                </button>
              </div>
            </div>

            <button
              id="btn-pwa-close"
              type="button"
              onClick={handleDismiss}
              aria-label="Fechar aviso"
              className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
