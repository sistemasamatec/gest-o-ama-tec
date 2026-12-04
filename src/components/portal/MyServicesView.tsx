import React, { useState, useEffect } from "react";
import { Package, ShieldCheck, FileText, Clock, ArrowLeft, CheckCircle2, Wrench, AlertTriangle, FileCheck, ExternalLink, Download } from "lucide-react";
import { db } from "../../firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { ServiceOrder } from "../../types";

interface MyServicesViewProps {
  clientId: string;
  clientPhone?: string;
  onSelectOS?: (os: ServiceOrder) => void;
  onBack: () => void;
}

export function MyServicesView({ clientId, clientPhone = "", onSelectOS, onBack }: MyServicesViewProps) {
  const [activeTab, setActiveTab] = useState<"os" | "equipamentos" | "garantias" | "documentos">("os");
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId && !clientPhone) return;

    // Fetch serviceOrders for this client
    const qByClient = query(collection(db, "serviceOrders"), where("clientId", "==", clientId));

    const unsubscribe = onSnapshot(
      qByClient,
      (snapshot) => {
        const list: ServiceOrder[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as ServiceOrder);
        });
        // Sort descending by createdAt
        list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        setServiceOrders(list);
        setLoading(false);
      },
      (err) => {
        console.warn("[MyServicesView] Error loading service orders:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [clientId, clientPhone]);

  // Extract registered equipment from serviceOrders
  const equipments = serviceOrders.map((os) => ({
    osNumber: os.osNumber,
    osId: os.id,
    category: os.equipmentType || "Informática",
    brand: os.brand || "Não informada",
    model: os.model || "Não especificado",
    serial: os.serialNumber || "S/N não registado",
    entryDate: os.createdAt,
    status: os.status,
  }));

  // Extract warranties
  const warranties = serviceOrders
    .filter((os) => os.warrantyDays && os.warrantyDays > 0 && (os.status === "entrega" || os.status === "entregue"))
    .map((os) => {
      const completionDate = new Date(os.updatedAt || os.createdAt);
      const expirationDate = new Date(completionDate.getTime() + (os.warrantyDays || 30) * 86400000);
      const isExpired = new Date() > expirationDate;
      return {
        osNumber: os.osNumber,
        equipment: `${os.equipmentType || ''} ${os.brand || ''} ${os.model || ''}`,
        warrantyDays: os.warrantyDays,
        completionDate,
        expirationDate,
        isExpired,
      };
    });

  // Extract technical documents
  const documents = serviceOrders
    .filter((os) => os.technicalDiagnosis || os.solution || os.priceCharged || os.estimatedCost || os.proofOfPaymentUrl)
    .map((os) => ({
      osNumber: os.osNumber,
      equipment: `${os.brand || ''} ${os.model || ''}`,
      report: os.technicalDiagnosis || os.solution,
      budget: os.priceCharged || os.estimatedCost,
      proofUrl: os.proofOfPaymentUrl,
      date: os.updatedAt || os.createdAt,
    }));

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
        <button
          onClick={onBack}
          className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            Meus Serviços, Equipamentos & Garantias
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Histórico consolidado dos seus equipamentos e assistências técnicas efetuadas.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 mb-6 overflow-x-auto gap-2">
        <button
          onClick={() => setActiveTab("os")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeTab === "os"
              ? "border-cyan-600 text-cyan-600 dark:text-cyan-400"
              : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Wrench className="w-4 h-4" /> Ordens de Serviço ({serviceOrders.length})
        </button>

        <button
          onClick={() => setActiveTab("equipamentos")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeTab === "equipamentos"
              ? "border-cyan-600 text-cyan-600 dark:text-cyan-400"
              : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Package className="w-4 h-4" /> Equipamentos Registados ({equipments.length})
        </button>

        <button
          onClick={() => setActiveTab("garantias")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeTab === "garantias"
              ? "border-cyan-600 text-cyan-600 dark:text-cyan-400"
              : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Garantias ({warranties.length})
        </button>

        <button
          onClick={() => setActiveTab("documentos")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeTab === "documentos"
              ? "border-cyan-600 text-cyan-600 dark:text-cyan-400"
              : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <FileText className="w-4 h-4" /> Relatórios & Documentos ({documents.length})
        </button>
      </div>

      {/* Tab 1: OS List */}
      {activeTab === "os" && (
        <div className="space-y-3">
          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-20 bg-cyan-500/20 rounded" />
                      <div className="h-4 w-36 bg-slate-200 dark:bg-slate-700 rounded" />
                    </div>
                    <div className="h-3 w-56 max-w-full bg-slate-100 dark:bg-slate-700/60 rounded" />
                    <div className="h-2.5 w-24 bg-slate-100 dark:bg-slate-700/40 rounded" />
                  </div>
                  <div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 rounded-full" />
                </div>
              ))}
            </div>
          ) : serviceOrders.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl">
              Nenhuma ordem de serviço registada neste perfil.
            </div>
          ) : (
            serviceOrders.map((os) => (
              <div
                key={os.id}
                onClick={() => onSelectOS && onSelectOS(os)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      {os.osNumber?.startsWith("OS-") ? os.osNumber : `OS-${os.osNumber}`}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {os.brand} {os.model}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                    {os.reportedDefect || os.problem || "Sem descrição"}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Entrada: {new Date(os.createdAt).toLocaleDateString("pt-PT")}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                    {os.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Equipments */}
      {activeTab === "equipamentos" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {equipments.length === 0 ? (
            <div className="col-span-2 p-8 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl">
              Nenhum equipamento registado.
            </div>
          ) : (
            equipments.map((eq, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{eq.brand} {eq.model}</span>
                  <span className="text-[10px] font-mono bg-cyan-50 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 px-2 py-0.5 rounded-full font-semibold">{eq.osNumber?.startsWith("OS-") ? eq.osNumber : `OS-${eq.osNumber}`}</span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <div><strong>Categoria:</strong> {eq.category}</div>
                  <div><strong>Nº de Série:</strong> <span className="font-mono">{eq.serial}</span></div>
                  <div><strong>Registado em:</strong> {new Date(eq.entryDate).toLocaleDateString("pt-PT")}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Warranties */}
      {activeTab === "garantias" && (
        <div className="space-y-3">
          {warranties.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl">
              Não existem garantias ativas para os seus equipamentos de momento.
            </div>
          ) : (
            warranties.map((w, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <ShieldCheck className={`w-4 h-4 ${w.isExpired ? "text-slate-400" : "text-emerald-500"}`} />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{w.equipment}</span>
                    <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">(OS-{w.osNumber})</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Garantia de {w.warrantyDays} dias • Válida até: {w.expirationDate.toLocaleDateString("pt-PT")}
                  </div>
                </div>
                <div>
                  {w.isExpired ? (
                    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">Expirada</span>
                  ) : (
                    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Ativa</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Documents */}
      {activeTab === "documentos" && (
        <div className="space-y-3">
          {documents.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl">
              Sem relatórios ou documentos associados.
            </div>
          ) : (
            documents.map((doc, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Relatório Técnico - OS-{doc.osNumber}</span>
                  <span className="text-[10px] text-slate-400">{new Date(doc.date).toLocaleDateString("pt-PT")}</span>
                </div>
                {doc.report && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                    {doc.report}
                  </p>
                )}
                {doc.proofUrl && (
                  <a
                    href={doc.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-cyan-600 hover:underline font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> Ver Comprovativo de Pagamento
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
