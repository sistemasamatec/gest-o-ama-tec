import React, { useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { collection, doc } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncDeleteDoc as deleteDoc,
  syncUpdateDoc as updateDoc,
} from "../../lib/syncOperations";
import { db } from "../../firebase";
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import { Department, Employee, JobRole } from "../../types";
import { safeFmt } from "../../lib/utils";
import { isEmployeeActiveStatus } from "../../lib/hrManagement";

interface HRDepartmentsRolesViewProps {
  departments: Department[];
  jobRoles: JobRole[];
  employees: Employee[];
  branchId?: string | null;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const HRDepartmentsRolesView: React.FC<HRDepartmentsRolesViewProps> = ({
  departments,
  jobRoles,
  employees,
  branchId,
  showToast,
}) => {
  const [search, setSearch] = useState("");
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [showDeptForm, setShowDeptForm] = useState(false);
  const [deptForm, setDeptForm] = useState({
    name: "",
    code: "",
    managerId: "",
    costCenter: "",
    description: "",
    active: true,
  });

  const [editingRole, setEditingRole] = useState<JobRole | null>(null);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [roleForm, setRoleForm] = useState({
    title: "",
    code: "",
    departmentId: "",
    level: "pleno" as JobRole["level"],
    suggestedBaseSalary: "",
    minSalary: "",
    maxSalary: "",
    responsibilities: "",
    active: true,
  });

  const [saving, setSaving] = useState(false);

  const deptHeadcounts = useMemo(() => {
    const map: Record<string, { count: number; payrollBase: number }> = {};
    employees.forEach((emp) => {
      if (!isEmployeeActiveStatus(emp.status)) return;
      const key =
        emp.departmentId ||
        departments.find(
          (d) =>
            d.name.trim().toLowerCase() ===
            (emp.department || "").trim().toLowerCase(),
        )?.id ||
        (emp.department || "Geral");
      if (!map[key]) map[key] = { count: 0, payrollBase: 0 };
      map[key].count += 1;
      map[key].payrollBase += Number(emp.baseSalary) || 0;
    });
    return map;
  }, [employees, departments]);

  const filteredDepts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.code || "").toLowerCase().includes(q) ||
        (d.managerName || "").toLowerCase().includes(q),
    );
  }, [departments, search]);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return jobRoles;
    return jobRoles.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.departmentName || "").toLowerCase().includes(q) ||
        (r.code || "").toLowerCase().includes(q),
    );
  }, [jobRoles, search]);

  const openNewDept = () => {
    setEditingDept(null);
    setDeptForm({
      name: "",
      code: "",
      managerId: "",
      costCenter: "",
      description: "",
      active: true,
    });
    setShowDeptForm(true);
  };

  const openEditDept = (d: Department) => {
    setEditingDept(d);
    setDeptForm({
      name: d.name,
      code: d.code || "",
      managerId: d.managerId || "",
      costCenter: d.costCenter || "",
      description: d.description || "",
      active: d.active !== false,
    });
    setShowDeptForm(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.name.trim()) {
      showToast?.("Indique o nome do departamento.", "error");
      return;
    }
    setSaving(true);
    try {
      const mgr = employees.find((emp) => emp.id === deptForm.managerId);
      const payload = {
        name: deptForm.name.trim(),
        code: deptForm.code.trim(),
        managerId: deptForm.managerId || "",
        managerName: mgr?.name || "",
        costCenter: deptForm.costCenter.trim(),
        description: deptForm.description.trim(),
        active: deptForm.active,
        branchId: branchId || "",
        updatedAt: new Date().toISOString(),
      };
      if (editingDept) {
        await updateDoc(doc(db, "departments", editingDept.id), payload);
        showToast?.("Departamento atualizado com sucesso!", "success");
      } else {
        await addDoc(collection(db, "departments"), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
        showToast?.("Departamento criado com sucesso!", "success");
      }
      setShowDeptForm(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar departamento.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDept = async (d: Department) => {
    try {
      await deleteDoc(doc(db, "departments", d.id));
      showToast?.(`Departamento "${d.name}" removido.`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao eliminar departamento.", "error");
    }
  };

  const openNewRole = () => {
    setEditingRole(null);
    setRoleForm({
      title: "",
      code: "",
      departmentId: departments[0]?.id || "",
      level: "pleno",
      suggestedBaseSalary: "",
      minSalary: "",
      maxSalary: "",
      responsibilities: "",
      active: true,
    });
    setShowRoleForm(true);
  };

  const openEditRole = (r: JobRole) => {
    setEditingRole(r);
    setRoleForm({
      title: r.title,
      code: r.code || "",
      departmentId: r.departmentId || "",
      level: r.level || "pleno",
      suggestedBaseSalary: r.suggestedBaseSalary ? String(r.suggestedBaseSalary) : "",
      minSalary: r.minSalary ? String(r.minSalary) : "",
      maxSalary: r.maxSalary ? String(r.maxSalary) : "",
      responsibilities: r.responsibilities || "",
      active: r.active !== false,
    });
    setShowRoleForm(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.title.trim()) {
      showToast?.("Indique o título do cargo/função.", "error");
      return;
    }
    setSaving(true);
    try {
      const dept = departments.find((d) => d.id === roleForm.departmentId);
      const payload = {
        title: roleForm.title.trim(),
        code: roleForm.code.trim(),
        departmentId: roleForm.departmentId || "",
        departmentName: dept?.name || "",
        level: roleForm.level || "pleno",
        suggestedBaseSalary: Number(roleForm.suggestedBaseSalary) || 0,
        minSalary: Number(roleForm.minSalary) || 0,
        maxSalary: Number(roleForm.maxSalary) || 0,
        responsibilities: roleForm.responsibilities.trim(),
        active: roleForm.active,
        updatedAt: new Date().toISOString(),
      };
      if (editingRole) {
        await updateDoc(doc(db, "job_roles", editingRole.id), payload);
        showToast?.("Cargo atualizado com sucesso!", "success");
      } else {
        await addDoc(collection(db, "job_roles"), {
          ...payload,
          createdAt: new Date().toISOString(),
        });
        showToast?.("Cargo criado com sucesso!", "success");
      }
      setShowRoleForm(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar cargo.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (r: JobRole) => {
    try {
      await deleteDoc(doc(db, "job_roles", r.id));
      showToast?.(`Cargo "${r.title}" removido.`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao eliminar cargo.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Estrutura Organizacional — Departamentos & Cargos
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Organograma interno, centros de custo, chefias e grelha salarial recomendada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar setor ou cargo..."
              className="pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-brand-500"
            />
          </div>
          <button
            onClick={openNewDept}
            className="px-3.5 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-brand-600 transition-colors"
          >
            <Plus size={14} /> Novo Departamento
          </button>
          <button
            onClick={openNewRole}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-800 transition-colors"
          >
            <Plus size={14} /> Novo Cargo
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Departamentos Ativos</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {departments.filter((d) => d.active !== false).length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Cargos Definidos</p>
          <p className="text-2xl font-black text-brand-500 mt-1 tabular-nums">
            {jobRoles.filter((r) => r.active !== false).length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Colaboradores Ativos</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {employees.filter((e) => isEmployeeActiveStatus(e.status)).length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Sem Departamento Vinculado</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {
              employees.filter(
                (e) => isEmployeeActiveStatus(e.status) && !e.department && !e.departmentId,
              ).length
            }
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Departments Column */}
        <Card
          title="Departamentos"
          subtitle="Setores, responsáveis diretos e massa salarial base"
        >
          {filteredDepts.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Nenhum departamento estruturado ainda. Crie o primeiro para organizar a equipa.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDepts.map((d) => {
                const stats = deptHeadcounts[d.id] || { count: 0, payrollBase: 0 };
                return (
                  <div
                    key={d.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Building2 size={15} className="text-brand-500 shrink-0" />
                        <span className="font-black text-sm text-slate-900 dark:text-white truncate">
                          {d.name}
                        </span>
                        {d.code && <Badge variant="neutral">{d.code}</Badge>}
                        {d.active === false && <Badge variant="warning">Inativo</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Responsável: <strong>{d.managerName || "Por definir"}</strong>
                        {d.costCenter ? ` • Centro Custo: ${d.costCenter}` : ""}
                      </p>
                      <p className="text-[11px] font-bold text-slate-400 mt-1 tabular-nums">
                        {stats.count} colaborador(es) • Base mensal: {safeFmt(stats.payrollBase)} Kz
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => openEditDept(d)}
                        className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-brand-500"
                        title="Editar"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteDept(d)}
                        className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-red-500"
                        title="Eliminar"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Job Roles Column */}
        <Card
          title="Cargos & Funções"
          subtitle="Níveis de carreira, faixas salariais sugeridas e atribuições"
        >
          {filteredRoles.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Nenhum cargo estruturado ainda. Crie cargos como Técnico Sénior, Supervisor, Atendimento, etc.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRoles.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Briefcase size={15} className="text-emerald-500 shrink-0" />
                      <span className="font-black text-sm text-slate-900 dark:text-white">
                        {r.title}
                      </span>
                      {r.level && <Badge variant="info">{r.level}</Badge>}
                      {r.departmentName && (
                        <Badge variant="neutral">{r.departmentName}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      Base sugerido:{" "}
                      <strong>
                        {r.suggestedBaseSalary
                          ? `${safeFmt(r.suggestedBaseSalary)} Kz`
                          : "Não definido"}
                      </strong>
                      {r.minSalary || r.maxSalary
                        ? ` • Faixa: ${safeFmt(r.minSalary || 0)} – ${safeFmt(r.maxSalary || 0)} Kz`
                        : ""}
                    </p>
                    {r.responsibilities && (
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {r.responsibilities}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => openEditRole(r)}
                      className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-brand-500"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteRole(r)}
                      className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-red-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Department Modal */}
      {showDeptForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black uppercase text-slate-900 dark:text-white">
                {editingDept ? "Editar Departamento" : "Novo Departamento"}
              </h3>
              <button
                onClick={() => setShowDeptForm(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveDept} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Nome *
                  </label>
                  <input
                    required
                    value={deptForm.name}
                    onChange={(e) =>
                      setDeptForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Ex: Assistência Técnica Campo"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Código
                  </label>
                  <input
                    value={deptForm.code}
                    onChange={(e) =>
                      setDeptForm((p) => ({ ...p, code: e.target.value }))
                    }
                    placeholder="TEC-01"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Responsável / Chefe
                  </label>
                  <select
                    value={deptForm.managerId}
                    onChange={(e) =>
                      setDeptForm((p) => ({ ...p, managerId: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  >
                    <option value="">-- Nenhum --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Centro de Custo
                  </label>
                  <input
                    value={deptForm.costCenter}
                    onChange={(e) =>
                      setDeptForm((p) => ({ ...p, costCenter: e.target.value }))
                    }
                    placeholder="CC-OPERACOES"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Descrição
                </label>
                <textarea
                  rows={2}
                  value={deptForm.description}
                  onChange={(e) =>
                    setDeptForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none"
                />
              </div>
              <label className="flex items-center gap-2 font-bold text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={deptForm.active}
                  onChange={(e) =>
                    setDeptForm((p) => ({ ...p, active: e.target.checked }))
                  }
                />
                Departamento ativo
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeptForm(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600 disabled:opacity-50"
                >
                  {saving ? "A guardar..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Role Modal */}
      {showRoleForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black uppercase text-slate-900 dark:text-white">
                {editingRole ? "Editar Cargo" : "Novo Cargo / Função"}
              </h3>
              <button
                onClick={() => setShowRoleForm(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRole} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Título do Cargo *
                  </label>
                  <input
                    required
                    value={roleForm.title}
                    onChange={(e) =>
                      setRoleForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="Ex: Técnico de Refrigeração Sénior"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Nível
                  </label>
                  <select
                    value={roleForm.level}
                    onChange={(e) =>
                      setRoleForm((p) => ({ ...p, level: e.target.value as any }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  >
                    <option value="apoio">Apoio</option>
                    <option value="junior">Júnior</option>
                    <option value="pleno">Pleno</option>
                    <option value="senior">Sénior</option>
                    <option value="coordenacao">Coordenação</option>
                    <option value="direcao">Direção</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Departamento Associado
                  </label>
                  <select
                    value={roleForm.departmentId}
                    onChange={(e) =>
                      setRoleForm((p) => ({ ...p, departmentId: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                  >
                    <option value="">-- Geral --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Salário Base Sugerido (Kz)
                  </label>
                  <input
                    type="number"
                    value={roleForm.suggestedBaseSalary}
                    onChange={(e) =>
                      setRoleForm((p) => ({
                        ...p,
                        suggestedBaseSalary: e.target.value,
                      }))
                    }
                    placeholder="250000"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Mínimo Faixa (Kz)
                  </label>
                  <input
                    type="number"
                    value={roleForm.minSalary}
                    onChange={(e) =>
                      setRoleForm((p) => ({ ...p, minSalary: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Máximo Faixa (Kz)
                  </label>
                  <input
                    type="number"
                    value={roleForm.maxSalary}
                    onChange={(e) =>
                      setRoleForm((p) => ({ ...p, maxSalary: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Responsabilidades & Requisitos
                </label>
                <textarea
                  rows={2}
                  value={roleForm.responsibilities}
                  onChange={(e) =>
                    setRoleForm((p) => ({
                      ...p,
                      responsibilities: e.target.value,
                    }))
                  }
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRoleForm(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600 disabled:opacity-50"
                >
                  {saving ? "A guardar..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
