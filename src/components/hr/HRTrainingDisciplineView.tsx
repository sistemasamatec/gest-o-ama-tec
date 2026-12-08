import React, { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  GraduationCap,
  Plus,
  Search,
  ShieldAlert,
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
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import { Employee, HRDisciplinaryRecord, HRTraining } from "../../types";
import { isEmployeeActiveStatus } from "../../lib/hrManagement";

interface HRTrainingDisciplineViewProps {
  employees: Employee[];
  trainings: HRTraining[];
  disciplinaryRecords: HRDisciplinaryRecord[];
  currentUserName?: string;
  currentUserId?: string;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

export const HRTrainingDisciplineView: React.FC<
  HRTrainingDisciplineViewProps
> = ({
  employees,
  trainings,
  disciplinaryRecords,
  currentUserName,
  currentUserId,
  showToast,
}) => {
  const [section, setSection] = useState<"trainings" | "discipline">("trainings");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [trainingForm, setTrainingForm] = useState({
    employeeId: "",
    title: "",
    category: "tecnica" as HRTraining["category"],
    provider: "Academia Ama Tec",
    hours: "8",
    completionDate: new Date().toISOString().slice(0, 10),
    expiryDate: "",
    status: "concluida" as HRTraining["status"],
    notes: "",
  });

  const [showDiscModal, setShowDiscModal] = useState(false);
  const [discForm, setDiscForm] = useState({
    employeeId: "",
    type: "ocorrencia" as HRDisciplinaryRecord["type"],
    severity: "baixa" as HRDisciplinaryRecord["severity"],
    date: new Date().toISOString().slice(0, 10),
    title: "",
    description: "",
    actionTaken: "",
  });

  const filteredTrainings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trainings
      .filter((t) => {
        if (!q) return true;
        return (
          t.employeeName.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          (t.provider || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }, [trainings, search]);

  const filteredDiscipline = useMemo(() => {
    const q = search.trim().toLowerCase();
    return disciplinaryRecords
      .filter((d) => {
        if (!q) return true;
        return (
          d.employeeName.toLowerCase().includes(q) ||
          d.title.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [disciplinaryRecords, search]);

  const totalTrainingHours = useMemo(
    () =>
      trainings
        .filter((t) => t.status === "concluida")
        .reduce((s, t) => s + (Number(t.hours) || 0), 0),
    [trainings],
  );

  const handleSaveTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === trainingForm.employeeId);
    if (!emp || !trainingForm.title.trim()) {
      showToast?.("Selecione o colaborador e o título da formação.", "error");
      return;
    }
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, "hr_trainings"), {
        employeeId: emp.id,
        employeeUserId: emp.userId || "",
        employeeName: emp.name,
        title: trainingForm.title.trim(),
        category: trainingForm.category,
        provider: trainingForm.provider.trim(),
        hours: Number(trainingForm.hours) || 0,
        completionDate: trainingForm.completionDate || "",
        expiryDate: trainingForm.expiryDate || "",
        status: trainingForm.status,
        notes: trainingForm.notes.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      showToast?.(`Formação registada para ${emp.name}!`, "success");
      setShowTrainingModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao registar formação.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDiscipline = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === discForm.employeeId);
    if (!emp || !discForm.title.trim()) {
      showToast?.("Selecione o colaborador e o título do registo.", "error");
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "hr_disciplinary_records"), {
        employeeId: emp.id,
        employeeUserId: emp.userId || "",
        employeeName: emp.name,
        type: discForm.type,
        severity: discForm.severity,
        date: discForm.date,
        title: discForm.title.trim(),
        description: discForm.description.trim(),
        actionTaken: discForm.actionTaken.trim(),
        employeeAcknowledged: false,
        issuedBy: currentUserId || "",
        issuedByName: currentUserName || "RH / Direção",
        createdAt: new Date().toISOString(),
      });
      showToast?.(
        `Registo (${discForm.type.replace("_", " ")}) adicionado a ${emp.name}.`,
        "success",
      );
      setShowDiscModal(false);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao guardar registo disciplinar.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Formação, Certificações & Disciplina Laboral
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Capacitação técnica e segurança (SST), validade de certificados, elogios e ocorrências auditáveis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setSection("trainings")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                section === "trainings"
                  ? "bg-brand-500 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <GraduationCap size={14} /> Formações ({trainings.length})
            </button>
            <button
              onClick={() => setSection("discipline")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                section === "discipline"
                  ? "bg-brand-500 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <ShieldAlert size={14} /> Disciplina & Elogios ({disciplinaryRecords.length})
            </button>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar..."
              className="pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
          </div>
          {section === "trainings" ? (
            <button
              onClick={() => setShowTrainingModal(true)}
              className="px-4 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-brand-600"
            >
              <Plus size={14} /> Nova Formação
            </button>
          ) : (
            <button
              onClick={() => setShowDiscModal(true)}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-800"
            >
              <Plus size={14} /> Novo Registo
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Horas de Formação Concluídas</p>
          <p className="text-2xl font-black text-brand-500 mt-1 tabular-nums">
            {totalTrainingHours}h
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Certificações Concluídas</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {trainings.filter((t) => t.status === "concluida").length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Elogios & Méritos</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {disciplinaryRecords.filter((d) => d.type === "elogio").length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Ocorrências / Advertências</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {disciplinaryRecords.filter((d) => d.type !== "elogio").length}
          </p>
        </Card>
      </div>

      {section === "trainings" ? (
        <Card title="Plano de Formação & Certificações">
          {filteredTrainings.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              Nenhuma formação registada ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                    <th className="py-2.5 pr-4">Colaborador</th>
                    <th className="py-2.5 pr-4">Curso / Certificação</th>
                    <th className="py-2.5 pr-4">Categoria / Entidade</th>
                    <th className="py-2.5 pr-4">Horas / Data</th>
                    <th className="py-2.5 pr-4">Estado</th>
                    <th className="py-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTrainings.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                        {t.employeeName}
                      </td>
                      <td className="py-3 pr-4 font-bold">{t.title}</td>
                      <td className="py-3 pr-4 text-slate-500">
                        <span className="uppercase">{t.category}</span> •{" "}
                        {t.provider || "Interna"}
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        {t.hours}h • {t.completionDate || "-"}
                        {t.expiryDate ? ` (Val: ${t.expiryDate})` : ""}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            t.status === "concluida"
                              ? "success"
                              : t.status === "expirada"
                                ? "error"
                                : "warning"
                          }
                        >
                          {t.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="py-3 text-right space-x-1">
                        {t.status !== "concluida" && (
                          <button
                            onClick={() =>
                              updateDoc(doc(db, "hr_trainings", t.id), {
                                status: "concluida",
                                completionDate: new Date().toISOString().slice(0, 10),
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 font-bold"
                          >
                            Concluir
                          </button>
                        )}
                        <button
                          onClick={() => deleteDoc(doc(db, "hr_trainings", t.id))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 inline-flex"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card title="Registos Disciplinares, Ocorrências & Elogios">
          {filteredDiscipline.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              Nenhum registo disciplinar ou elogio encontrado.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredDiscipline.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-slate-900 dark:text-white">
                        {d.employeeName}
                      </span>
                      <Badge
                        variant={
                          d.type === "elogio"
                            ? "success"
                            : d.severity === "alta"
                              ? "error"
                              : "warning"
                        }
                      >
                        {d.type.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {d.date}
                      </span>
                    </div>
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                      {d.title}
                    </p>
                    <p className="text-slate-500">{d.description}</p>
                    {d.actionTaken && (
                      <p className="text-[11px] text-brand-500 font-bold">
                        Medida: {d.actionTaken}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={d.employeeAcknowledged ? "success" : "neutral"}>
                      {d.employeeAcknowledged ? "Ciência Confirmada" : "Sem Confirmação"}
                    </Badge>
                    <button
                      onClick={() =>
                        deleteDoc(doc(db, "hr_disciplinary_records", d.id))
                      }
                      className="p-2 rounded-lg text-slate-400 hover:text-red-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Training Modal */}
      {showTrainingModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-white">
                Registar Formação / Certificação
              </h3>
              <button
                onClick={() => setShowTrainingModal(false)}
                className="text-slate-400"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveTraining} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Colaborador *
                </label>
                <select
                  required
                  value={trainingForm.employeeId}
                  onChange={(e) =>
                    setTrainingForm((p) => ({ ...p, employeeId: e.target.value }))
                  }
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
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Título da Formação *
                </label>
                <input
                  required
                  value={trainingForm.title}
                  onChange={(e) =>
                    setTrainingForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Ex: Manutenção Sistemas Inverter & HVAC"
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Categoria
                  </label>
                  <select
                    value={trainingForm.category}
                    onChange={(e) =>
                      setTrainingForm((p) => ({
                        ...p,
                        category: e.target.value as any,
                      }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="tecnica">Técnica</option>
                    <option value="seguranca">Segurança (SST)</option>
                    <option value="atendimento">Atendimento</option>
                    <option value="gestao">Gestão</option>
                    <option value="certificacao">Certificação</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Carga (Horas)
                  </label>
                  <input
                    type="number"
                    value={trainingForm.hours}
                    onChange={(e) =>
                      setTrainingForm((p) => ({ ...p, hours: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Estado
                  </label>
                  <select
                    value={trainingForm.status}
                    onChange={(e) =>
                      setTrainingForm((p) => ({ ...p, status: e.target.value as any }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="planeada">Planeada</option>
                    <option value="em_curso">Em Curso</option>
                    <option value="concluida">Concluída</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Data Conclusão
                  </label>
                  <input
                    type="date"
                    value={trainingForm.completionDate}
                    onChange={(e) =>
                      setTrainingForm((p) => ({
                        ...p,
                        completionDate: e.target.value,
                      }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Validade Certificado
                  </label>
                  <input
                    type="date"
                    value={trainingForm.expiryDate}
                    onChange={(e) =>
                      setTrainingForm((p) => ({ ...p, expiryDate: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTrainingModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600"
                >
                  Guardar Formação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Disciplinary Modal */}
      {showDiscModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-white">
                Novo Registo Disciplinar / Elogio
              </h3>
              <button
                onClick={() => setShowDiscModal(false)}
                className="text-slate-400"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveDiscipline} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Colaborador *
                </label>
                <select
                  required
                  value={discForm.employeeId}
                  onChange={(e) =>
                    setDiscForm((p) => ({ ...p, employeeId: e.target.value }))
                  }
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <option value="">-- Selecionar Colaborador --</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Tipo
                  </label>
                  <select
                    value={discForm.type}
                    onChange={(e) =>
                      setDiscForm((p) => ({ ...p, type: e.target.value as any }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="elogio">Elogio / Mérito</option>
                    <option value="ocorrencia">Ocorrência</option>
                    <option value="advertencia_verbal">Advertência Verbal</option>
                    <option value="advertencia_escrita">Advertência Escrita</option>
                    <option value="suspensao">Suspensão</option>
                    <option value="inquerito">Inquérito</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Gravidade
                  </label>
                  <select
                    value={discForm.severity}
                    onChange={(e) =>
                      setDiscForm((p) => ({
                        ...p,
                        severity: e.target.value as any,
                      }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Data *
                  </label>
                  <input
                    type="date"
                    required
                    value={discForm.date}
                    onChange={(e) =>
                      setDiscForm((p) => ({ ...p, date: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Assunto / Título *
                </label>
                <input
                  required
                  value={discForm.title}
                  onChange={(e) =>
                    setDiscForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Ex: Excelente avaliação cliente OS-142 ou Atraso reiterado"
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Descrição dos Factos *
                </label>
                <textarea
                  required
                  rows={2}
                  value={discForm.description}
                  onChange={(e) =>
                    setDiscForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Medida / Ação Tomada
                </label>
                <input
                  value={discForm.actionTaken}
                  onChange={(e) =>
                    setDiscForm((p) => ({ ...p, actionTaken: e.target.value }))
                  }
                  placeholder="Ex: Orientação verbal e acompanhamento"
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDiscModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600"
                >
                  Guardar Registo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
