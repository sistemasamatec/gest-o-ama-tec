import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { offlineSyncManager } from "../lib/offlineSync";
import { 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  Database, 
  Trash2, 
  CheckCircle, 
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronUp
} from "lucide-react";

export function SyncStatus() {
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Monitor network state
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Retrieve sync queue and logs live from Dexie DB
  const queueCount = useLiveQuery(() => db.syncQueue.count()) ?? 0;
  const pendingItems = useLiveQuery(() => db.syncQueue.toArray()) ?? [];
  const logs = useLiveQuery(() => db.syncLogs.orderBy("timestamp").reverse().limit(15).toArray()) ?? [];

  const handleSyncNow = async () => {
    if (!isOnline) return;
    setIsSyncing(true);
    try {
      await offlineSyncManager.synchronizeQueue();
    } catch (err) {
      console.error("Manual sync failed", err);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearQueue = async () => {
    if (window.confirm("Deseja realmente limpar a fila de sincronização offline? Isto pode causar perda de dados não sincronizados.")) {
      await db.syncQueue.clear();
      await db.syncLogs.add({
        timestamp: Date.now(),
        message: "Fila de sincronização offline limpa manualmente.",
        type: "INFO"
      });
    }
  };

  return (
    <div id="sync-status-panel" className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl shadow-md overflow-hidden text-sm">
      {/* Top Bar / Status Badges */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50/50 dark:bg-gray-950/20 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-3">
          {isOnline ? (
            <span id="network-online-badge" className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 rounded-full">
              <Wifi className="w-3.5 h-3.5" />
              Online
            </span>
          ) : (
            <span id="network-offline-badge" className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-full animate-pulse">
              <WifiOff className="w-3.5 h-3.5" />
              Modo Offline
            </span>
          )}

          {queueCount > 0 && (
            <span id="queue-pending-badge" className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 rounded-full">
              <Database className="w-3.5 h-3.5" />
              {queueCount} {queueCount === 1 ? "operação pendente" : "operações pendentes"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isOnline && queueCount > 0 && (
            <button
              id="sync-now-btn"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="p-1.5 text-blue-600 hover:text-blue-800 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              title="Sincronizar Agora"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
            </button>
          )}

          {queueCount > 0 && (
            <button
              id="clear-queue-btn"
              onClick={handleClearQueue}
              className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
              title="Limpar Fila"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <button
            id="toggle-expand-btn"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
            title={isExpanded ? "Ocultar Registros" : "Mostrar Registros"}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expanded logs and queue items */}
      {isExpanded && (
        <div className="p-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50/20 dark:bg-gray-900/50 space-y-4 max-h-72 overflow-y-auto">
          {/* Operations Queue details */}
          {pendingItems.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Database className="w-3.5 h-3.5" /> Fila de Sincronização Ativa
              </h4>
              <div className="space-y-1.5">
                {pendingItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-2 rounded-lg border border-gray-100 dark:border-gray-800/60 bg-white dark:bg-gray-950/40 text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        item.operation === "CREATE" ? "bg-green-50 text-green-700 dark:bg-green-950/20 dark:text-green-400" :
                        item.operation === "UPDATE" ? "bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400" :
                        "bg-red-50 text-red-700 dark:bg-red-950/20 dark:text-red-400"
                      }`}>
                        {item.operation}
                      </span>
                      <span className="font-mono text-gray-600 dark:text-gray-300">
                        {item.collectionName}/{item.docId.substring(0, 10)}...
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-gray-400">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                      {item.retryCount > 0 && (
                        <span className="text-amber-500 font-medium">({item.retryCount} retentativas)</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sync Activity Log */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
              Histórico Recente de Sincronização
            </h4>
            {logs.length === 0 ? (
              <p className="text-xs text-gray-400 italic py-2">Sem registros de atividade disponíveis.</p>
            ) : (
              <div className="space-y-1.5">
                {logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-2 text-xs">
                    {log.type === "SUCCESS" ? (
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : log.type === "ERROR" ? (
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-gray-700 dark:text-gray-300 leading-relaxed break-words">{log.message}</p>
                      <span className="text-[9px] text-gray-400 font-mono">
                        {new Date(log.timestamp).toLocaleDateString()} {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
export default SyncStatus;
