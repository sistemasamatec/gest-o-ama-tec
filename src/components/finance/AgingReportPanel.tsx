import React, { useMemo, useState } from "react";
import * as XLSX from "../../lib/xlsxCompat";
import {
  AlertCircle,
  Calendar,
  Clock,
  Download,
  Search,
  Users,
} from "lucide-react";
import type { Client, Invoice, SupplierInvoice } from "../../types";
import {
  computePayablesAging,
  computeReceivablesAging,
  type AgingBucketKey,
} from "../../lib/accountingFase2";

interface AgingReportPanelProps {
  invoices: Invoice[];
  clients: Client[];
  supplierInvoices: SupplierInvoice[];
}

const fmtKz = (v: number): string =>
  `${Math.round((Number(v) || 0) * 100) / 100 === Math.round(Number(v) || 0)
    ? (Number(v) || 0).toLocaleString("pt-AO")
    : (Number(v) || 0).toLocaleString("pt-AO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Kz`;

const BUCKET_LABELS: Record<AgingBucketKey, string> = {
  a_vencer: "A Vencer",
  d1_30: "1–30 dias",
  d31_60: "31–60 dias",
  d61_90: "61–90 dias",
  d90_plus: "+90 dias",
};

export const AgingReportPanel: React.FC<AgingReportPanelProps> = ({
  invoices,
  clients,
  supplierInvoices,
}) => {
  const [kind, setKind] = useState<"receivables" | "payables">("receivables");
  const [viewMode, setViewMode] = useState<"entities" | "documents">("entities");
  const [referenceDate, setReferenceDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [search, setSearch] = useState("");
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const report = useMemo(() => {
    return kind === "receivables"
      ? computeReceivablesAging(invoices, clients, referenceDate)
      : computePayablesAging(supplierInvoices, referenceDate);
  }, [kind, invoices, clients, supplierInvoices, referenceDate]);

  const filteredEntities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.entities.filter((row) => {
      if (onlyOverdue && row.overdueTotal <= 0) return false;
      if (!q) return true;
      return (
        row.entityName.toLowerCase().includes(q) ||
        row.entityNif.toLowerCase().includes(q)
      );
    });
  }, [report.entities, search, onlyOverdue]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.documents.filter((doc) => {
      if (onlyOverdue && doc.daysOverdue <= 0) return false;
      if (!q) return true;
      return (
        doc.entityName.toLowerCase().includes(q) ||
        doc.entityNif.toLowerCase().includes(q) ||
        doc.documentNumber.toLowerCase().includes(q)
      );
    });
  }, [report.documents, search, onlyOverdue]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const entityRows = filteredEntities.map((e) => ({
      Entidade: e.entityName,
      NIF: e.entityNif,
      "Docs em Aberto": e.documentCount,
      "A Vencer (Kz)": e.a_vencer,
      "1-30 dias (Kz)": e.d1_30,
      "31-60 dias (Kz)": e.d31_60,
      "61-90 dias (Kz)": e.d61_90,
      "+90 dias (Kz)": e.d90_plus,
      "Total Vencido (Kz)": e.overdueTotal,
      "Total Geral (Kz)": e.total,
      "Máx. Dias Atraso": e.maxDaysOverdue,
    }));
    const docRows = filteredDocs.map((d) => ({
      Documento: d.documentNumber,
      Entidade: d.entityName,
      NIF: d.entityNif,
      Emissão: d.issueDate,
      Vencimento: d.dueDate,
      "Dias Atraso": d.daysOverdue,
      Faixa: BUCKET_LABELS[d.bucket],
      "Valor Total (Kz)": d.totalAmount,
      "Valor Pago (Kz)": d.paidAmount,
      "Saldo em Aberto (Kz)": d.remainingBalance,
    }));

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(entityRows),
      "Resumo por Entidade",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(docRows),
      "Documentos em Aberto",
    );
    const label = kind === "receivables" ? "Receber_Clientes" : "Pagar_Fornecedores";
    XLSX.writeFile(wb, `Mapa_Aging_${label}_${referenceDate}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switch + Date + Export */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Mapa de Antiguidade de Saldos (Aging)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Controlo de vencimentos por faixa temporal em Contas a Receber (31) e Contas a Pagar (32).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700">
            <button
              onClick={() => setKind("receivables")}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                kind === "receivables"
                  ? "bg-white dark:bg-slate-700 text-brand-primary shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              A Receber (Clientes 31)
            </button>
            <button
              onClick={() => setKind("payables")}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                kind === "payables"
                  ? "bg-white dark:bg-slate-700 text-amber-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              A Pagar (Fornecedores 32)
            </button>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
            <Calendar size={13} className="text-slate-400" />
            <span className="text-[10px] font-black uppercase text-slate-400">Ref:</span>
            <input
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
            />
          </div>

          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 bg-brand-primary hover:bg-brand-accent text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
          >
            <Download size={13} /> Exportar Excel
          </button>
        </div>
      </div>

      {/* 5 Bucket KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Total em Aberto</p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
            {fmtKz(report.buckets.total)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            {report.totalDocuments} documento(s) · {report.overdueDocuments} vencido(s)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-emerald-200/60 dark:border-emerald-900/40 shadow-sm">
          <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wider">A Vencer</p>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {fmtKz(report.buckets.a_vencer)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">Dentro do prazo</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-200/60 dark:border-amber-900/40 shadow-sm">
          <p className="text-[10px] font-black uppercase text-amber-600 tracking-wider">1–30 Dias</p>
          <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {fmtKz(report.buckets.d1_30)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">Atraso recente</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-orange-200/60 dark:border-orange-900/40 shadow-sm">
          <p className="text-[10px] font-black uppercase text-orange-600 tracking-wider">31–60 Dias</p>
          <p className="text-xl font-black text-orange-600 dark:text-orange-400 mt-1">
            {fmtKz(report.buckets.d31_60)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">Atenção prioritária</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-rose-200/60 dark:border-rose-900/40 shadow-sm">
          <p className="text-[10px] font-black uppercase text-rose-600 tracking-wider">61–90d e +90d</p>
          <p className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {fmtKz(report.buckets.d61_90 + report.buckets.d90_plus)}
          </p>
          <p className="text-[10px] text-rose-500 mt-1">
            +90d: {fmtKz(report.buckets.d90_plus)}
          </p>
        </div>
      </div>

      {/* Filters & View Switch */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
              <button
                onClick={() => setViewMode("entities")}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-1.5 ${
                  viewMode === "entities"
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <Users size={12} /> Por {kind === "receivables" ? "Cliente" : "Fornecedor"}
              </button>
              <button
                onClick={() => setViewMode("documents")}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase flex items-center gap-1.5 ${
                  viewMode === "documents"
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <Clock size={12} /> Por Documento
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOverdue}
                onChange={(e) => setOnlyOverdue(e.target.checked)}
                className="rounded border-slate-300"
              />
              Apenas Vencidos
            </label>
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar entidade, NIF ou documento..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium outline-none"
            />
          </div>
        </div>

        {viewMode === "entities" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3">{kind === "receivables" ? "Cliente" : "Fornecedor"}</th>
                  <th className="py-3 px-3 text-center">Docs</th>
                  <th className="py-3 px-3 text-right">A Vencer</th>
                  <th className="py-3 px-3 text-right">1–30d</th>
                  <th className="py-3 px-3 text-right">31–60d</th>
                  <th className="py-3 px-3 text-right">61–90d</th>
                  <th className="py-3 px-3 text-right">+90d</th>
                  <th className="py-3 px-3 text-right">Total Aberto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                {filteredEntities.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Sem saldos em aberto para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  filteredEntities.map((row) => (
                    <tr
                      key={row.entityId}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900 dark:text-white">{row.entityName}</p>
                        <p className="text-[10px] text-slate-400">
                          {row.entityNif ? `NIF: ${row.entityNif}` : "Sem NIF"}
                          {row.maxDaysOverdue > 0 && (
                            <span className="ml-2 text-rose-500 font-bold">
                              · Máx {row.maxDaysOverdue}d atraso
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center font-bold">{row.documentCount}</td>
                      <td className="py-3 px-3 text-right text-emerald-600 font-medium">{fmtKz(row.a_vencer)}</td>
                      <td className="py-3 px-3 text-right text-amber-600 font-medium">{fmtKz(row.d1_30)}</td>
                      <td className="py-3 px-3 text-right text-orange-600 font-medium">{fmtKz(row.d31_60)}</td>
                      <td className="py-3 px-3 text-right text-rose-500 font-medium">{fmtKz(row.d61_90)}</td>
                      <td className="py-3 px-3 text-right text-rose-700 dark:text-rose-400 font-black">{fmtKz(row.d90_plus)}</td>
                      <td className="py-3 px-3 text-right font-black text-slate-900 dark:text-white">{fmtKz(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3">Documento</th>
                  <th className="py-3 px-3">Entidade</th>
                  <th className="py-3 px-3">Vencimento</th>
                  <th className="py-3 px-3 text-center">Faixa / Dias</th>
                  <th className="py-3 px-3 text-right">Valor Líquido</th>
                  <th className="py-3 px-3 text-right">Saldo em Aberto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Nenhum documento em aberto encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 px-3 font-black text-slate-900 dark:text-white">
                        {doc.documentNumber}
                        <p className="text-[10px] font-normal text-slate-400">Emissão: {doc.issueDate}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-800 dark:text-slate-100">{doc.entityName}</p>
                        <p className="text-[10px] text-slate-400">{doc.entityNif || "—"}</p>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">
                        {doc.dueDate}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            doc.daysOverdue <= 0
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                              : doc.daysOverdue <= 30
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                                : "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
                          }`}
                        >
                          {doc.daysOverdue > 0 && <AlertCircle size={10} />}
                          {BUCKET_LABELS[doc.bucket]} {doc.daysOverdue > 0 ? `(${doc.daysOverdue}d)` : ""}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500">
                        {fmtKz(doc.totalAmount)}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-slate-900 dark:text-white">
                        {fmtKz(doc.remainingBalance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
