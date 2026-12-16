import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Download,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Phone,
  MapPin,
  ChevronRight,
  Trash2,
  Pencil,
  CalendarPlus,
  Key,
} from "lucide-react";
import * as XLSX from "../lib/xlsxCompat";
import { Client } from "../types";
import { exportToExcel } from "../lib/utils";

interface ClientsListProps {
  clients?: Client[];
  onDetail: (id: string) => void;
  onImport?: (data: any[]) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onScheduleService?: (id: string) => void;
  onAdd?: () => void;
  loading?: boolean;
}

export function ClientsSkeleton() {
  return (
    <div className="space-y-4">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-7 w-28 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
          <div className="h-9 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl skeleton-shimmer" />
          <div className="h-9 w-9 bg-slate-100 dark:bg-slate-700/60 rounded-xl skeleton-shimmer" />
          <div className="h-9 w-9 bg-slate-100 dark:bg-slate-700/60 rounded-xl skeleton-shimmer" />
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

      {/* Client Cards Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between min-h-[80px] h-full"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
              <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0 skeleton-shimmer" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded skeleton-shimmer" />
                <div className="flex items-center gap-3">
                  <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
                  <div className="h-2.5 w-16 bg-slate-100 dark:bg-slate-700/60 rounded skeleton-shimmer" />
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

export function ClientsList({
  clients = [],
  onDetail,
  onImport,
  onEdit,
  onDelete,
  onScheduleService,
  onAdd,
  loading,
}: ClientsListProps) {
  const [sortBy, setSortBy] = useState<"name" | "createdAt" | "province">(
    "name",
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [search, setSearch] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Monitor arrival of real Firestore data to transition smoothly from skeleton
  useEffect(() => {
    const hasData = clients && clients.length > 0;

    if (hasData) {
      setIsInitialLoading(false);
      return;
    }

    // Fast fallback: dismiss skeleton after 250ms if Firestore collection is legitimately empty
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 250);

    return () => clearTimeout(timer);
  }, [clients]);

  const isLoading = loading !== undefined ? loading : isInitialLoading;

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target?.result;
      if (typeof bstr !== "string") return;
      const wb = await XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);

      const newClients = data
        .map((row: any) => ({
          name: row.Nome || row.Name || row.name || "",
          phone: row.Telefone || row.Phone || row.Contacto || row.phone || "",
          email: row.Email || row.email || "",
          province: row.Província || row.Province || row.province || "",
          address: row.Morada || row.Address || row.address || "",
          clientType: (
            row.Tipo ||
            row.Type ||
            row.clientType ||
            "individual"
          ).toLowerCase(),
          nif: row.NIF || row.nif || "",
          whatsapp: row.WhatsApp || row.whatsapp || "",
          responsibleName: String(
            row["Nome do Responsável"] ||
              row.Responsável ||
              row.Responsavel ||
              row.responsibleName ||
              "",
          )
            .trim()
            .slice(0, 120),
        }))
        .filter((c) => c.name && c.phone);

      if (newClients.length > 0) {
        if (onImport) onImport(newClients);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsBinaryString(file);
  };

  const filteredClients = useMemo(() => {
    let result = [...clients];

    if (search) {
      const s = search.toLowerCase();
      result = result.filter(
        (c) =>
          (c.name || "").toLowerCase().includes(s) ||
          (c.phone || "").toLowerCase().includes(s) ||
          (c.province || "").toLowerCase().includes(s) ||
          (c.nif || "").toLowerCase().includes(s) ||
          (c.responsibleName || "").toLowerCase().includes(s),
      );
    }

    return result.sort((a, b) => {
      let valA: any = a[sortBy] || "";
      let valB: any = b[sortBy] || "";

      if (sortBy === "createdAt") {
        valA = new Date(valA).getTime();
        valB = new Date(valB).getTime();
      } else {
        valA = valA.toString().toLowerCase();
        valB = valB.toString().toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [clients, sortBy, sortOrder, search]);

  const toggleSort = (field: "name" | "createdAt" | "province") => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  if (isLoading) {
    return <ClientsSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white transition-colors">
            Clientes
          </h2>
          {onAdd && (
            <button
              onClick={onAdd}
              className="flex items-center gap-2 px-4 py-2 bg-brand-accent text-white rounded-xl shadow-sm shadow-brand-accent/20 hover:scale-105 active:scale-95 transition-all font-bold text-sm"
              title="Novo Cliente"
            >
              <Plus size={16} /> Novo
            </button>
          )}
          <button
            onClick={() => {
              const excelData = clients.map((c) => ({
                Nome: c.name,
                "Contacto (Telefone/WhatsApp)": `${c.phone}${c.whatsapp ? " / " + c.whatsapp : ""}`,
                Email: c.email,
                Província: c.province,
                Morada: c.address,
                Tipo: c.clientType,
                NIF: c.nif,
                Responsável: c.responsibleName || "",
              }));
              exportToExcel(
                excelData,
                `clientes_${new Date().toISOString().split("T")[0]}`,
              );
            }}
            className="p-2 bg-white dark:bg-slate-800 text-brand-accent rounded-xl border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all active:scale-95 shadow-sm"
            title="Exportar Excel"
          >
            <Download size={16} />
          </button>
          {onImport && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2 bg-white dark:bg-slate-800 text-emerald-600 rounded-xl border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all active:scale-95 shadow-sm"
              title="Importar Excel"
            >
              <Plus size={16} />
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportExcel}
                accept=".xlsx, .xls, .csv"
                className="hidden"
              />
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

      {/* Sorting Controls */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg mr-1 transition-colors">
          <Filter size={10} className="text-slate-400 dark:text-slate-500" />
          <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase">
            Ordenar:
          </span>
        </div>
        {[
          { id: "name", label: "Nome" },
          { id: "createdAt", label: "Data" },
          { id: "province", label: "Província" },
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
        {filteredClients.map((client) => (
          <div
            key={client.id}
            onClick={() => onDetail(client.id)}
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between min-h-[80px] h-full active:bg-slate-50 dark:active:bg-slate-700 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
              <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 font-bold transition-colors flex-shrink-0">
                {(client.name || "").charAt(0) || "?"}
              </div>
              <div className="min-w-0 flex-1">
                <p 
                  className="font-bold text-slate-900 dark:text-white transition-colors group-hover:text-brand-accent truncate"
                  title={client.name}
                >
                  {client.name}
                </p>
                {client.responsibleName && (
                  <p
                    className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate"
                    title={`Responsável: ${client.responsibleName}`}
                  >
                    Resp.: {client.responsibleName}
                  </p>
                )}
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-[10px] mt-0.5 transition-colors">
                  <div className="flex items-center gap-1 min-w-0">
                    <Phone size={10} className="flex-shrink-0" />
                    <span className="truncate">{client.phone}</span>
                  </div>
                  <div className="flex items-center gap-1 min-w-0">
                    <MapPin size={10} className="flex-shrink-0" />
                    <span className="truncate">{client.province}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="text-right hidden sm:block flex-shrink-0">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
                  {new Date(client.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-1 flex-shrink-0">
                {onScheduleService && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onScheduleService(client.id);
                    }}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                    title="Agendar Serviço"
                  >
                    <CalendarPlus size={14} />
                  </button>
                )}
                {onEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(client.id);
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
                      onDelete(client.id);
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
                className="text-slate-300 dark:text-slate-600 ml-1 flex-shrink-0"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
