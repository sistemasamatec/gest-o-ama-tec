import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Edit3,
  FolderTree,
  Plus,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import type { PGCAccount, PGCAccountNature } from "../../types";
import {
  inferAccountClassAndNature,
  mergePgcChartOfAccounts,
  PGC_CLASSES,
} from "../../lib/accountingFase3";
import { exportToCSV } from "../../lib/utils";

interface PgcAccountsPanelProps {
  customAccounts: PGCAccount[];
  onSavePgcAccount?: (payload: {
    code: string;
    name: string;
    active: boolean;
    description?: string;
    balanceType?: "devedor" | "credor";
  }) => Promise<void>;
}

const NATURE_BADGE: Record<PGCAccountNature, { label: string; cls: string }> = {
  activo: {
    label: "Activo",
    cls: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  },
  passivo: {
    label: "Passivo",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  },
  capital_proprio: {
    label: "Capital Próprio",
    cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400",
  },
  gasto: {
    label: "Gasto",
    cls: "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400",
  },
  rendimento: {
    label: "Rendimento",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
  },
  resultado: {
    label: "Resultado",
    cls: "bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400",
  },
};

export const PgcAccountsPanel: React.FC<PgcAccountsPanelProps> = ({
  customAccounts,
  onSavePgcAccount,
}) => {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string>("todas");
  const [statusFilter, setStatusFilter] = useState<"todas" | "ativas" | "inativas">("ativas");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSystemCode, setEditingSystemCode] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [balanceType, setBalanceType] = useState<"devedor" | "credor">("devedor");
  const [description, setDescription] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const chart = useMemo(
    () => mergePgcChartOfAccounts(customAccounts),
    [customAccounts],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chart.filter((acc) => {
      if (classFilter !== "todas" && String(acc.classNumber) !== classFilter) {
        return false;
      }
      if (statusFilter === "ativas" && acc.active === false) return false;
      if (statusFilter === "inativas" && acc.active !== false) return false;
      if (!q) return true;
      return (
        acc.code.toLowerCase().includes(q) ||
        acc.name.toLowerCase().includes(q) ||
        (acc.description || "").toLowerCase().includes(q)
      );
    });
  }, [chart, search, classFilter, statusFilter]);

  const openCreateModal = (prefillParent?: string) => {
    const suggestedCode = prefillParent ? `${prefillParent}.` : "";
    const inferred = inferAccountClassAndNature(suggestedCode || "62");
    setEditingSystemCode(false);
    setCode(suggestedCode);
    setName("");
    setBalanceType(inferred.balanceType);
    setDescription("");
    setActive(true);
    setModalOpen(true);
  };

  const openEditModal = (acc: PGCAccount) => {
    setEditingSystemCode(Boolean(acc.isSystem));
    setCode(acc.code);
    setName(acc.name);
    setBalanceType(acc.balanceType);
    setDescription(acc.description || "");
    setActive(acc.active !== false);
    setModalOpen(true);
  };

  const handleCodeChange = (next: string) => {
    setCode(next);
    if (next.trim().length >= 1) {
      const inf = inferAccountClassAndNature(next);
      setBalanceType(inf.balanceType);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSavePgcAccount) return;
    setSaving(true);
    try {
      await onSavePgcAccount({
        code: code.trim(),
        name: name.trim(),
        active,
        description: description.trim(),
        balanceType,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportToCSV(
      filtered.map((a) => ({
        Código: a.code,
        Classe: `Classe ${a.classNumber}`,
        Designação: a.name,
        Natureza: NATURE_BADGE[a.nature]?.label || a.nature,
        "Saldo Normal": a.balanceType === "devedor" ? "Devedor" : "Credor",
        Estado: a.active !== false ? "Ativa" : "Inativa",
        Origem: a.isSystem ? "Sistema (PGC)" : "Personalizada",
        Descrição: a.description || "",
      })),
      "plano_geral_contas_pgc",
    );
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
        <div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
            <FolderTree size={20} className="text-brand-primary" />
            Plano Geral de Contas (PGC Angolano)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Estrutura oficial das Classes 1 a 8 com suporte a subcontas personalizadas para lançamentos em partida dobrada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-black uppercase tracking-wider transition-colors"
          >
            <Download size={14} /> Exportar Excel
          </button>
          {onSavePgcAccount && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-[11px] font-black uppercase tracking-wider shadow-md shadow-brand-primary/20 transition-colors"
            >
              <Plus size={14} /> Nova Conta / Subconta
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar código ou conta (ex.: 43, Bancos, 62.1)..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold outline-none focus:border-brand-primary"
          />
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-primary"
        >
          <option value="todas">Todas as Classes (1 a 8)</option>
          {PGC_CLASSES.map((c) => (
            <option key={c.number} value={String(c.number)}>
              {c.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold outline-none focus:border-brand-primary"
        >
          <option value="ativas">Contas Ativas ({chart.filter((a) => a.active !== false).length})</option>
          <option value="todas">Todas ({chart.length})</option>
          <option value="inativas">Inativas ({chart.filter((a) => a.active === false).length})</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-700">
        <table className="w-full text-left border-collapse erp-table min-w-[780px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50/70 dark:bg-slate-900/50">
              <th className="px-4 py-3">Conta</th>
              <th className="px-4 py-3">Designação</th>
              <th className="px-4 py-3">Classe</th>
              <th className="px-4 py-3">Natureza</th>
              <th className="px-4 py-3">Saldo Normal</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="text-xs divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((acc) => {
              const isSub = acc.code.includes(".");
              const badge = NATURE_BADGE[acc.nature] || NATURE_BADGE.activo;
              return (
                <tr
                  key={acc.code}
                  className={`hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors ${
                    acc.active === false ? "opacity-55" : ""
                  }`}
                >
                  <td className={`px-4 py-3 font-mono font-bold ${isSub ? "pl-8 text-slate-500 dark:text-slate-400" : "text-slate-900 dark:text-white"}`}>
                    {isSub ? `↳ ${acc.code}` : acc.code}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{acc.name}</span>
                      {acc.isSystem && (
                        <span title="Conta padrão do PGC" className="text-brand-primary">
                          <ShieldCheck size={13} />
                        </span>
                      )}
                    </div>
                    {acc.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {acc.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-semibold">
                    Classe {acc.classNumber}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">
                    {acc.balanceType === "devedor" ? "Devedor" : "Credor"}
                  </td>
                  <td className="px-4 py-3">
                    {acc.active !== false ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase">
                        <CheckCircle2 size={12} /> Ativa
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-slate-400 uppercase">
                        <XCircle size={12} /> Inativa
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {onSavePgcAccount && (
                      <div className="inline-flex items-center gap-1.5">
                        {!isSub && (
                          <button
                            type="button"
                            onClick={() => openCreateModal(acc.code)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-brand-primary hover:text-white text-[10px] font-bold transition-colors"
                            title={`Criar subconta em ${acc.code}`}
                          >
                            + Subconta
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(acc)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 transition-colors"
                          title="Editar conta"
                        >
                          <Edit3 size={13} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400 font-semibold">
                  Nenhuma conta PGC encontrada com os filtros atuais.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <h4 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                {editingSystemCode ? `Editar Conta ${code}` : "Nova Conta / Subconta PGC"}
              </h4>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Código PGC *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={editingSystemCode}
                    value={code}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="Ex.: 43.1 ou 62.2"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold outline-none focus:border-brand-primary disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Saldo Normal
                  </label>
                  <select
                    value={balanceType}
                    onChange={(e) => setBalanceType(e.target.value as "devedor" | "credor")}
                    disabled={editingSystemCode}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-brand-primary disabled:opacity-60"
                  >
                    <option value="devedor">Devedor</option>
                    <option value="credor">Credor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Designação da Conta *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Banco BAI — Conta Operacional"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none focus:border-brand-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Descrição / Notas Contabilísticas
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Finalidade da conta nos lançamentos e relatórios..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium outline-none focus:border-brand-primary"
                />
              </div>

              {!editingSystemCode && (
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Conta ativa para novos lançamentos
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-primary hover:bg-brand-accent text-white text-xs font-black uppercase tracking-wider disabled:opacity-60"
                >
                  {saving ? "A guardar..." : "Guardar Conta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
