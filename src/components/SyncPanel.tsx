import React, { useEffect, useState } from "react";
import { db } from "../lib/db";
import { syncService, SyncState } from "../lib/SyncService";
import { useLiveQuery } from "dexie-react-hooks";
import { 
  Cloud, 
  CloudOff, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle,
  Database,
  Trash2,
  Clock
} from "lucide-react";
import { motion } from "motion/react";
import { ContingencySyncStatus } from "./ContingencySyncStatus";

export function SyncPanel() {
  const [syncState, setSyncState] = useState<SyncState>('ONLINE');
  const [lastSync, setLastSync] = useState(syncService.getLastSync());

  const queue = useLiveQuery(() => db.syncQueue.toArray(), []) || [];
  const logs = useLiveQuery(() => db.syncLogs.orderBy('timestamp').reverse().limit(50).toArray(), []) || [];

  useEffect(() => {
    const unsub = syncService.subscribe((state) => {
      setSyncState(state);
      setLastSync(syncService.getLastSync());
    });
    return unsub;
  }, []);

  const handleManualSync = () => {
    syncService.processQueue();
  };

  const getStatusIcon = () => {
    switch(syncState) {
      case 'OFFLINE': return <CloudOff className="text-red-500" size={24} />;
      case 'SYNCING': return <RefreshCw className="text-blue-500 animate-spin" size={24} />;
      case 'ONLINE':
      case 'SYNCED': return <Cloud className="text-emerald-500" size={24} />;
      default: return <AlertCircle className="text-amber-500" size={24} />;
    }
  };

  const getStatusText = () => {
    switch(syncState) {
      case 'OFFLINE': return "Offline (Modo Local)";
      case 'SYNCING': return "Sincronizando...";
      case 'ONLINE': return queue.length === 0 ? "Sincronizado" : "Pronto para Sincronizar";
      case 'SYNCED': return "Sincronizado";
      default: return "Erro";
    }
  };

  const pendingCount = queue.filter(q => q.status === 'PENDING').length;
  const errorCount = queue.filter(q => q.error).length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-slate-300">
          Painel de Sincronização e Operações Offline
        </h2>
      </div>

      <ContingencySyncStatus />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Status Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-700 dark:text-slate-200">Estado da Ligação</h3>
            {getStatusIcon()}
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mb-2">
            {getStatusText()}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Clock size={14} /> 
            Última Sincronização: {new Date(lastSync).toLocaleTimeString()}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 mt-4">
            <button
              onClick={handleManualSync}
              disabled={syncState === 'OFFLINE' || syncState === 'SYNCING'}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-brand-accent text-white rounded-xl font-bold disabled:opacity-50 transition-all hover:bg-brand-secondary"
            >
              <RefreshCw size={18} className={syncState === 'SYNCING' ? 'animate-spin' : ''} />
              Sincronizar
            </button>
            <button
              onClick={() => syncService.performAutoBackup()}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-slate-800 text-white rounded-xl font-bold transition-all hover:bg-slate-700"
            >
              <Database size={18} />
              Backup Seguro
            </button>
          </div>
        </div>

        {/* Fila de Operações */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-700 dark:text-slate-200">Fila de Operações</h3>
            <Database className="text-brand-accent" size={24} />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-500 dark:text-slate-400">Pendentes</span>
              <span className="font-bold text-slate-900 dark:text-white px-2 py-1 bg-amber-100 text-amber-700 rounded-lg">{pendingCount}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-500 dark:text-slate-400">Total na Fila</span>
              <span className="font-bold text-slate-900 dark:text-white px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg">{queue.length}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-500 dark:text-slate-400">Com Erro</span>
              <span className="font-bold text-red-600 px-2 py-1 bg-red-100 rounded-lg">{errorCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Logs e Fila */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
            <Database size={18} /> Registos na Fila (SyncQueue)
          </h3>
          <div className="space-y-3 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
            {queue.length === 0 ? (
              <p className="text-slate-500 text-sm italic">Não existem operações pendentes.</p>
            ) : (
              queue.map(item => (
                <div key={item.id} className="p-3 bg-slate-50 dark:bg-[#0B0F19] rounded-xl border border-slate-100 dark:border-slate-800 text-sm">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-brand-accent">{item.operation} {item.collectionName}</span>
                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                      item.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                      item.status === 'SYNCING' ? 'bg-blue-100 text-blue-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {item.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-1 break-all">ID: {item.docId}</p>
                  {item.error && <p className="text-xs text-red-500 mt-1 mt-1 break-words">{item.error}</p>}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
            <CheckCircle2 size={18} /> Registos do Sistema (SyncLog)
          </h3>
          <div className="space-y-3 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
            {logs.length === 0 ? (
              <p className="text-slate-500 text-sm italic">Nenhum registo disponível.</p>
            ) : (
              logs.map(log => (
                <div key={log.id} className="p-3 bg-slate-50 dark:bg-[#0B0F19] rounded-xl border border-slate-100 dark:border-slate-800 text-sm">
                  <div className="flex items-center gap-2 mb-1">
                    {log.type === 'SUCCESS' ? <CheckCircle2 size={14} className="text-emerald-500" /> :
                     log.type === 'ERROR' ? <AlertCircle size={14} className="text-red-500" /> :
                     <Cloud size={14} className="text-blue-500" />}
                    <span className="text-xs text-slate-400 font-mono">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 font-medium pl-6">{log.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
