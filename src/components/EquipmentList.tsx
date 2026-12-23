import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Filter,
  ArrowUpDown,
  Smartphone,
  ChevronRight,
  Trash2,
  Pencil,
  Plus,
  AlertTriangle,
} from "lucide-react";
import { Equipment } from "../types";

import { LoadMoreButton } from "./LoadMoreButton";
interface EquipmentListProps {
  equipment?: Equipment[];
  onDetail: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAdd?: () => void;
  loading?: boolean;
}

export function EquipmentSkeleton() {
  return (
    <div className="space-y-4">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-7 w-36 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
          <div className="h-9 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
        </div>
        <div className="w-full sm:w-64 h-9 bg-slate-100 dark:bg-slate-700/60 rounded-xl skeleton-shimmer" />
      </div>

      {/* Sorting Controls Skeleton */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <div className="h-7 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-lg shrink-0 skeleton-shimmer" />
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-7 w-20 bg-slate-100 dark:bg-slate-700/60 rounded-full shrink-0 skeleton-shimmer"
          />
        ))}
      </div>

      {/* Equipment Cards Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between min-h-[90px] h-full"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
              <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0 skeleton-shimmer" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded skeleton-shimmer" />
                <div className="flex items-center gap-2">
                  <div className="h-3 w-12 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
                  <div className="h-3 w-20 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-700/50 skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EquipmentList({
  equipment = [],
  onDetail,
  onEdit,
  onDelete,
  onAdd,
  loading,
}: EquipmentListProps) {
  const [sortBy, setSortBy] = useState<"brand" | "type" | "model">("brand");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [search, setSearch] = useState("");

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = equipment && equipment.length > 0;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [equipment]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  const filteredEquipment = useMemo(() => {
    let result = [...equipment];

    if (search) {
      const s = search.toLowerCase();
      result = result.filter(
        (e) =>
          e.brand.toLowerCase().includes(s) ||
          e.model.toLowerCase().includes(s) ||
          e.serialNumber.toLowerCase().includes(s),
      );
    }

    return result.sort((a, b) => {
      const valA = (a[sortBy] || "").toString().toLowerCase();
      const valB = (b[sortBy] || "").toString().toLowerCase();
      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [equipment, sortBy, sortOrder, search]);

  const toggleSort = (field: "brand" | "type" | "model") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  if (isLoading) {
    return <EquipmentSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            Equipamentos
          </h2>
          {onAdd && (
            <button
              onClick={onAdd}
              className="flex items-center gap-2 px-4 py-2 bg-brand-accent text-white rounded-xl shadow-sm shadow-brand-accent/20 hover:scale-105 active:scale-95 transition-all font-bold text-sm"
              title="Novo Equipamento"
            >
              <Plus size={16} /> Novo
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

      <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
          <Filter size={10} className="text-slate-400 dark:text-slate-500" />
          <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
            Ordenar:
          </span>
        </div>
        {[
          { id: "brand", label: "Marca" },
          { id: "model", label: "Modelo" },
          { id: "type", label: "Tipo" },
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
        {filteredEquipment.map((equip) => (
          <div
            key={equip.id}
            onClick={() => onDetail(equip.id)}
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between active:bg-slate-50 dark:active:bg-slate-700 transition-colors cursor-pointer group h-full min-h-[90px]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-indigo-600 dark:text-indigo-400 transition-colors overflow-hidden shrink-0">
                {(equip.photos && equip.photos.length > 0) || equip.imageUrl ? (
                  <img
                    src={
                      equip.photos && equip.photos.length > 0
                        ? equip.photos[0]
                        : equip.imageUrl
                    }
                    alt={equip.model}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Smartphone size={24} />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-white transition-colors group-hover:text-brand-accent truncate max-w-[140px] sm:max-w-[180px]" title={`${equip.brand} ${equip.model}`}>
                  {equip.brand} {equip.model}
                </p>
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs mt-0.5 transition-colors min-w-0">
                  <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-[10px] font-bold uppercase transition-colors shrink-0">
                    {equip.type}
                  </span>
                  <span className="text-slate-400 dark:text-slate-600 shrink-0">•</span>
                  <span className="truncate" title={equip.serialNumber}>{equip.serialNumber}</span>
                </div>
                {equip.preventiveMaintenanceEnabled && equip.nextMaintenanceDate && new Date() > new Date(equip.nextMaintenanceDate) && (
                   <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-500">
                     <AlertTriangle size={10} /> Manutenção Atrasada
                   </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {onEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(equip.id);
                    }}
                    className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30 rounded-lg transition-colors"
                    title="Editar"
                  >
                    <Pencil size={14} />
                  </button>
                )}
                {onDelete && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(equip.id);
                    }}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                    title="Apagar"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <ChevronRight
                size={18}
                className="text-slate-400 dark:text-slate-600 ml-1"
              />
            </div>
          </div>
        ))}
      </div>
      <LoadMoreButton collection="equipment" />
    </div>
  );
}
