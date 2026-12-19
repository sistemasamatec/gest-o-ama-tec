import React, { useEffect, useState } from "react";
import { 
  Send, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  RefreshCw, 
  Download, 
  Calendar, 
  Hash, 
  BarChart3, 
  HelpCircle,
  FileCode,
  ShieldCheck,
  Server
} from "lucide-react";
import { toast } from "sonner";
import { auth } from "../firebase";

interface Submission {
  id: string;
  period: string;
  hash: string;
  isValid: boolean;
  validationErrors?: string[];
  statistics?: {
    totalInvoices: number;
    totalAmount: number;
    totalTax: number;
  };
  createdAt: string;
  submittedAt?: string;
  storageUrl: string;
  status: "GENERATED" | "TRANSMITTING" | "SUBMITTED" | "REJECTED" | "FAILED_COMMUNICATION" | "INVALID";
  receiptId?: string;
  message?: string;
  errors?: string[];
  responseLogs?: string;
}

export const AgtSubmissionsPanel: React.FC = () => {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [selectedLogs, setSelectedLogs] = useState<string | null>(null);
  const pollStoppedRef = React.useRef(false);

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchSubmissions = async () => {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch("/api/agt/submissions", { headers });
      if (response.ok) {
        const data = await response.json();
        setSubmissions(Array.isArray(data) ? data : []);
        setUnavailableMsg(null);
        pollStoppedRef.current = false;
      } else if (response.status === 503 || response.status === 401 || response.status === 403) {
        const payload = await response.json().catch(() => ({}));
        pollStoppedRef.current = true;
        setUnavailableMsg(
          payload?.error ||
            "Histórico de submissões AGT indisponível neste ambiente.",
        );
      }
    } catch (err) {
      console.error("Erro ao carregar submissões:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
    const interval = setInterval(() => {
      if (pollStoppedRef.current) return;
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchSubmissions();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleDownloadXml = async (period: string) => {
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`/api/agt/saft/${period}/download`, { headers });
      if (!response.ok) {
        throw new Error("Falha ao descarregar ficheiro SAF-T XML.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SAFT-${period}.xml`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err?.message || "Erro ao descarregar XML.");
    }
  };

  const handleRetry = async (id: string) => {
    setActionId(id);
    try {
      // Simular atualização de UI local antes do request
      setSubmissions(prev => prev.map(sub => sub.id === id ? { ...sub, status: "TRANSMITTING" as const } : sub));
      const headers = await getAuthHeaders();

      const response = await fetch(`/api/agt/submissions/${id}/retry`, {
        method: "POST",
        headers,
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast.success("Transmissão SAF-T concluída com sucesso.");
        await fetchSubmissions();
      } else {
        toast.error(`Erro de transmissão: ${result.message || result.error || "Falha desconhecida"}`);
        await fetchSubmissions();
      }
    } catch (err) {
      console.error("Falha ao retransmitir:", err);
      toast.error("Erro ao conectar com o servidor.");
    } finally {
      setActionId(null);
    }
  };

  const getStatusBadge = (status: Submission["status"]) => {
    switch (status) {
      case "SUBMITTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900">
            <CheckCircle className="w-3.5 h-3.5" /> Submetido
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900">
            <XCircle className="w-3.5 h-3.5" /> Rejeitado
          </span>
        );
      case "FAILED_COMMUNICATION":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-900">
            <AlertTriangle className="w-3.5 h-3.5" /> Erro de Rede
          </span>
        );
      case "TRANSMITTING":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-900 animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Transmitindo...
          </span>
        );
      case "GENERATED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <FileCode className="w-3.5 h-3.5" /> Aguardando
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
            {status || "Desconhecido"}
          </span>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm mt-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-gray-100 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-lg">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Webhooks & Submissões AGT</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Controlo de transmissões automáticas SAF-T e integridade de comunicações via Webservices.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-1 rounded-md border border-emerald-100 dark:border-emerald-900/30">
            Gateway AGT: Modo Simulado Activo
          </span>
          <button 
            onClick={fetchSubmissions} 
            disabled={loading}
            className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 rounded hover:bg-slate-100 dark:hover:bg-slate-850"
            title="Atualizar lista"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading && submissions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-slate-400">
          <RefreshCw className="w-8 h-8 animate-spin mb-3 text-indigo-500" />
          <p className="text-sm">A carregar histórico de submissões...</p>
        </div>
      ) : unavailableMsg && submissions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center border-2 border-dashed border-amber-200 dark:border-amber-900/50 rounded-lg bg-amber-50/40 dark:bg-amber-950/10 px-4">
          <AlertTriangle className="w-9 h-9 text-amber-500 mb-2" />
          <p className="font-medium text-amber-800 dark:text-amber-300">Serviço temporariamente indisponível</p>
          <p className="text-xs text-amber-700/80 dark:text-amber-400/80 max-w-md mt-1">
            {unavailableMsg}
          </p>
        </div>
      ) : submissions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center border-2 border-dashed border-gray-100 dark:border-slate-800 rounded-lg">
          <Send className="w-10 h-10 text-slate-300 mb-2" />
          <p className="font-medium text-slate-600 dark:text-slate-400">Nenhuma submissão registada</p>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Gere um ficheiro SAF-T no painel superior para que a transmissão automatizada seja iniciada e registada neste painel.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Período</th>
                  <th className="py-3 px-4">Estado AGT</th>
                  <th className="py-3 px-4">Hash Integridade (SHA-256)</th>
                  <th className="py-3 px-4">Totais SAF-T</th>
                  <th className="py-3 px-4">N.º Receção AGT</th>
                  <th className="py-3 px-4 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
                {submissions.map((sub) => (
                  <React.Fragment key={sub.id}>
                    <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50 transition-colors">
                      <td className="py-4 px-4 font-bold text-slate-800 dark:text-white flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                        {sub.period}
                      </td>
                      <td className="py-4 px-4">
                        {getStatusBadge(sub.status)}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5" title={sub.hash}>
                          <Hash className="w-3 h-3 text-slate-400" />
                          {sub.hash ? `${sub.hash.substring(0, 10)}...${sub.hash.substring(sub.hash.length - 8)}` : "—"}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        {sub.statistics ? (
                          <div className="text-xs space-y-0.5 text-slate-600 dark:text-slate-400">
                            <div className="flex items-center gap-1">
                              <BarChart3 className="w-3 h-3 text-slate-400" />
                              <span>{sub.statistics.totalInvoices} Faturas</span>
                            </div>
                            <span className="font-semibold text-slate-800 dark:text-slate-300">
                              {sub.statistics.totalAmount.toLocaleString("pt-AO", { style: "currency", currency: "AOA" })}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Sem estatísticas</span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {sub.receiptId ? (
                          <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {sub.receiptId}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {sub.responseLogs && (
                            <button
                              onClick={() => setSelectedLogs(selectedLogs === sub.id ? null : sub.id)}
                              className="px-2 py-1 text-xs text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 border border-gray-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Logs
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDownloadXml(sub.period)}
                            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                            title="Descarregar XML"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleRetry(sub.id)}
                            disabled={sub.status === "TRANSMITTING" || actionId === sub.id}
                            className={`p-1 flex items-center justify-center gap-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                              sub.status === "SUBMITTED" 
                                ? "text-slate-300 hover:text-slate-400 cursor-not-allowed" 
                                : "text-indigo-600 dark:text-indigo-400 hover:text-indigo-800"
                            }`}
                            title="Transmitir / Tentar Novamente"
                          >
                            <Send className={`w-4 h-4 ${sub.status === "TRANSMITTING" ? "animate-pulse" : ""}`} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {/* Log details expand block */}
                    {selectedLogs === sub.id && (
                      <tr>
                        <td colSpan={6} className="bg-slate-50 dark:bg-slate-900/50 p-4 border-t border-b border-gray-100 dark:border-slate-800">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                <ShieldCheck className="w-4 h-4 text-indigo-500" />
                                Histórico de Eventos & Logs de Comunicação da AGT
                              </h4>
                              <button 
                                onClick={() => setSelectedLogs(null)} 
                                className="text-xs text-slate-400 hover:text-slate-600"
                              >
                                Fechar logs
                              </button>
                            </div>
                            <pre className="text-xs bg-slate-900 text-slate-200 p-3.5 rounded-lg font-mono overflow-x-auto leading-relaxed border border-slate-800 whitespace-pre-wrap">
                              {sub.responseLogs}
                            </pre>
                            {sub.errors && sub.errors.length > 0 && (
                              <div className="bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 p-3 rounded-lg text-xs border border-red-200/50 dark:border-red-900/50">
                                <p className="font-bold mb-1">Erros Detetados:</p>
                                <ul className="list-disc pl-4 space-y-1">
                                  {sub.errors.map((err, idx) => (
                                    <li key={idx}>{err}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
