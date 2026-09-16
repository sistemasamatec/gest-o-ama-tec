import React, { useState } from "react";
import { Download, AlertCircle, CheckCircle, Loader } from "lucide-react";
import { SaftDownloader } from "../lib/agt/saftDownload";

export const SaftExportPanel: React.FC = () => {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [stats, setStats] = useState<any>(null);
  
  const downloader = new SaftDownloader();
  
  const handleExport = async () => {
    setLoading(true);
    setStatus("idle");
    setStats(null);
    
    try {
      const result = await downloader.downloadSaft(period);
      
      // Fetch stats from response or just load again
      const response = await fetch(`/api/agt/saft/${period}`);
      const data = await response.json();
      
      if (!data.isValid) {
        setStatus("error");
        setMessage(`SAF-T inválido: ${data.validationErrors.join(", ")}`);
        return;
      }
      
      setStats(data.statistics);
      downloader.downloadFileToUser(result.xml, result.fileName);
      
      setStatus("success");
      setMessage(`SAF-T exportado com sucesso: ${result.fileName}`);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-lg">
          <Download className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Exportar SAF-T para AGT</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Gere e valide o ficheiro mensal de auditoria tributária nacional.</p>
        </div>
      </div>
      
      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <input
          type="month"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-3 py-2 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded"
        />
        <button
          onClick={handleExport}
          disabled={loading}
          className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 font-medium"
        >
          {loading ? (
            <Loader className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {loading ? "Gerando..." : "Exportar SAF-T"}
        </button>
      </div>
      
      {status === "success" && (
        <div className="flex items-start gap-2 text-green-600 bg-green-50 dark:bg-green-950/30 dark:text-green-400 p-4 rounded-lg border border-green-200 dark:border-green-900">
          <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">{message}</p>
            {stats && (
              <p className="text-sm mt-1">
                <strong>{stats.totalInvoices}</strong> faturas |{" "}
                <strong>{stats.totalAmount.toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}</strong> total |{" "}
                <strong>{stats.totalTax.toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}</strong> de imposto
              </p>
            )}
          </div>
        </div>
      )}
      
      {status === "error" && (
        <div className="flex items-start gap-2 text-red-600 bg-red-50 dark:bg-red-950/30 dark:text-red-400 p-4 rounded-lg border border-red-200 dark:border-red-900">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Erro ao gerar SAF-T</p>
            <p className="text-sm">{message}</p>
          </div>
        </div>
      )}
    </div>
  );
};
