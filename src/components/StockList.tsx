import React, { useState, useMemo, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  Plus,
  Printer,
  Search,
  Filter,
  ArrowUpDown,
  Package,
  MapPin,
  ShoppingCart,
  Wrench,
  Edit2,
  Trash2,
  Pencil,
  History,
  Scale,
  Cpu,
  TrendingUp,
  PackageCheck,
} from "lucide-react";
import {
  Equipment,
  PhysicalInventorySession,
  ServiceOrder,
  StockItem,
  StockMovement,
  StockRequisition,
} from "../types";
import { canPerformAction } from "../utils/rbac";
import { resolveStockCondition } from "../lib/stockIntelligence";
import {
  StockCompatibilityCheckerPanel,
  StockIntelligenceDashboardPanel,
  StockRequisitionsPanel,
} from "./stock/StockIntelligencePanels";

import { LoadMoreButton } from "./LoadMoreButton";
interface StockListProps {
  stock?: StockItem[];
  stockMovements?: StockMovement[];
  orders?: ServiceOrder[];
  equipment?: Equipment[];
  physicalInventorySessions?: PhysicalInventorySession[];
  stockRequisitions?: StockRequisition[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onSell: (item: StockItem) => void;
  onPurchase: () => void;
  onScrapToParts: (item: StockItem) => void;
  onDownloadPDF?: (stock: StockItem[]) => void;
  onAdd?: () => void;
  onAdjust?: (item: StockItem) => void;
  onHistory?: (item: StockItem) => void;
  loading?: boolean;
}

export function StockSkeleton() {
  return (
    <div className="space-y-4">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-7 w-40 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
          <div className="h-9 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
          <div className="h-7 w-28 bg-slate-200 dark:bg-slate-700 rounded-xl hidden sm:block skeleton-shimmer" />
        </div>
        <div className="w-full sm:w-64 h-9 bg-slate-100 dark:bg-slate-700/60 rounded-xl skeleton-shimmer" />
      </div>

      {/* Filter Pills Skeleton */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <div className="h-7 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-lg shrink-0 skeleton-shimmer" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-7 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-full shrink-0 skeleton-shimmer"
          />
        ))}
      </div>

      {/* Stock Cards Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 h-full min-h-[110px]"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0 skeleton-shimmer" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded skeleton-shimmer" />
                <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              <div className="space-y-1.5 text-right hidden sm:block">
                <div className="h-3.5 w-10 bg-slate-200 dark:bg-slate-700 rounded ml-auto skeleton-shimmer" />
                <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/60 rounded ml-auto skeleton-shimmer" />
              </div>
              <div className="flex items-center gap-1">
                <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-700/50 skeleton-shimmer" />
                <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-700/50 skeleton-shimmer" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StockList({
  stock = [],
  stockMovements = [],
  orders = [],
  equipment = [],
  physicalInventorySessions = [],
  stockRequisitions = [],
  onEdit,
  onDelete,
  onSell,
  onPurchase,
  onScrapToParts,
  onDownloadPDF,
  onAdd,
  onAdjust,
  onHistory,
  loading,
}: StockListProps) {
  const { currentUserData } = useAuth();
  const isTecnico = currentUserData?.role === "tecnico";
  const canApproveRequisitions = canPerformAction(
    currentUserData?.role,
    "approve_stock_requisition",
  );
  const canOverrideNegative = canPerformAction(
    currentUserData?.role,
    "override_negative_stock",
  );

  const [subTab, setSubTab] = useState<
    "catalogo" | "requisicoes" | "inteligencia" | "compatibilidade"
  >("catalogo");
  const pendingRequisitionsCount = useMemo(
    () => stockRequisitions.filter((r) => r.status === "pending").length,
    [stockRequisitions],
  );

  const [sortBy, setSortBy] = useState<"name" | "quantity" | "sellingPrice">(
    "name",
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<
    "all" | "part" | "scrap" | "material_empresa" | "componente"
  >("all");

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = stock && stock.length > 0;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [stock]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  const filteredStock = useMemo(() => {
    let result = [...stock];

    if (search) {
      const s = search.toLowerCase();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(s) ||
          item.brand.toLowerCase().includes(s),
      );
    }

    if (filterType !== "all") {
      result = result.filter((item) => item.itemType === filterType);
    }

    return result.sort((a, b) => {
      let valA: any = a[sortBy];
      let valB: any = b[sortBy];

      if (typeof valA === "string") {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [stock, sortBy, sortOrder, search, filterType]);

  const toggleSort = (field: "name" | "quantity" | "sellingPrice") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const getItemTypeLabel = (type?: string) => {
    switch (type) {
      case "part":
        return "Peça";
      case "scrap":
        return "Sucata";
      case "material_empresa":
        return "Material Empresa";
      case "componente":
        return "Componente";
      default:
        return "Peça";
    }
  };

  const getItemTypeColor = (type?: string) => {
    switch (type) {
      case "part":
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400";
      case "scrap":
        return "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400";
      case "material_empresa":
        return "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400";
      case "componente":
        return "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400";
      default:
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400";
    }
  };

  if (isLoading) {
    return <StockSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            Gestão de Stock
          </h2>
          {!isTecnico && onAdd && (
            <button
              onClick={onAdd}
              className="flex items-center gap-2 px-4 py-2 bg-brand-accent text-white rounded-xl shadow-sm shadow-brand-accent/20 hover:scale-105 active:scale-95 transition-all font-bold text-sm"
              title="Novo Item"
            >
              <Plus size={16} /> Novo
            </button>
          )}
          {!isTecnico && (
            <button
              onClick={onPurchase}
              className="flex items-center gap-2 px-3 py-1.5 bg-brand-gradient text-white rounded-xl shadow-sm hover:shadow-md transition-all active:scale-90 text-[10px] font-black uppercase tracking-wider"
            >
              <Plus size={14} /> Nova Compra
            </button>
          )}
          {onDownloadPDF && (
            <button
              onClick={() => onDownloadPDF(stock)}
              className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl shadow-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-all active:scale-90 text-[10px] font-black uppercase tracking-wider"
            >
              <Printer size={14} /> Exportar PDF
            </button>
          )}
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

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        {[
          { id: "catalogo", label: "Catálogo & Armazém", icon: Package },
          {
            id: "requisicoes",
            label: `Requisições OS${pendingRequisitionsCount > 0 ? ` (${pendingRequisitionsCount})` : ""}`,
            icon: PackageCheck,
          },
          { id: "inteligencia", label: "Inteligência & Alertas", icon: TrendingUp },
          { id: "compatibilidade", label: "Compatibilidade", icon: Cpu },
        ].map((tabItem) => {
          const Icon = tabItem.icon;
          const active = subTab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setSubTab(tabItem.id as any)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? "bg-brand-gradient text-white shadow-sm"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-700 hover:border-slate-300"
              }`}
            >
              <Icon size={14} />
              {tabItem.label}
            </button>
          );
        })}
      </div>

      {subTab === "requisicoes" && (
        <StockRequisitionsPanel
          requisitions={stockRequisitions}
          stock={stock}
          canApprove={canApproveRequisitions}
          canOverrideNegative={canOverrideNegative}
          currentUserUid={currentUserData?.uid || currentUserData?.id || "system"}
          currentUserName={currentUserData?.name || "Utilizador"}
        />
      )}

      {subTab === "inteligencia" && (
        <StockIntelligenceDashboardPanel
          stock={stock}
          movements={stockMovements}
          orders={orders}
          physicalSessions={physicalInventorySessions}
          hideValues={isTecnico}
        />
      )}

      {subTab === "compatibilidade" && (
        <StockCompatibilityCheckerPanel stock={stock} equipment={equipment} />
      )}

      {subTab === "catalogo" && (
      <>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
            <Filter size={10} className="text-slate-400 dark:text-slate-500" />
            <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
              Filtrar:
            </span>
          </div>
          {(
            ["all", "part", "scrap", "material_empresa", "componente"] as const
          ).map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                filterType === type
                  ? "bg-brand-gradient border-transparent text-white shadow-md shadow-brand-accent/20"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              {type === "all" ? "Todos" : getItemTypeLabel(type)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar border-t border-slate-50 dark:border-slate-800 pt-2">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
            <ArrowUpDown
              size={10}
              className="text-slate-400 dark:text-slate-500"
            />
            <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
              Ordenar:
            </span>
          </div>
          {[
            { id: "name", label: "Nome" },
            { id: "quantity", label: "Qtd" },
            { id: "sellingPrice", label: "Preço" },
          ].map((option) => (
            <button
              key={option.id}
              onClick={() => toggleSort(option.id as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                sortBy === option.id
                  ? "bg-brand-gradient border-transparent text-white shadow-md shadow-brand-accent/20"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              {option.label}
              {sortBy === option.id && (
                <ArrowUpDown
                  size={10}
                  className={`transition-transform duration-200 ${sortOrder === "desc" ? "rotate-180" : ""}`}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
        {filteredStock.map((item) => {
          const isLowStock = item.quantity <= item.minQuantity;
          return (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm group h-full min-h-[110px] ${
                isLowStock
                  ? "bg-red-50/30 border-red-200 dark:bg-red-900/10 dark:border-red-900/30"
                  : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 overflow-hidden ${
                    isLowStock
                      ? "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400"
                      : "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/40"
                  }`}
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover rounded-xl"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <Package size={20} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white transition-colors group-hover:text-brand-accent truncate max-w-[140px] sm:max-w-[180px]" title={item.name}>
                      {item.name}
                    </h4>
                    <span
                      className={`text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tighter ${getItemTypeColor(item.itemType)}`}
                    >
                      {getItemTypeLabel(item.itemType)}
                    </span>
                    <span className="text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-tighter bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      {resolveStockCondition(item)}
                    </span>
                    {isLowStock && (
                      <span className="px-1.5 py-0.5 bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 text-[8px] font-black rounded uppercase tracking-wider animate-pulse">
                        Stock Baixo
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                    <span>
                      {item.brand} {item.model ? `• ${item.model}` : ""} • {item.type}
                    </span>
                    {item.location && (
                      <span className="flex items-center gap-1 text-indigo-500 font-bold">
                        <MapPin size={10} /> {item.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4">
                <div className="text-right hidden sm:block tabular-nums">
                  <p
                    className={`text-xs font-black ${isLowStock ? "text-red-500" : "text-slate-900 dark:text-white"}`}
                  >
                    {item.quantity}{" "}
                    <span className="text-[10px] font-normal text-slate-400">
                      un
                    </span>
                  </p>
                  {!isTecnico && (
                    <p className="text-[10px] font-bold text-indigo-600">
                      {(item.sellingPrice || 0).toLocaleString("pt-AO", {
                        style: "currency",
                        currency: "AOA",
                      })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {!isTecnico && (
                    <button
                      onClick={() => onSell(item)}
                      className="p-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-lg hover:bg-emerald-100 transition-colors"
                      title="Vender"
                      disabled={item.quantity <= 0}
                    >
                      <ShoppingCart size={14} />
                    </button>
                  )}
                  {!isTecnico && item.itemType === "part" && (
                    <button
                      onClick={() => onScrapToParts(item)}
                      className="p-1.5 bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-slate-100 transition-colors"
                      title="Sucatear"
                    >
                      <Wrench size={14} />
                    </button>
                  )}
                  {!isTecnico && onAdjust && (
                    <button
                      onClick={() => onAdjust(item)}
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                      title="Ajustar Stock"
                    >
                      <Scale size={14} />
                    </button>
                  )}
                  {onHistory && (
                    <button
                      onClick={() => onHistory(item)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                      title="Ver Histórico"
                    >
                      <History size={14} />
                    </button>
                  )}
                  {!isTecnico && (
                    <button
                      onClick={() => onEdit(item.id)}
                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30 rounded-lg transition-colors"
                      title="Editar"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  {!isTecnico && (
                    <button
                      onClick={() => onDelete(item.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                      title="Apagar"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <LoadMoreButton collection="stock" />
      </>
      )}
    </div>
  );
}
