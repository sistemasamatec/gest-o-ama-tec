import { safeOpen } from '../lib/utils';
import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Filter,
  User,
  Smartphone,
  Clock,
  History,
  Download,
  ArrowUpDown,
  Eye,
  Stethoscope,
  Trash2,
  BrainCircuit,
  Pencil,
  Plus,
} from "lucide-react";
import { ServiceOrder, Client, Tab, ViewState, OSStatus } from "../types";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { DenseTable } from "../ui/DenseTable";
import { useAuth } from "../contexts/AuthContext";
import {
  handleDownloadServiceOrderPDF,
  shareOrSendDocumentWithPDF,
} from "../lib/pdfUtils";

interface OSListProps {
  orders?: ServiceOrder[];
  clients?: Client[];
  onDetail: (id: string) => void;
  onNavigate: (tab: Tab, view: ViewState) => void;
  onDownloadPDF: (order: ServiceOrder, client: Client | undefined) => void;
  onViewPDF: (order: ServiceOrder, client: Client | undefined) => void;
  onDownloadTechnicalReport: (order: ServiceOrder, client: Client) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAiDiagnosis?: (order: ServiceOrder) => void;
  onAdd?: () => void;
  loading?: boolean;
}

export function OSSkeleton() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto animate-pulse">
      {/* Header Panel Skeleton */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-3.5 w-72 sm:w-96 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="h-9 w-full md:w-64 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
          <div className="h-9 w-28 bg-slate-200 dark:bg-slate-700 rounded-xl shrink-0" />
        </div>
      </div>

      {/* KPI Cards Row Skeleton (4 cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-2 flex flex-col justify-between min-h-[110px]"
          >
            <div className="space-y-1.5">
              <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-40 bg-slate-100 dark:bg-slate-700/50 rounded" />
            </div>
            <div className="h-8 w-16 bg-slate-200 dark:bg-slate-700 rounded-lg mt-2" />
          </div>
        ))}
      </div>

      {/* Filter and Sorting Row Skeleton */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="h-6 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-lg shrink-0" />
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-6 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-lg shrink-0"
            />
          ))}
        </div>

        {/* Technician Filters */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-50 dark:border-slate-700/50">
          <div className="h-6 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-lg shrink-0" />
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-6 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-lg shrink-0"
            />
          ))}
        </div>
      </div>

      {/* DenseTable Container Skeleton */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-5">
        <div className="space-y-1.5">
          <div className="h-5 w-52 bg-slate-200 dark:bg-slate-700 rounded-lg" />
          <div className="h-3.5 w-80 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
        </div>

        {/* Table Rows Skeleton */}
        <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {/* Table Header Placeholder */}
          <div className="py-3 grid grid-cols-6 gap-4">
            <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded hidden md:block" />
            <div className="h-3 w-20 bg-slate-200 dark:bg-slate-700 rounded hidden sm:block" />
            <div className="h-3 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="h-3 w-14 bg-slate-200 dark:bg-slate-700 rounded text-right ml-auto" />
          </div>

          {/* Table Rows (7 rows) */}
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="py-3.5 grid grid-cols-6 gap-4 items-center">
              {/* Código / Cliente */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-14 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-4 w-28 sm:w-36 bg-slate-200 dark:bg-slate-700 rounded" />
              </div>

              {/* Equipamento */}
              <div className="space-y-1.5">
                <div className="h-3.5 w-24 sm:w-32 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-2 w-14 bg-slate-100 dark:bg-slate-700/60 rounded" />
              </div>

              {/* Técnico Alocado */}
              <div className="hidden md:block">
                <div className="h-3.5 w-24 bg-slate-100 dark:bg-slate-700/60 rounded" />
              </div>

              {/* Data Abertura */}
              <div className="hidden sm:block">
                <div className="h-3.5 w-20 bg-slate-100 dark:bg-slate-700/60 rounded" />
              </div>

              {/* Estado */}
              <div>
                <div className="h-6 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-full" />
              </div>

              {/* Ações */}
              <div className="flex items-center gap-1.5 justify-end">
                <div className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700/50" />
                <div className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700/50" />
                <div className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700/50" />
                <div className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-700/50 hidden sm:block" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OSList({
  orders = [],
  clients = [],
  onDetail,
  onNavigate,
  onDownloadPDF,
  onViewPDF,
  onDownloadTechnicalReport,
  onEdit,
  onDelete,
  onAiDiagnosis,
  onAdd,
  loading,
}: OSListProps) {
  const { companyInfo } = useAuth();
  const [sortBy, setSortBy] = useState<"createdAt" | "status">("createdAt");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OSStatus | "all">("all");
  const [technicianFilter, setTechnicianFilter] = useState<string | "all">(
    "all",
  );

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = (orders && orders.length > 0) || (clients && clients.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fallback: dismiss skeleton after 1000ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [orders, clients]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  const technicians = useMemo(() => {
    const techs = new Set<string>();
    orders.forEach((o) => {
      if (o.team && o.team.length > 0) {
        o.team.forEach((member) => {
           if (member.name) techs.add(member.name);
        });
      } else if (o.technician) {
        techs.add(o.technician);
      }
    });
    return Array.from(techs).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    let result = [...orders];

    if (statusFilter !== "all") {
      result = result.filter((o) => o.status === statusFilter);
    }

    if (technicianFilter !== "all") {
      result = result.filter((o) => {
         if (o.team && o.team.length > 0) {
            return o.team.some(member => member.name === technicianFilter);
         }
         return o.technician === technicianFilter;
      });
    }

    if (search) {
      const s = search.toLowerCase();
      result = result.filter((o) => {
        const client = clients.find((c) => c.id === o.clientId);
        const teamMatch = o.team ? o.team.some(member => member.name.toLowerCase().includes(s)) : false;
        return (
          o.id.toLowerCase().includes(s) ||
          o.osNumber?.toLowerCase().includes(s) ||
          o.brand.toLowerCase().includes(s) ||
          o.model.toLowerCase().includes(s) ||
          client?.name.toLowerCase().includes(s) ||
          (o.technician && o.technician.toLowerCase().includes(s)) ||
          teamMatch
        );
      });
    }

    return result;
  }, [orders, statusFilter, technicianFilter, search, clients]);

  const sortedOrders = useMemo(() => {
    const result = [...filteredOrders];
    result.sort((a, b) => {
      if (sortBy === "createdAt") {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
      } else {
        const valA = a.status || "";
        const valB = b.status || "";
        return sortOrder === "desc"
          ? valB.localeCompare(valA)
          : valA.localeCompare(valB);
      }
    });
    return result;
  }, [filteredOrders, sortBy, sortOrder]);

  const getStatusBadgeVariant = (status?: OSStatus | string): "neutral" | "success" | "warning" | "error" => {
    switch (status) {
      case "aberto":
      case "entrada":
        return "neutral";
      case "diagnostico":
      case "orcamento":
      case "aprovacao":
        return "warning";
      case "irreparavel":
        return "error";
      case "aprovado":
      case "reparacao":
      case "teste":
      case "concluido":
      case "entrega":
        return "success";
      default:
        return "neutral";
    }
  };

  const getStatusLabel = (status?: string) => {
    if (!status) return "N/A";
    switch (status) {
      case "aguardando_peca":
        return "Aguardando Peça";
      case "irreparavel":
        return "Irreparável";
      case "aprovacao":
        return "Aprovação";
      case "reparacao":
        return "Reparação";
      case "diagnostico":
        return "Diagnóstico";
      case "orcamento":
        return "Orçamento";
      default:
        return status.toUpperCase();
    }
  };

  if (isLoading) {
    return <OSSkeleton />;
  }

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Ordens de Serviço
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Supervisão e triagem de reparações, estimativas e diagnósticos técnicos
          </p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Pesquisar OS, cliente ou equipamento..."
              className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-500 transition-colors shadow-sm text-slate-700 dark:text-slate-300"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {onAdd && (
            <button
              onClick={onAdd}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-500 text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-brand-600 transition-all shadow-xl shadow-brand-500/10 shrink-0"
            >
              <Plus className="w-4 h-4" /> Nova OS
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card title="Total de Ordens" subtitle="Volume acumulado de OS">
          <span className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1 block">
            {orders.length}
          </span>
        </Card>
        <Card title="Em Diagnóstico" subtitle="Equipamentos na bancada de testes">
          <span className="text-2xl font-black text-blue-500 mt-1 block">
            {orders.filter(o => o.status === "diagnostico").length}
          </span>
        </Card>
        <Card title="Pendente Orçamento" subtitle="Aguardando precificação / aprovação">
          <span className="text-2xl font-black text-amber-500 mt-1 block">
            {orders.filter(o => o.status === "orcamento" || o.status === "aprovacao").length}
          </span>
        </Card>
        <Card title="Concluídas & Entregues" subtitle="Reparações finalizadas com sucesso">
          <span className="text-2xl font-black text-emerald-500 mt-1 block">
            {orders.filter(o => o.status === "concluido" || o.status === "entrega").length}
          </span>
        </Card>
      </div>

      {/* Filter and Sorting Row */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-50 dark:bg-slate-900 rounded-lg text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">
            <Filter size={10} /> Estado
          </div>
          <button
            onClick={() => setStatusFilter("all")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border ${
              statusFilter === "all"
                ? "bg-brand-500 border-brand-500 text-white"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50"
            }`}
          >
            Todos
          </button>
          {["aberto", "diagnostico", "orcamento", "aprovado", "concluido"].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status as OSStatus)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border ${
                statusFilter === status
                  ? "bg-brand-500 border-brand-500 text-white"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50"
              }`}
            >
              {getStatusLabel(status)}
            </button>
          ))}
        </div>

        {/* Technician Filters */}
        {technicians.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-50 dark:border-slate-700/50">
            <div className="flex items-center gap-1 px-2.5 py-1 bg-slate-50 dark:bg-slate-900 rounded-lg text-[10px] font-black uppercase text-slate-400 dark:text-slate-500">
              <User size={10} /> Técnico
            </div>
            <button
              onClick={() => setTechnicianFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border ${
                technicianFilter === "all"
                  ? "bg-indigo-500 border-indigo-500 text-white"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50"
              }`}
            >
              Todos
            </button>
            {technicians.map((tech) => (
              <button
                key={tech}
                onClick={() => setTechnicianFilter(tech)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all border ${
                  technicianFilter === tech
                    ? "bg-indigo-500 border-indigo-500 text-white"
                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50"
                }`}
              >
                {tech}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* DenseTable Container */}
      <Card title="Ordens de Serviço em Aberto" subtitle="Gestão operacional de contratos e intervenções em curso">
        <DenseTable
          data={sortedOrders}
          columns={[
            {
              header: "Código / Cliente",
              accessor: (row: ServiceOrder) => {
                const client = clients.find((c) => c.id === row.clientId);
                return (
                  <div className="flex flex-col cursor-pointer" onClick={() => onDetail(row.id)}>
                    <span className="text-[10px] font-black text-brand-500 uppercase tracking-wider">
                      {row.osNumber || row.id.substring(0, 8)}
                    </span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 hover:text-brand-500 transition-colors">
                      {client?.name || "Cliente Desconhecido"}
                    </span>
                  </div>
                );
              },
              sortKey: "clientId"
            },
            {
              header: "Equipamento",
              accessor: (row: ServiceOrder) => (
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {row.brand} {row.model}
                    </span>
                    {row.additionalEquipments && row.additionalEquipments.length > 0 && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                        +{row.additionalEquipments.length} equip.
                      </span>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                    {row.equipmentType}
                  </span>
                </div>
              ),
              sortKey: "brand"
            },
            {
              header: "Técnico Alocado",
              accessor: (row: ServiceOrder) => (
                <span className="text-slate-600 dark:text-slate-400 font-semibold">
                  {row.team && row.team.length > 0 ? row.team.map(m => m.name).join(", ") : row.technician || "Sem Técnico"}
                </span>
              ),
              sortKey: "technician"
            },
            {
              header: "Data Abertura",
              accessor: (row: ServiceOrder) => (
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  {new Date(row.createdAt).toLocaleDateString("pt-PT")}
                </span>
              ),
              sortKey: "createdAt"
            },
            {
              header: "Estado",
              accessor: (row: ServiceOrder) => (
                <Badge variant={getStatusBadgeVariant(row.status)}>
                  {getStatusLabel(row.status)}
                </Badge>
              ),
              sortKey: "status"
            },
            {
              header: "Ações",
              accessor: (row: ServiceOrder) => {
                const client = clients.find((c) => c.id === row.clientId);
                return (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        if (client) {
                          onNavigate("clients", {
                            type: "detail",
                            id: client.id,
                          });
                        }
                      }}
                      className="p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-all"
                      title="Histórico do Cliente"
                    >
                      <History size={13} />
                    </button>
                    {row.status === "entrega" && client?.whatsapp && (
                      <button
                        onClick={async () => {
                          const message = `Olá, ${client.name}! Esperamos que o seu equipamento (${row.equipmentType}) esteja a funcionar perfeitamente. Em anexo enviamos o comprovativo da Ordem de Serviço concluída. Diga-nos se precisar de mais assistência ou agende uma revisão!`;
                          try {
                            const blob = await handleDownloadServiceOrderPDF(row, client, companyInfo || ({} as any), "blob");
                            if (blob) {
                              const sanitizedId = (row.osNumber || row.id).replace(/[\/\\?%*:|"<>]/g, '_');
                              await shareOrSendDocumentWithPDF({
                                title: `Guia OS ${row.osNumber || row.id}`,
                                filename: `OS_${sanitizedId}.pdf`,
                                message,
                                phone: client.whatsapp,
                                pdfBlob: blob,
                              });
                              return;
                            }
                          } catch (err) {
                            console.error("Erro ao partilhar PDF no follow-up:", err);
                          }
                          const cleanPhone = client.whatsapp.replace(/\D/g, "");
                          const formattedPhone = cleanPhone.startsWith("244") ? cleanPhone : `244${cleanPhone}`;
                          safeOpen(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`, "_blank");
                        }}
                        className="p-1 text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded transition-all"
                        title="Follow-up SMS / WhatsApp com PDF da OS"
                      >
                        <Smartphone size={13} />
                      </button>
                    )}
                    <button
                      onClick={() => onDownloadPDF(row, client)}
                      className="p-1 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded transition-all"
                      title="Baixar PDF da OS"
                    >
                      <Download size={13} />
                    </button>
                    {onAiDiagnosis && (
                      <button
                        onClick={() => onAiDiagnosis(row)}
                        className="p-1 text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-950/30 rounded transition-all"
                        title="Diagnóstico IA"
                      >
                        <BrainCircuit size={13} />
                      </button>
                    )}
                    {onEdit && (
                      <button
                        onClick={() => onEdit(row.id)}
                        className="p-1 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded transition-all"
                        title="Editar"
                      >
                        <Pencil size={13} />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        onClick={() => onDelete(row.id)}
                        className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded transition-all"
                        title="Apagar"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                );
              },
              sortKey: "id"
            }
          ]}
        />
      </Card>
    </div>
  );
}
