import React, { useState, useMemo } from "react";
import { Plus, Search, Globe, Truck, Edit2, Trash2 } from "lucide-react";
import { OnlinePurchase } from "../types";

export function OnlinePurchasesSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-6 w-44 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-7 w-28 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        </div>
        <div className="w-full max-w-xs h-9 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-7 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-full shrink-0"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between min-h-[140px]"
          >
            <div className="space-y-3">
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0" />
                <div className="h-4 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
              </div>
              <div className="space-y-1.5">
                <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-3 w-1/2 bg-slate-100 dark:bg-slate-700/50 rounded" />
              </div>
            </div>
            <div className="pt-3 border-t border-slate-50 dark:border-slate-700 flex justify-between items-center mt-3">
              <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface OnlinePurchasesViewProps {
  purchases: OnlinePurchase[];
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  loading?: boolean;
}

export function OnlinePurchasesView({
  purchases,
  onAdd,
  onEdit,
  onDelete,
  loading,
}: OnlinePurchasesViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pendente" | "enviado" | "recebido" | "cancelado"
  >("all");

  const filteredPurchases = useMemo(() => {
    let result = [...purchases];
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.description.toLowerCase().includes(s) ||
          p.trackingNumber?.toLowerCase().includes(s) ||
          p.storeName.toLowerCase().includes(s),
      );
    }
    if (statusFilter !== "all") {
      result = result.filter((p) => p.status === statusFilter);
    }
    return result.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [purchases, search, statusFilter]);

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "pendente":
        return "Pendente";
      case "enviado":
        return "Enviado";
      case "recebido":
        return "Recebido";
      case "cancelado":
        return "Cancelado";
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pendente":
        return "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400";
      case "enviado":
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400";
      case "recebido":
        return "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "cancelado":
        return "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400";
      default:
        return "bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-400";
    }
  };

  if (loading) {
    return <OnlinePurchasesSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            Compras Diversas
          </h2>
          <button
            onClick={onAdd}
            className="flex items-center gap-2 px-3 py-1.5 bg-brand-gradient text-white rounded-xl shadow-sm hover:shadow-md transition-all active:scale-95 text-[10px] font-black uppercase tracking-wider"
          >
            <Plus size={14} /> Nova Compra
          </button>
        </div>
        <div className="flex-1 max-w-xs relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar..."
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/20 transition-all dark:text-white"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
        {(["all", "pendente", "enviado", "recebido", "cancelado"] as const).map(
          (status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                statusFilter === status
                  ? "bg-brand-gradient border-transparent text-white shadow-md shadow-brand-accent/20"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              {status === "all" ? "Todos" : getStatusLabel(status)}
            </button>
          ),
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredPurchases.map((purchase) => (
          <div
            key={purchase.id}
            className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center">
                <Globe size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {purchase.description}
                  </h4>
                  <span
                    className={`text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tighter ${getStatusColor(purchase.status)}`}
                  >
                    {getStatusLabel(purchase.status)}
                  </span>
                  {purchase.marketType && (
                    <span className="text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tighter bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {purchase.marketType === "formal"
                        ? "Mercado Formal"
                        : purchase.marketType === "informal"
                          ? "Mercado Informal"
                          : "Online"}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                  <span>
                    {purchase.storeName} •{" "}
                    {new Date(purchase.date).toLocaleDateString()}
                  </span>
                  {purchase.trackingNumber && (
                    <span className="flex items-center gap-1 text-indigo-500 font-bold">
                      <Truck size={10} /> {purchase.trackingNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4">
              <div className="text-right">
                <p className="text-xs font-black text-slate-900 dark:text-white">
                  Kz {purchase.amount.toLocaleString()}
                </p>
                <p className="text-[10px] font-bold text-slate-400 uppercase">
                  Total
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onEdit(purchase.id)}
                  className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => onDelete(purchase.id)}
                  className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
        {filteredPurchases.length === 0 && (
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-dashed border-slate-200 dark:border-slate-700">
            <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900/50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Globe className="text-slate-300" size={32} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
              Nenhuma compra encontrada
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Não encontramos nenhuma compra com os critérios atuais.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
