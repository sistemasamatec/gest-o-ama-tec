import React, { useState, useMemo, useEffect } from "react";
import { Supplier, PurchaseOrder, StockItem, OnlinePurchase } from "../types";
import {
  Search,
  Plus,
  Truck,
  Package,
  Clock,
  CheckCircle,
  XCircle,
  Edit2,
  Trash2,
  Eye,
  DollarSign,
  Building2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { OnlinePurchasesView } from "./OnlinePurchasesView";

import { LoadMoreButton } from "./LoadMoreButton";
export function ProcurementSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-64 bg-slate-200 dark:bg-slate-700 rounded-xl" />
          <div className="h-3.5 w-48 bg-slate-100 dark:bg-slate-700/60 rounded-md" />
        </div>
        <div className="h-10 w-44 bg-slate-200 dark:bg-slate-700 rounded-2xl shrink-0" />
      </div>

      {/* Navigation Tabs Skeleton */}
      <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl w-fit">
        <div className="h-9 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-sm" />
        <div className="h-9 w-28 bg-transparent rounded-xl" />
        <div className="h-9 w-36 bg-transparent rounded-xl" />
      </div>

      {/* Search Bar Skeleton */}
      <div className="w-full h-12 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl" />

      {/* Purchase Orders Grid Skeleton (8 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between h-full min-h-[180px]"
          >
            <div className="space-y-4 flex-1">
              {/* Header inside card: Icon + Order ID + Status + Supplier */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                      <div className="h-4 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-lg" />
                    </div>
                    <div className="h-3 w-28 bg-slate-100 dark:bg-slate-700/50 rounded" />
                  </div>
                </div>
              </div>

              {/* Total amount and action buttons */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="space-y-1">
                  <div className="h-2.5 w-10 bg-slate-100 dark:bg-slate-700/50 rounded" />
                  <div className="h-5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                </div>
                <div className="flex gap-1.5 items-center">
                  <div className="h-7 w-16 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
                  <div className="h-7 w-7 bg-slate-100 dark:bg-slate-700/60 rounded-xl" />
                </div>
              </div>
            </div>

            {/* Bottom info: Date + Item count */}
            <div className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-700 grid grid-cols-2 gap-2 mt-auto">
              <div className="h-3 w-16 bg-slate-100 dark:bg-slate-700/50 rounded" />
              <div className="h-3 w-12 bg-slate-100 dark:bg-slate-700/50 rounded ml-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const PurchaseOrdersSkeleton = ProcurementSkeleton;
export const ComprasSkeleton = ProcurementSkeleton;

export interface ProcurementViewProps {
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  stock: StockItem[];
  onlinePurchases?: OnlinePurchase[];
  loading?: boolean;
  onAddSupplier: () => void;
  onEditSupplier: (id: string) => void;
  onDeleteSupplier: (id: string) => void;
  onAddOrder: () => void;
  onUpdateOrderStatus: (id: string, status: PurchaseOrder["status"]) => void;
  onAddOnlinePurchase?: () => void;
  onEditOnlinePurchase?: (id: string) => void;
  onDeleteOnlinePurchase?: (id: string) => void;
}

export function ProcurementView({
  suppliers,
  purchaseOrders,
  stock,
  onlinePurchases,
  loading,
  onAddSupplier,
  onEditSupplier,
  onDeleteSupplier,
  onAddOrder,
  onUpdateOrderStatus,
  onAddOnlinePurchase,
  onEditOnlinePurchase,
  onDeleteOnlinePurchase,
}: ProcurementViewProps) {
  const [activeTab, setActiveTab] = useState<"suppliers" | "orders" | "online">("orders");
  const [search, setSearch] = useState("");
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData =
      (purchaseOrders && purchaseOrders.length > 0) ||
      (suppliers && suppliers.length > 0);

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [purchaseOrders, suppliers]);

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(
      (s) =>
        s.name?.toLowerCase().includes(search.toLowerCase()) ||
        (s.nif && s.nif.toLowerCase().includes(search.toLowerCase())) ||
        (s.bi && s.bi.toLowerCase().includes(search.toLowerCase())),
    );
  }, [suppliers, search]);

  const filteredOrders = useMemo(() => {
    return purchaseOrders
      .filter(
        (o) =>
          o.supplierName?.toLowerCase().includes(search.toLowerCase()) ||
          o.id?.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [purchaseOrders, search]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
      case "received":
        return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "cancelled":
        return "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  if (isLoading) {
    return <ProcurementSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
            Gestão de Compras (Procurement)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
            Controle de fornecedores e ordens de compra
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={activeTab === "suppliers" ? onAddSupplier : activeTab === "online" ? onAddOnlinePurchase : onAddOrder}
            className="bg-brand-gradient text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-brand-accent/20 flex items-center gap-2 active:scale-95 transition-all"
          >
            <Plus size={18} />
            {activeTab === "suppliers"
              ? "Novo Fornecedor"
              : activeTab === "online"
                ? "Nova Compra Diversa"
                : "Nova Ordem de Compra"}
          </button>
        </div>
      </div>

      <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl w-fit">
        <button
          onClick={() => setActiveTab("orders")}
          className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === "orders" ? "bg-white dark:bg-slate-800 text-brand-primary dark:text-sky-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`}
        >
          Ordens de Compra
        </button>
        <button
          onClick={() => setActiveTab("suppliers")}
          className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === "suppliers" ? "bg-white dark:bg-slate-800 text-brand-primary dark:text-sky-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`}
        >
          Fornecedores
        </button>
        <button
          onClick={() => setActiveTab("online")}
          className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === "online" ? "bg-white dark:bg-slate-800 text-brand-primary dark:text-sky-400 shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`}
        >
          Compras Diversas
        </button>
      </div>

      {activeTab === "online" && onlinePurchases ? (
        <OnlinePurchasesView
          purchases={onlinePurchases}
          onAdd={onAddOnlinePurchase || (() => {})}
          onEdit={onEditOnlinePurchase || (() => {})}
          onDelete={onDeleteOnlinePurchase || (() => {})}
        />
      ) : (
        <>
          <div className="relative group">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand-primary dark:group-focus-within:text-sky-400 transition-colors"
              size={18}
            />
            <input
              type="text"
              placeholder={
                activeTab === "suppliers"
                  ? "Pesquisar fornecedores..."
                  : "Pesquisar ordens de compra..."
              }
              className="w-full pl-12 pr-4 py-3.5 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl text-sm outline-none focus:border-brand-primary dark:focus:border-brand-accent transition-all shadow-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {activeTab === "suppliers" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
          {filteredSuppliers.map((supplier) => (
            <motion.div
              layout
              key={supplier.id}
              className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all group flex flex-col justify-between h-full min-h-[245px]"
            >
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-brand-primary/10 dark:bg-sky-500/15 flex items-center justify-center text-brand-primary dark:text-sky-400 flex-shrink-0">
                    <Building2 size={24} />
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onEditSupplier(supplier.id)}
                      className="p-2 text-slate-400 hover:text-brand-primary dark:hover:text-sky-400 hover:bg-brand-primary/10 dark:hover:bg-sky-500/15 rounded-xl transition-all"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => onDeleteSupplier(supplier.id)}
                      className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <h3 className="font-black text-slate-900 dark:text-white text-lg tracking-tight mb-1 truncate" title={supplier.name}>
                  {supplier.name}
                </h3>
                <div className="flex items-center gap-2 mb-4">
                  <span
                    className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider flex-shrink-0 ${
                      supplier.supplierType === "informal"
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                        : supplier.supplierType === "online"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                    }`}
                  >
                    {supplier.supplierType === "informal"
                      ? "Mercado Informal"
                      : supplier.supplierType === "online"
                        ? "Online"
                        : "Mercado Formal"}
                  </span>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider truncate" title={supplier.category}>
                    {supplier.category}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-slate-50 dark:border-slate-700 mt-auto">
                {supplier.supplierType === "informal" ? (
                  <>
                    {supplier.bi && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <Building2 size={14} className="text-slate-400 flex-shrink-0" />
                        <span className="font-bold truncate" title={`BI: ${supplier.bi}`}>BI: {supplier.bi}</span>
                      </div>
                    )}
                    {supplier.marketLocation && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <Truck size={14} className="text-slate-400 flex-shrink-0" />
                        <span className="truncate" title={`Mercado: ${supplier.marketLocation}`}>
                          Mercado: {supplier.marketLocation}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <Building2 size={14} className="text-slate-400 flex-shrink-0" />
                      <span className="font-bold truncate" title={`NIF: ${supplier.nif || "N/A"}`}>
                        NIF: {supplier.nif || "N/A"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <Truck size={14} className="text-slate-400 flex-shrink-0" />
                      <span className="truncate" title={supplier.address || "Sem endereço"}>
                        {supplier.address || "Sem endereço"}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
          {filteredOrders.map((order) => (
            <motion.div
              layout
              key={order.id}
              className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-full min-h-[180px]"
            >
              <div className="space-y-4 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-indigo-600 flex-shrink-0">
                      <Package size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-black text-slate-900 dark:text-white uppercase tracking-tight truncate max-w-[120px]" title={order.id}>
                          {order.id}
                        </h4>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider flex-shrink-0 ${getStatusColor(order.status)}`}
                        >
                          {order.status === "pending"
                            ? "Pendente"
                            : order.status === "received"
                              ? "Recebido"
                              : "Cancelado"}
                        </span>
                      </div>
                      <p 
                        className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate"
                        title={order.supplierName}
                      >
                        {order.supplierName}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <div className="text-left min-w-0">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                      Total
                    </p>
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                      Kz {(order.totalAmount || 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0 items-center">
                    {order.status === "pending" && (
                      <>
                        <button
                          onClick={() =>
                            onUpdateOrderStatus(order.id, "received")
                          }
                          className="px-2.5 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 rounded-xl transition-all flex items-center gap-1 text-[10px] font-black uppercase tracking-widest"
                        >
                          <CheckCircle size={12} />
                          Receber
                        </button>
                        <button
                          onClick={() =>
                            onUpdateOrderStatus(order.id, "cancelled")
                          }
                          className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400 rounded-xl transition-all"
                        >
                          <XCircle size={14} />
                        </button>
                      </>
                    )}
                    <button className="p-1.5 bg-slate-50 dark:bg-slate-900 text-slate-400 hover:text-brand-primary dark:hover:text-sky-400 rounded-xl transition-all">
                      <Eye size={14} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-700 grid grid-cols-2 gap-2 mt-auto">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Clock size={12} className="text-slate-400 flex-shrink-0" />
                  <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                    {new Date(order.date).toLocaleDateString("pt-PT")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 min-w-0 justify-end">
                  <Package size={12} className="text-slate-400 flex-shrink-0" />
                  <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                    {order.items.length} Itens
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {activeTab === "orders" && filteredOrders.length === 0 && (
        <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
          <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4">
            <Package className="text-slate-300" size={32} />
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Nenhuma ordem encontrada
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tente ajustar os seus filtros ou adicione uma nova ordem de compra.
          </p>
        </div>
      )}

      {activeTab === "suppliers" && <LoadMoreButton collection="suppliers" />}
      {activeTab === "orders" && <LoadMoreButton collection="purchaseOrders" />}

      {activeTab === "suppliers" && filteredSuppliers.length === 0 && (
        <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
          <div className="w-16 h-16 bg-slate-50 dark:bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="text-slate-300" size={32} />
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Nenhum fornecedor encontrado
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tente ajustar os seus filtros ou adicione um novo fornecedor.
          </p>
        </div>
      )}
      </>
      )}
    </div>
  );
}
