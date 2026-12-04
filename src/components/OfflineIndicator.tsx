import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      window.setTimeout(() => setJustReconnected(false), 3500);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AnimatePresence>
      {(!isOnline || justReconnected) && (
        <motion.div
          id="pwa-offline-indicator"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.2 }}
          className={`fixed bottom-5 left-5 z-[99990] flex items-center gap-2.5 px-4 py-2.5 rounded-2xl shadow-xl border backdrop-blur-md text-xs font-bold ${
            isOnline
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
              : 'bg-amber-950/92 border-amber-500/40 text-amber-100'
          }`}
          role="status"
          aria-live="polite"
        >
          {isOnline ? (
            <>
              <Wifi size={15} className="text-emerald-400 shrink-0" />
              <span>Ligação restabelecida — a sincronizar dados...</span>
            </>
          ) : (
            <>
              <WifiOff size={15} className="text-amber-400 shrink-0 animate-pulse" />
              <span>Modo Offline — a operar com cache local</span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
