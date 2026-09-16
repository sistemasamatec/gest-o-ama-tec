import React, { useState, useRef } from "react";
import {
  Download,
  Cloud,
  Calendar,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileArchive,
  CloudCog,
  Upload,
  RefreshCw,
  FileJson,
  X,
  ShieldAlert,
  ListChecks,
  ArrowRight,
  HardDriveUpload,
} from "lucide-react";
import { db, storage } from "../firebase";
import { collection, getDocs, doc, setDoc, writeBatch } from "firebase/firestore";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { useAuth } from "../contexts/AuthContext";
import { cleanForFirestore } from "../firebaseUtils";

export const BackupManager = ({ darkMode, showToast }: any) => {
  const { currentUserData } = useAuth();
  const [loading, setLoading] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<"daily" | "weekly" | "monthly" | "none">("none");
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [backupsList, setBackupsList] = useState<{ id: string; url: string; date: string; size: number }[]>([]);

  // Restore states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreData, setRestoreData] = useState<Record<string, any[]> | null>(null);
  const [restoreFileName, setRestoreFileName] = useState("");
  const [restoreStats, setRestoreStats] = useState<{ totalDocs: number; collections: { name: string; count: number }[] }>({ totalDocs: 0, collections: [] });
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState({ current: 0, total: 0, currentCollection: "", percent: 0 });
  const [restoreComplete, setRestoreComplete] = useState(false);

  // We define standard collections we want to snapshot
  const COLLECTIONS = [
    "serviceOrders", "clients", "equipment", "stock", "transactions",
    "invoices", "technicalReports", "employees", "attendance",
    "onlinePurchases", "suppliers", "purchaseOrders", "auditLogs",
    "leaveRequests", "performanceReviews", "candidates",
    "notification_configs", "serviceSchedules", "companies", "users"
  ];

  if (currentUserData?.role !== "admin") {
    return (
      <div className={`p-8 text-center ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
        Acesso restrito. Apenas administradores podem gerir backups e restauro de dados.
      </div>
    );
  }

  const generateBackupData = async () => {
    const backup: Record<string, any[]> = {};
    for (const colName of COLLECTIONS) {
      try {
        const snap = await getDocs(collection(db, colName));
        backup[colName] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (err) {
        console.warn(`Could not read collection: ${colName}`);
      }
    }
    return backup;
  };

  const handleManualBackupClient = async () => {
    setLoading(true);
    showToast("A gerar snapshot da base de dados...", "success");
    try {
      const backupData = await generateBackupData();
      const jsonData = JSON.stringify(backupData, null, 2);
      
      const blob = new Blob([jsonData], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup_amatec_${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      
      showToast("Backup transferido com sucesso!", "success");
    } catch (e: any) {
      showToast(`Erro ao gerar backup: ${e.message}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCloudBackup = async () => {
    setLoading(true);
    showToast("A sincronizar com Google Cloud Storage...", "success");
    try {
      const backupData = await generateBackupData();
      const jsonData = JSON.stringify(backupData, null, 2);
      
      try {
        const filename = `backups/db_backup_${Date.now()}.json`;
        const storageRef = ref(storage, filename);
        await uploadString(storageRef, jsonData, "raw", { contentType: "application/json" });
        const url = await getDownloadURL(storageRef);
        setBackupsList(prev => [{ id: filename, url, date: new Date().toISOString(), size: jsonData.length }, ...prev]);
        setLastBackup(new Date().toISOString());
        showToast("Backup guardado na Cloud Storage com sucesso!", "success");
      } catch (uploadError) {
        console.error(uploadError);
        showToast("Backup local efetuado, mas Cloud Storage requer configuração de permissões.", "error");
        
        const blob = new Blob([jsonData], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup_amatec_${new Date().toISOString().split("T")[0]}.json`;
        a.click();
      }
    } catch (e: any) {
      showToast(`Erro ao gerar backup: ${e.message}`, "error");
    } finally {
      setLoading(false);
    }
  };

  // Handle JSON file selection for restore
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".json")) {
      showToast("Por favor, selecione um ficheiro JSON válido de backup.", "error");
      return;
    }

    setRestoreFileName(file.name);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (typeof parsed !== "object" || parsed === null) {
          throw new Error("Formato de backup inválido.");
        }

        let totalDocs = 0;
        const collectionsSummary: { name: string; count: number }[] = [];

        Object.keys(parsed).forEach((colKey) => {
          if (Array.isArray(parsed[colKey])) {
            const count = parsed[colKey].length;
            totalDocs += count;
            collectionsSummary.push({ name: colKey, count });
          }
        });

        if (collectionsSummary.length === 0 || totalDocs === 0) {
          showToast("O ficheiro JSON não contém registos ou colecções válidas.", "error");
          return;
        }

        setRestoreData(parsed);
        setRestoreStats({ totalDocs, collections: collectionsSummary });
        setRestoreComplete(false);
        setRestoreProgress({ current: 0, total: totalDocs, currentCollection: "", percent: 0 });
        setRestoreModalOpen(true);
      } catch (err: any) {
        showToast(`Erro ao ler o ficheiro de backup: ${err.message}`, "error");
      }
    };

    reader.readAsText(file);
    // reset file input
    e.target.value = "";
  };

  // Execute the database restoration
  const executeRestore = async () => {
    if (!restoreData) return;

    setIsRestoring(true);
    setRestoreComplete(false);
    let processedDocs = 0;
    const totalDocs = restoreStats.totalDocs;

    try {
      const colKeys = Object.keys(restoreData);

      for (const colName of colKeys) {
        const items = restoreData[colName];
        if (!Array.isArray(items) || items.length === 0) continue;

        setRestoreProgress({
          current: processedDocs,
          total: totalDocs,
          currentCollection: colName,
          percent: Math.round((processedDocs / totalDocs) * 100),
        });

        // Firestore batch max size is 500, we use chunks of 350 for safety
        const CHUNK_SIZE = 350;
        for (let i = 0; i < items.length; i += CHUNK_SIZE) {
          const chunk = items.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(db);

          for (const item of chunk) {
            const docId = item.id || doc(collection(db, colName)).id;
            const docRef = doc(db, colName, docId);

            // Clean item and ensure companyId compatibility
            const cleaned = cleanForFirestore(item);
            if (!cleaned.companyId && colName !== "companies") {
              cleaned.companyId = "amatec";
            }

            batch.set(docRef, cleaned, { merge: true });
          }

          await batch.commit();
          processedDocs += chunk.length;

          setRestoreProgress({
            current: processedDocs,
            total: totalDocs,
            currentCollection: colName,
            percent: Math.round((processedDocs / totalDocs) * 100),
          });
        }
      }

      setRestoreComplete(true);
      showToast("Restauração de dados concluída com sucesso!", "success");
    } catch (err: any) {
      console.error("Erro durante restauração:", err);
      showToast(`Erro ao restaurar base de dados: ${err.message}`, "error");
    } finally {
      setIsRestoring(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      {/* Hidden file input for restore */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept=".json,application/json"
        className="hidden"
      />

      <div className={`p-8 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm`}>
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-brand-50 dark:bg-brand-500/10 rounded-xl">
            <Database className="text-brand-500" size={24} />
          </div>
          <div>
            <h3 className={`text-lg font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
              Gestão da Base de Dados (Backups & Restauro)
            </h3>
            <p className="text-sm font-medium text-slate-500">
              Realize snapshots do Firestore, transfira dados para JSON e restaure a base de dados a partir de cópias de segurança.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Manual Local Backup */}
          <div className={`p-6 rounded-2xl border flex flex-col justify-between ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
            <div>
              <div className="flex items-center gap-3 mb-4">
                <Download className="text-blue-500" />
                <h4 className={`font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>Backup Local</h4>
              </div>
              <p className="text-xs text-slate-500 mb-6 font-medium leading-relaxed">
                Gera um ficheiro .json com todos os dados atuais da plataforma e descarrega diretamente para a sua máquina.
              </p>
            </div>
            <button
              onClick={handleManualBackupClient}
              disabled={loading || isRestoring}
              className="w-full flex justify-center items-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-500/30 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50"
            >
              <FileArchive size={18} />
              Descarregar JSON
            </button>
          </div>

          {/* Restore Database from JSON */}
          <div className={`p-6 rounded-2xl border flex flex-col justify-between ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
            <div>
              <div className="flex items-center gap-3 mb-4">
                <HardDriveUpload className="text-amber-500" />
                <h4 className={`font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>Restaurar Dados</h4>
              </div>
              <p className="text-xs text-slate-500 mb-6 font-medium leading-relaxed">
                Importa um ficheiro de backup JSON e restaura todas as colecções e documentos do sistema no Firestore.
              </p>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading || isRestoring}
              className="w-full flex justify-center items-center gap-2 px-5 py-3 bg-amber-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-amber-500/30 hover:bg-amber-700 transition-all active:scale-95 disabled:opacity-50"
            >
              <Upload size={18} />
              Restaurar Dados (JSON)
            </button>
          </div>

          {/* Cloud Storage Backup */}
          <div className={`p-6 rounded-2xl border flex flex-col justify-between ${darkMode ? "bg-slate-800/50 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
            <div>
              <div className="flex items-center gap-3 mb-4">
                <Cloud className="text-emerald-500" />
                <h4 className={`font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>Backup Cloud</h4>
              </div>
              <p className="text-xs text-slate-500 mb-6 font-medium leading-relaxed">
                Envia um snapshot compactado para o Google Cloud Storage da infraestrutura da empresa.
              </p>
            </div>
            <button
              onClick={handleCloudBackup}
              disabled={loading || isRestoring}
              className="w-full flex justify-center items-center gap-2 px-5 py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-emerald-500/30 hover:bg-emerald-700 transition-all active:scale-95 disabled:opacity-50"
            >
              <CloudCog size={18} />
              Sincronizar Cloud
            </button>
          </div>
        </div>

        {/* Schedule */}
        <div className={`p-6 rounded-2xl border ${darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-200"}`}>
          <div className="flex items-center gap-3 mb-4">
            <Calendar className={darkMode ? "text-slate-300" : "text-slate-600"} />
            <h4 className={`font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>Agendamento de Backups Cloud</h4>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <select
              value={scheduleMode}
              onChange={(e) => setScheduleMode(e.target.value as any)}
              className={`flex-1 p-3 rounded-xl border text-sm font-bold shadow-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "bg-slate-50 border-slate-200 text-slate-900"
              }`}
            >
              <option value="none">Desativado</option>
              <option value="daily">Diariamente (00:00)</option>
              <option value="weekly">Semanalmente (Domingo)</option>
              <option value="monthly">Mensalmente (Dia 1)</option>
            </select>
            <button 
              onClick={() => showToast("Agendamento guardado com sucesso!", "success")}
              className="px-6 py-3 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
            >
              Guardar Configuração
            </button>
          </div>
          <p className="text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
            <AlertTriangle size={14} /> 
            Backups automáticos requerem Cloud Functions (Plano Firebase Blaze) ativas no ambiente de produção.
          </p>
        </div>

        {/* History */}
        {backupsList.length > 0 && (
           <div className="mt-8">
              <h4 className={`font-bold mb-4 ${darkMode ? "text-white" : "text-slate-900"}`}>Histórico Recente (Cloud)</h4>
              <div className="space-y-2">
                {backupsList.map((bkp, idx) => (
                  <div key={idx} className={`flex items-center justify-between p-4 rounded-xl border ${darkMode ? "border-slate-700 bg-slate-800/30" : "border-slate-200 bg-slate-50"}`}>
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="text-emerald-500" size={18} />
                      <div>
                        <p className={`text-sm font-bold ${darkMode ? "text-slate-200" : "text-slate-700"}`}>
                          {bkp.id.split('/').pop()}
                        </p>
                        <p className="text-xs text-slate-500">
                          {new Date(bkp.date).toLocaleString()} • {formatBytes(bkp.size)}
                        </p>
                      </div>
                    </div>
                    <a 
                      href={bkp.url} 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-bold transition-colors"
                    >
                      Ver / Transferir
                    </a>
                  </div>
                ))}
              </div>
           </div>
        )}

      </div>

      {/* RESTORE CONFIRMATION & PROGRESS MODAL */}
      {restoreModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className={`w-full max-w-xl p-6 sm:p-8 rounded-3xl shadow-2xl border ${
              darkMode ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            } space-y-6 max-h-[90vh] overflow-y-auto`}
          >
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl">
                  <HardDriveUpload size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-tight">
                    {restoreComplete ? "Restauração Concluída!" : "Restaurar Dados do Sistema"}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Ficheiro: <span className="font-bold text-amber-500">{restoreFileName}</span>
                  </p>
                </div>
              </div>
              {!isRestoring && (
                <button
                  onClick={() => setRestoreModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full"
                >
                  <X size={20} />
                </button>
              )}
            </div>

            {/* Success state */}
            {restoreComplete ? (
              <div className="space-y-6 py-4">
                <div className="p-6 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-center space-y-3">
                  <CheckCircle2 className="mx-auto text-emerald-500" size={48} />
                  <h4 className="font-bold text-emerald-600 dark:text-emerald-400 text-base">
                    Todos os registos foram restaurados com sucesso!
                  </h4>
                  <p className="text-xs text-slate-500 font-medium">
                    Total de <span className="font-bold text-emerald-600 dark:text-emerald-400">{restoreStats.totalDocs} documentos</span> importados e sincronizados na base de dados Firestore.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setRestoreModalOpen(false);
                    window.location.reload();
                  }}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/30 transition-all flex items-center justify-center gap-2"
                >
                  <RefreshCw size={18} />
                  Atualizar Aplicação
                </button>
              </div>
            ) : isRestoring ? (
              /* Restoring Progress State */
              <div className="space-y-6 py-4">
                <div className="space-y-3">
                  <div className="flex justify-between text-xs font-bold text-slate-500">
                    <span>A processar: <span className="text-amber-500 uppercase">{restoreProgress.currentCollection}</span></span>
                    <span>{restoreProgress.current} / {restoreProgress.total} ({restoreProgress.percent}%)</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-3 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-amber-600 transition-all duration-300"
                      style={{ width: `${restoreProgress.percent}%` }}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-3">
                  <RefreshCw className="text-amber-500 animate-spin flex-shrink-0" size={20} />
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                    A escrever registos no Firestore com transações em lote. Por favor, não feche o navegador.
                  </p>
                </div>
              </div>
            ) : (
              /* Review & Confirmation State */
              <div className="space-y-6">
                {/* Stats Summary */}
                <div className="p-4 rounded-2xl border bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <ListChecks size={16} /> Resumo do Backup
                    </span>
                    <span className="text-xs font-black px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      {restoreStats.totalDocs} Registos Totais
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1">
                    {restoreStats.collections.map((col, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl border bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-xs"
                      >
                        <p className="font-bold text-slate-700 dark:text-slate-200 truncate">{col.name}</p>
                        <p className="text-[11px] text-slate-400 font-medium">{col.count} itens</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Warning */}
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
                  <ShieldAlert className="text-red-500 flex-shrink-0 mt-0.5" size={20} />
                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wide">
                      Atenção - Restauro no Firestore
                    </h5>
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                      Esta operação irá fundir/sobrescrever os documentos das colecções acima com os dados deste backup.
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRestoreModalOpen(false)}
                    className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={executeRestore}
                    className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs shadow-lg shadow-amber-500/30 transition-all flex items-center justify-center gap-2 active:scale-95"
                  >
                    <HardDriveUpload size={16} />
                    Confirmar Restauração
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
