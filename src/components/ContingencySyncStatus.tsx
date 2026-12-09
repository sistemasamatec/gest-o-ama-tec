import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, Loader } from "lucide-react";
import { OfflineQueue } from "../lib/agt/offlineQueue";

export const ContingencySyncStatus: React.FC = () => {
  const [contingencyCount, setContingencyCount] = useState<number>(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const queueRef = React.useRef<OfflineQueue | null>(null);
  const getQueue = () => {
    if (!queueRef.current) queueRef.current = new OfflineQueue();
    return queueRef.current;
  };
  
  const refreshCount = async () => {
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      const queue = getQueue();
      await queue.init();
      const items = await queue.getPendingContingency();
      setContingencyCount(items.length);
    } catch (err) {
      console.error("Failed to query pending contingency:", err);
    }
  };

  useEffect(() => {
    refreshCount();
    
    // Interval to refresh count of pending items
    const interval = setInterval(refreshCount, 30000);

    const handleOnline = () => {
      checkAndSync();
    };
    const handleVisibility = () => {
      if (!document.hidden) void refreshCount();
    };

    // Monitor online status
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);
  
  const checkAndSync = async () => {
    const queue = getQueue();
    await queue.init();
    const items = await queue.getPendingContingency();
    if (items.length === 0) return;
    
    setSyncing(true);
    try {
      const result = await queue.syncPendingContingency();
      setContingencyCount(0);
      setLastSync(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Contingency sync execution failed:", err);
    } finally {
      setSyncing(false);
    }
  };
  
  if (contingencyCount === 0 && lastSync === null) return null;
  
  return (
    <div className="bg-orange-50 border-2 border-orange-300 rounded p-4 mb-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {syncing ? (
            <Loader className="w-5 h-5 animate-spin text-orange-600" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-orange-600" />
          )}
          <div>
            <p className="font-bold text-orange-900">
              {contingencyCount > 0 
                ? `${contingencyCount} faturas de CONTINGÊNCIA pendentes` 
                : "Sincronização de Contingência Completa"}
            </p>
            {lastSync && (
              <p className="text-sm text-orange-700">
                Última sync: {lastSync}
              </p>
            )}
          </div>
        </div>
        
        {contingencyCount > 0 && !syncing && (
          <button
            onClick={checkAndSync}
            className="px-4 py-2 bg-orange-600 text-white rounded font-bold hover:bg-orange-700 transition"
          >
            Sincronizar CO Agora
          </button>
        )}
        
        {contingencyCount === 0 && lastSync && (
          <CheckCircle className="w-5 h-5 text-green-600" />
        )}
      </div>
    </div>
  );
};
