import React, { useMemo, useState } from "react";
import { CheckCircle2, UserCheck, X } from "lucide-react";
import { collection, doc, serverTimestamp } from "firebase/firestore";
import {
  syncAddDoc as addDoc,
  syncSetDoc as setDoc,
  syncUpdateDoc as updateDoc,
} from "../../../lib/syncOperations";
import { db } from "../../../firebase";
import type {
  ApplicationHistoryEntry,
  Candidate,
  CompanyInfo,
  Department,
  Employee,
  InternshipRecord,
  JobApplication,
  JobPosting,
  JobRole,
  UserRole,
  WorkSchedule,
} from "../../../types";
import {
  buildEmployeeDraftFromCandidate,
  generateSequentialCode,
  mapStageToLegacyCandidateStatus,
} from "../../../lib/recruitmentUtils";
import { cleanForFirestore } from "../../../firebaseUtils";

interface CandidateOnboardingModalProps {
  candidate: Candidate;
  application?: JobApplication;
  internship?: InternshipRecord;
  jobs: JobPosting[];
  departments: Department[];
  jobRoles: JobRole[];
  workSchedules: WorkSchedule[];
  employees: Employee[];
  internships: InternshipRecord[];
  companyInfo?: CompanyInfo;
  branchId?: string | null;
  currentUserId: string;
  currentUserName: string;
  onClose: () => void;
  onSuccess: (createdEmployeeId?: string) => void;
  onLogAudit: (
    entityType: any,
    entityId: string,
    action: string,
    details?: string,
  ) => Promise<void>;
  showToast?: (
    msg: string,
    type?: "success" | "error" | "warning" | "info",
  ) => void;
}

export const CandidateOnboardingModal: React.FC<
  CandidateOnboardingModalProps
> = ({
  candidate,
  application,
  internship,
  jobs,
  departments,
  jobRoles,
  workSchedules,
  employees,
  internships,
  branchId,
  currentUserId,
  currentUserName,
  onClose,
  onSuccess,
  onLogAudit,
  showToast,
}) => {
  const linkedJob = useMemo(
    () => jobs.find((j) => j.id === application?.jobPostingId),
    [jobs, application],
  );
  const draft = useMemo(
    () => buildEmployeeDraftFromCandidate(candidate, application, linkedJob),
    [candidate, application, linkedJob],
  );

  const [conversionMode, setConversionMode] = useState<
    "employee" | "internship"
  >(
    !internship &&
      (linkedJob?.contractType === "estagio_academico" ||
        linkedJob?.contractType === "estagio_profissional")
      ? "internship"
      : "employee",
  );

  const [form, setForm] = useState({
    name: internship?.fullName || draft.employee.name || candidate.name,
    email: internship?.email || draft.employee.email || candidate.email,
    phone: internship?.phone || draft.employee.phone || candidate.phone,
    biNumber:
      internship?.biNumber || draft.employee.biNumber || candidate.biNumber || "",
    nif: draft.employee.nif || "",
    address: draft.employee.address || "",
    department:
      internship?.departmentName ||
      draft.employee.department ||
      departments[0]?.name ||
      "Geral",
    function:
      draft.employee.function ||
      internship?.courseName ||
      candidate.position ||
      "Técnico",
    role: (draft.employee.role || "tecnico") as UserRole,
    contractType: (draft.employee.contractType || "efetivo") as
      | "efetivo"
      | "temporario"
      | "prestacao"
      | "estagio",
    baseSalary: String(
      draft.employee.baseSalary || internship?.stipendAmount || 0,
    ),
    admissionDate:
      draft.employee.admissionDate || new Date().toISOString().slice(0, 10),
    workScheduleId: workSchedules[0]?.id || "",
    managerId: "",
    internshipType:
      linkedJob?.contractType === "estagio_academico"
        ? ("academico" as const)
        : ("profissional" as const),
    internshipEndDate: "",
    activityPlan: `Plano de integração e acompanhamento para ${candidate.position}`,
  });

  const [saving, setSaving] = useState(false);

  const handleConfirmConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const nowIso = new Date().toISOString();

    try {
      if (conversionMode === "internship") {
        const estCode = generateSequentialCode(
          "EST",
          internships.map((i) => i.code),
        );
        const deptObj = departments.find((d) => d.name === form.department);
        const supEmp = employees.find((emp) => emp.id === form.managerId);

        const intRef = await addDoc(collection(db, "internships"), {
          companyId: "amatec",
          branchId: branchId || null,
          code: estCode,
          candidateId: candidate.id || null,
          applicationId: application?.id || null,
          fullName: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          biNumber: form.biNumber.trim() || null,
          internshipType: form.internshipType,
          departmentId: deptObj?.id || null,
          departmentName: form.department,
          supervisorId: supEmp?.userId || supEmp?.id || null,
          supervisorName: supEmp?.name || null,
          startDate: form.admissionDate,
          endDate: form.internshipEndDate || "",
          activityPlan: form.activityPlan.trim(),
          stipendAmount: Number(form.baseSalary) || 0,
          status: "ativo",
          evaluations: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        if (candidate.id) {
          await updateDoc(doc(db, "candidates", candidate.id), {
            status: "hired",
            convertedInternshipId: intRef.id,
            updatedAt: nowIso,
          });
        }

        if (application && !application.id.startsWith("legacy_")) {
          const hist: ApplicationHistoryEntry = {
            id: `hist_${Date.now()}`,
            fromStage: application.stage,
            toStage: "contratada",
            changedAt: nowIso,
            changedById: currentUserId,
            changedByName: currentUserName,
            notes: `Convertido em Estágio (${estCode})`,
          };
          await updateDoc(doc(db, "job_applications", application.id), {
            stage: "contratada",
            convertedInternshipId: intRef.id,
            closedAt: nowIso,
            history: [...(application.history || []), hist],
            updatedAt: nowIso,
          });
        }

        await onLogAudit(
          "internship",
          intRef.id,
          "candidate_converted_to_internship",
          `${form.name} convertido no estágio ${estCode}`,
        );
        showToast?.(`Estágio ${estCode} criado com sucesso.`, "success");
        onSuccess();
        return;
      }

      // Convert to full Employee + Staff Directory (non-sensitive) + Employee Contract
      const deptObj = departments.find((d) => d.name === form.department);
      const roleObj = jobRoles.find(
        (r) => r.title.toLowerCase() === form.function.trim().toLowerCase(),
      );
      const mgrEmp = employees.find((emp) => emp.id === form.managerId);
      const empNumber = `AMT-${String(employees.length + 1).padStart(3, "0")}`;

      const empData = cleanForFirestore({
        companyId: "amatec",
        branchId: branchId || "",
        employeeNumber: empNumber,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        biNumber: form.biNumber.trim() || undefined,
        nif: form.nif.trim() || undefined,
        address: form.address.trim() || undefined,
        department: form.department,
        departmentId: deptObj?.id || undefined,
        jobRoleId: roleObj?.id || undefined,
        function: form.function.trim(),
        role: form.role,
        contractType: form.contractType,
        baseSalary: Number(form.baseSalary) || 0,
        admissionDate: form.admissionDate,
        workScheduleId: form.workScheduleId || undefined,
        managerId: mgrEmp?.id || undefined,
        managerName: mgrEmp?.name || undefined,
        status: "activo",
        cvUrl: candidate.resumeUrl || application?.resumeUrl || undefined,
        documents: draft.employee.documents || [],
        employmentHistory: draft.employee.employmentHistory || [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const empRef = await addDoc(collection(db, "employees"), empData);

      // Sync sanitized staff_directory (never salary/IBAN!)
      await setDoc(
        doc(db, "staff_directory", empRef.id),
        cleanForFirestore({
          id: empRef.id,
          name: form.name.trim(),
          role: form.role,
          function: form.function.trim(),
          department: form.department,
          phone: form.phone.trim(),
          email: form.email.trim(),
          status: "activo",
          branchId: branchId || "",
          workScheduleId: form.workScheduleId || "",
          companyId: "amatec",
          updatedAt: serverTimestamp(),
        }),
        { merge: true },
      );

      // Create official HR Contract
      await addDoc(
        collection(db, "employee_contracts"),
        cleanForFirestore({
          companyId: "amatec",
          employeeId: empRef.id,
          employeeName: form.name.trim(),
          contractType: form.contractType,
          startDate: form.admissionDate,
          baseSalary: Number(form.baseSalary) || 0,
          department: form.department,
          jobTitle: form.function.trim(),
          status: "vigente",
          notes: `Contrato gerado via Recrutamento (${application?.code || internship?.code || candidate.id}).`,
          createdAt: nowIso,
          updatedAt: nowIso,
        }),
      );

      // Update candidate
      if (candidate.id) {
        await updateDoc(doc(db, "candidates", candidate.id), {
          status: mapStageToLegacyCandidateStatus("contratada"),
          convertedEmployeeId: empRef.id,
          updatedAt: nowIso,
        });
      }

      // Update application
      if (application) {
        const hist: ApplicationHistoryEntry = {
          id: `hist_${Date.now()}`,
          fromStage: application.stage,
          toStage: "contratada",
          changedAt: nowIso,
          changedById: currentUserId,
          changedByName: currentUserName,
          notes: `Admitido como colaborador (${empNumber})`,
        };
        if (application.isLegacyCandidate || application.id.startsWith("legacy_")) {
          const { id: _i, isLegacyCandidate: _l, ...rest } = application;
          await addDoc(collection(db, "job_applications"), {
            ...rest,
            stage: "contratada",
            convertedEmployeeId: empRef.id,
            closedAt: nowIso,
            history: [...(application.history || []), hist],
            updatedAt: nowIso,
          });
        } else {
          await updateDoc(doc(db, "job_applications", application.id), {
            stage: "contratada",
            convertedEmployeeId: empRef.id,
            closedAt: nowIso,
            history: [...(application.history || []), hist],
            updatedAt: nowIso,
          });
        }
      }

      // Update internship if converting an intern
      if (internship) {
        await updateDoc(doc(db, "internships", internship.id), {
          status: "convertido",
          convertedEmployeeId: empRef.id,
          updatedAt: nowIso,
        });
      }

      // Update job filledPositionsCount
      if (linkedJob) {
        await updateDoc(doc(db, "job_postings", linkedJob.id), {
          filledPositionsCount: (linkedJob.filledPositionsCount || 0) + 1,
          updatedAt: nowIso,
        });
      }

      await onLogAudit(
        "candidate",
        candidate.id || empRef.id,
        "candidate_converted_to_employee",
        `${form.name} admitido como Colaborador ${empNumber} (${form.function})`,
      );

      showToast?.(
        `Admissão concluída! Ficha ${empNumber}, contrato e diretório criados.`,
        "success",
      );
      onSuccess(empRef.id);
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao concluir admissão.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck size={18} className="text-emerald-500" /> Conversão e
              Admissão no ERP
            </h3>
            <p className="text-xs text-slate-500">
              Cria ficha oficial em Colaboradores + Diretório + Contrato (sem
              duplicar dados).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {!internship && (
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setConversionMode("employee")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                conversionMode === "employee"
                  ? "bg-white dark:bg-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Admitir como Colaborador
            </button>
            <button
              type="button"
              onClick={() => setConversionMode("internship")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                conversionMode === "internship"
                  ? "bg-white dark:bg-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Registar como Estágio
            </button>
          </div>
        )}

        <form onSubmit={handleConfirmConversion} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Nome Completo
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Telefone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Bilhete de Identidade (BI)
              </label>
              <input
                type="text"
                value={form.biNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, biNumber: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Departamento
              </label>
              <select
                value={form.department}
                onChange={(e) =>
                  setForm((p) => ({ ...p, department: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
                {departments.length === 0 && (
                  <option value={form.department}>{form.department}</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Função / Cargo
              </label>
              <input
                type="text"
                required
                value={form.function}
                onChange={(e) =>
                  setForm((p) => ({ ...p, function: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            {conversionMode === "employee" ? (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tipo de Contrato
                  </label>
                  <select
                    value={form.contractType}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        contractType: e.target.value as any,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="efetivo">Efetivo</option>
                    <option value="temporario">Tempo Determinado</option>
                    <option value="prestacao">Prestação de Serviços</option>
                    <option value="estagio">Estágio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Perfil no Sistema (RBAC)
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        role: e.target.value as UserRole,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="tecnico">Técnico</option>
                    <option value="atendente">Atendente</option>
                    <option value="vendedor">Vendedor</option>
                    <option value="caixa">Caixa</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="rh">RH</option>
                    <option value="gestor">Gestor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Salário Base (Kz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.baseSalary}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, baseSalary: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Data de Admissão
                  </label>
                  <input
                    type="date"
                    required
                    value={form.admissionDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, admissionDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tipo de Estágio
                  </label>
                  <select
                    value={form.internshipType}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        internshipType: e.target.value as any,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="profissional">Estágio Profissional</option>
                    <option value="academico">Estágio Académico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Bolsa Mensal (Kz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.baseSalary}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, baseSalary: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Início
                  </label>
                  <input
                    type="date"
                    required
                    value={form.admissionDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, admissionDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Término Previsto
                  </label>
                  <input
                    type="date"
                    value={form.internshipEndDate}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        internshipEndDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">
                {conversionMode === "internship"
                  ? "Orientador / Tutor"
                  : "Responsável Direto"}
              </label>
              <select
                value={form.managerId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, managerId: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <option value="">Selecionar...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 size={14} />{" "}
              {saving
                ? "A converter..."
                : conversionMode === "internship"
                  ? "Confirmar Estágio"
                  : "Concluir Admissão"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
