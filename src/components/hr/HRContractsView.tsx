import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileCheck2,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncDeleteDoc as deleteDoc,
  syncUpdateDoc as updateDoc,
} from "../../lib/syncOperations";
import { db } from "../../firebase";
import { uploadFile, sanitizeStoragePath } from "../../lib/fileStorage";
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import { Employee, EmployeeContract } from "../../types";
import { safeFmt } from "../../lib/utils";
import { isEmployeeActiveStatus } from "../../lib/hrManagement";
import { PrivateFileLink } from "../PrivateFileLink";

interface HRContractsViewProps {
  contracts: EmployeeContract[];
  employees: Employee[];
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const HRContractsView: React.FC<HRContractsViewProps> = ({
  contracts,
  employees,
  showToast,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    employeeId: "",
    contractType: "efetivo" as EmployeeContract["contractType"],
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    baseSalary: "",
    status: "vigente" as EmployeeContract["status"],
    notes: "",
  });

  const expiringSoonCount = useMemo(() => {
    const now = Date.now();
    const limit = now + 45 * 86400000;
    return contracts.filter((c) => {
      if (c.status !== "vigente" || !c.endDate) return false;
      const t = Date.parse(c.endDate);
      return Number.isFinite(t) && t >= now && t <= limit;
    }).length;
  }, [contracts]);

  const filteredContracts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts
      .filter((c) => {
        if (statusFilter !== "all" && c.status !== statusFilter) return false;
        if (!q) return true;
        return (
          c.employeeName.toLowerCase().includes(q) ||
          c.contractType.toLowerCase().includes(q) ||
          (c.jobTitle || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
  }, [contracts, search, statusFilter]);

  const handleSaveContract = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === form.employeeId);
    if (!emp) {
      showToast?.("Selecione o colaborador.", "error");
      return;
    }
    setSaving(true);
    try {
      let documentUrl = "";
      if (docFile) {
        const safeContractPath = sanitizeStoragePath(
          `employees/${emp.id}/contracts/${Date.now()}_${docFile.name}`,
        );
        documentUrl = await uploadFile(
          safeContractPath,
          docFile,
          docFile.type || undefined,
        );
      }
      const baseSalary = Number(form.baseSalary) || Number(emp.baseSalary) || 0;
      const nowIso = new Date().toISOString();

      await addDoc(collection(db, "employee_contracts"), {
        employeeId: emp.id,
        ...(emp.userId ? { employeeUserId: emp.userId } : {}),
        employeeName: emp.name,
        contractType: form.contractType,
        startDate: form.startDate,
        endDate: form.endDate || "",
        baseSalary,
        department: emp.department || "",
        jobTitle: emp.function || emp.role || "",
        status: form.status,
        documentUrl,
        notes: form.notes.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      // Keep employee record synced
      await updateDoc(doc(db, "employees", emp.id), {
        contractType: form.contractType,
        contractExpirationDate: form.endDate || "",
        ...(documentUrl ? { contractUrl: documentUrl } : {}),
        employmentHistory: [
          ...(emp.employmentHistory || []),
          {
            date: form.startDate,
            type: "renovacao",
            title: `Contrato registado (${form.contractType})`,
            details: form.endDate ? `Validade até ${form.endDate}` : "Tempo indeterminado",
          },
        ],
        updatedAt: nowIso,
      });

      showToast?.(`Contrato registado para ${emp.name}!`, "success");
      setShowModal(false);
      setDocFile(null);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar contrato.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (
    c: EmployeeContract,
    status: EmployeeContract["status"],
  ) => {
    try {
      await updateDoc(doc(db, "employee_contracts", c.id), {
        status,
        updatedAt: new Date().toISOString(),
      });
      showToast?.(`Estado do contrato atualizado para "${status}".`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao atualizar contrato.", "error");
    }
  };

  const handleDeleteContract = async (c: EmployeeContract) => {
    if (confirmDeleteId !== c.id) {
      setConfirmDeleteId(c.id);
      return;
    }
    try {
      await deleteDoc(doc(db, "employee_contracts", c.id));
      setConfirmDeleteId(null);
      showToast?.("Contrato removido.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao remover contrato.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Contratos & Renovações Laborais
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Controlo de contratos efetivos, determinados, estágios, prestação de serviço e prazos de expiração.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar colaborador..."
              className="pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none"
          >
            <option value="all">Todos Estados</option>
            <option value="vigente">Vigentes</option>
            <option value="renovado">Renovados</option>
            <option value="expirado">Expirados</option>
            <option value="rescindido">Rescindidos</option>
          </select>
          <button
            onClick={() => {
              setForm({
                employeeId: "",
                contractType: "efetivo",
                startDate: new Date().toISOString().slice(0, 10),
                endDate: "",
                baseSalary: "",
                status: "vigente",
                notes: "",
              });
              setShowModal(true);
            }}
            className="px-4 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-brand-600"
          >
            <Plus size={14} /> Novo Contrato / Aditamento
          </button>
        </div>
      </div>

      {expiringSoonCount > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300 font-bold">
          <AlertTriangle size={16} />
          {expiringSoonCount} contrato(s) com vencimento nos próximos 45 dias. Reveja a renovação atempadamente.
        </div>
      )}

      <Card
        title={`Registo de Contratos (${filteredContracts.length})`}
        subtitle="Histórico contratual vinculado à ficha de cada colaborador"
      >
        {filteredContracts.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Nenhum contrato encontrado para os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                  <th className="py-2.5 pr-4">Colaborador</th>
                  <th className="py-2.5 pr-4">Tipo</th>
                  <th className="py-2.5 pr-4">Início / Fim</th>
                  <th className="py-2.5 pr-4">Salário Base</th>
                  <th className="py-2.5 pr-4">Estado</th>
                  <th className="py-2.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredContracts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {c.employeeName}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {c.jobTitle || c.department || "-"}
                      </p>
                    </td>
                    <td className="py-3 pr-4 uppercase font-bold text-slate-600 dark:text-slate-300">
                      {c.contractType}
                    </td>
                    <td className="py-3 pr-4 tabular-nums">
                      {c.startDate} → {c.endDate || "Indeterminado"}
                    </td>
                    <td className="py-3 pr-4 font-bold tabular-nums">
                      {safeFmt(c.baseSalary)} Kz
                    </td>
                    <td className="py-3 pr-4">
                      <Badge
                        variant={
                          c.status === "vigente"
                            ? "success"
                            : c.status === "renovado"
                              ? "info"
                              : c.status === "expirado"
                                ? "warning"
                                : "error"
                        }
                      >
                        {c.status}
                      </Badge>
                    </td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      {c.documentUrl && (
                        <PrivateFileLink
                          href={c.documentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-brand-500 inline-flex"
                          title="Descarregar Contrato"
                        >
                          <Download size={13} />
                        </PrivateFileLink>
                      )}
                      {c.status === "vigente" && (
                        <button
                          onClick={() => handleUpdateStatus(c, "renovado")}
                          className="px-2 py-1 rounded-lg bg-brand-500/10 text-brand-500 font-bold"
                        >
                          Renovado
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteContract(c)}
                        onBlur={() => setConfirmDeleteId((prev) => (prev === c.id ? null : prev))}
                        title={confirmDeleteId === c.id ? "Clique novamente para confirmar eliminação" : "Eliminar contrato"}
                        className={`p-1.5 rounded-lg inline-flex items-center gap-1 transition-colors ${
                          confirmDeleteId === c.id
                            ? "bg-red-500 text-white px-2 text-[10px] font-bold"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-red-500"
                        }`}
                      >
                        <Trash2 size={13} />
                        {confirmDeleteId === c.id && <span>Confirmar?</span>}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-white">
                Registar Contrato de Trabalho
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveContract} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Colaborador *
                </label>
                <select
                  required
                  value={form.employeeId}
                  onChange={(e) => {
                    const emp = employees.find((x) => x.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      employeeId: e.target.value,
                      baseSalary: emp?.baseSalary ? String(emp.baseSalary) : p.baseSalary,
                    }));
                  }}
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="">-- Selecionar Colaborador --</option>
                  {employees
                    .filter((e) => isEmployeeActiveStatus(e.status))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Tipo de Vínculo
                  </label>
                  <select
                    value={form.contractType}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, contractType: e.target.value as any }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="efetivo">Efetivo / Indeterminado</option>
                    <option value="temporario">Tempo Determinado</option>
                    <option value="prestacao">Prestação de Serviço</option>
                    <option value="estagio">Estágio</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Salário Base (Kz)
                  </label>
                  <input
                    type="number"
                    value={form.baseSalary}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, baseSalary: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Data Início *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, startDate: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Data Fim (se aplicável)
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, endDate: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Anexar Contrato Assinado (PDF/Imagem)
                </label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  className="w-full mt-1 text-xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600 disabled:opacity-50"
                >
                  {saving ? "A guardar..." : "Guardar Contrato"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
