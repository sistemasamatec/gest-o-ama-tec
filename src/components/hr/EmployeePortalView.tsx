import React, { useMemo, useState } from "react";
import { PrivateFileLink } from "../PrivateFileLink";
import {
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  Eye,
  EyeOff,
  FileCheck,
  FileText,
  GraduationCap,
  HeartPulse,
  Palmtree,
  ShieldAlert,
  User,
  Wallet,
} from "lucide-react";
import { doc } from "firebase/firestore";
import { syncUpdateDoc as updateDoc } from "../../lib/syncOperations";
import { db } from "../../firebase";
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import {
  AppUser,
  Attendance,
  CommissionEntry,
  Employee,
  HRDisciplinaryRecord,
  HRSettings,
  HRTraining,
  LeaveRequest,
  Payroll,
  PerformanceReview,
  ServiceOrder,
  ServiceSchedule,
  Tab,
  WorkSchedule,
} from "../../types";
import { safeFmt } from "../../lib/utils";
import {
  calculateVacationBalance,
  getEmployeeStatusMeta,
} from "../../lib/hrManagement";
import { DEFAULT_HR_SETTINGS } from "../../constants/payrollRules";
import { MyLeavesView } from "../MyLeavesView";

interface EmployeePortalViewProps {
  currentUserData: AppUser | any;
  employees: Employee[];
  payrolls: Payroll[];
  attendance: Attendance[];
  leaveRequests: LeaveRequest[];
  performanceReviews: PerformanceReview[];
  trainings: HRTraining[];
  disciplinaryRecords: HRDisciplinaryRecord[];
  commissionEntries: CommissionEntry[];
  workSchedules: WorkSchedule[];
  serviceSchedules: ServiceSchedule[];
  serviceOrders: ServiceOrder[];
  hrSettings?: Partial<HRSettings>;
  onPreviewPayroll?: (p: Payroll) => void;
  onDownloadPayrollPDF?: (p: Payroll) => void;
  onNavigateTab?: (tab: Tab) => void;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

type PortalTab =
  | "resumo"
  | "recibos"
  | "assiduidade"
  | "ferias"
  | "desenvolvimento"
  | "comissoes";

export const EmployeePortalView: React.FC<EmployeePortalViewProps> = ({
  currentUserData,
  employees,
  payrolls,
  attendance,
  leaveRequests,
  performanceReviews,
  trainings,
  disciplinaryRecords,
  commissionEntries,
  workSchedules,
  serviceSchedules,
  serviceOrders,
  hrSettings = DEFAULT_HR_SETTINGS,
  onPreviewPayroll,
  onDownloadPayrollPDF,
  onNavigateTab,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<PortalTab>("resumo");
  const [showSalary, setShowSalary] = useState(false);

  const currentEmployee = useMemo(() => {
    const uid = currentUserData?.uid || currentUserData?.id;
    const email = String(currentUserData?.email || "").trim().toLowerCase();
    const name = String(currentUserData?.name || "").trim().toLowerCase();
    return (
      employees.find((e) => uid && (e.userId === uid || e.id === uid)) ||
      employees.find((e) => email && e.email?.trim().toLowerCase() === email) ||
      employees.find((e) => name && e.name?.trim().toLowerCase() === name) ||
      null
    );
  }, [employees, currentUserData]);

  const empIds = useMemo(
    () =>
      new Set(
        [
          currentEmployee?.id,
          currentEmployee?.userId,
          currentUserData?.uid,
          currentUserData?.id,
        ].filter(Boolean) as string[],
      ),
    [currentEmployee, currentUserData],
  );

  const myPayrolls = useMemo(
    () =>
      payrolls
        .filter((p) => empIds.has(p.employeeId))
        .sort((a, b) => (b.month || "").localeCompare(a.month || "")),
    [payrolls, empIds],
  );

  const myAttendance = useMemo(
    () =>
      attendance
        .filter((a) => empIds.has(a.employeeId) || (a.userId && empIds.has(a.userId)))
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
        .slice(0, 45),
    [attendance, empIds],
  );

  const myTrainings = useMemo(
    () =>
      trainings
        .filter((t) => empIds.has(t.employeeId))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
    [trainings, empIds],
  );

  const myReviews = useMemo(
    () =>
      performanceReviews
        .filter((r) => empIds.has(r.employeeId))
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [performanceReviews, empIds],
  );

  const myDisciplinary = useMemo(
    () =>
      disciplinaryRecords
        .filter((d) => empIds.has(d.employeeId))
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [disciplinaryRecords, empIds],
  );

  const myCommissions = useMemo(() => {
    const empNameNorm = String(currentEmployee?.name || currentUserData?.name || "")
      .trim()
      .toLowerCase();
    return commissionEntries
      .filter(
        (c) =>
          empIds.has(c.technicianId) ||
          (empNameNorm && c.technicianName?.trim().toLowerCase() === empNameNorm),
      )
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }, [commissionEntries, empIds, currentEmployee, currentUserData]);

  const mySchedule = useMemo(
    () =>
      workSchedules.find((w) => w.id === currentEmployee?.workScheduleId) ||
      workSchedules.find((w) => w.isDefault) ||
      null,
    [workSchedules, currentEmployee],
  );

  const vacationBalance = useMemo(() => {
    if (!currentEmployee) return null;
    return calculateVacationBalance(
      currentEmployee,
      leaveRequests,
      new Date().getFullYear(),
      hrSettings,
    );
  }, [currentEmployee, leaveRequests, hrSettings]);

  const handleAcknowledgeDiscipline = async (record: HRDisciplinaryRecord) => {
    try {
      await updateDoc(doc(db, "hr_disciplinary_records", record.id), {
        employeeAcknowledged: true,
        employeeAcknowledgedAt: new Date().toISOString(),
      });
      showToast?.("Confirmação de leitura registada.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao confirmar leitura.", "error");
    }
  };

  const handleAcknowledgeReview = async (rev: PerformanceReview) => {
    try {
      await updateDoc(doc(db, "performanceReviews", rev.id), {
        employeeAcknowledged: true,
      });
      showToast?.("Avaliação confirmada.", "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao confirmar avaliação.", "error");
    }
  };

  if (!currentEmployee) {
    return (
      <div className="max-w-3xl mx-auto py-12 space-y-6">
        <Card className="p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/10 text-brand-500 flex items-center justify-center mx-auto">
            <User size={28} />
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase">
            Portal do Colaborador
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            A sua conta ({currentUserData?.email || currentUserData?.name}) ainda não está vinculada a uma ficha de colaborador em RH. Solicite aos Recursos Humanos a associação do seu utilizador na ficha de colaborador.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            {onNavigateTab && (
              <>
                <button
                  onClick={() => onNavigateTab("my_leaves")}
                  className="px-4 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold"
                >
                  Ir para Minhas Ausências
                </button>
                <button
                  onClick={() => onNavigateTab("internal_documents")}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                >
                  Normas Internas
                </button>
              </>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const statusMeta = getEmployeeStatusMeta(currentEmployee.status);
  const lastPayroll = myPayrolls[0];
  const approvedCommTotal = myCommissions
    .filter((c) => c.status === "approved" || c.status === "paid")
    .reduce((s, c) => s + (Number(c.commissionAmount) || 0), 0);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-12">
      {/* Banner */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-brand-500/10 border border-brand-500/20 overflow-hidden flex items-center justify-center shrink-0">
            {currentEmployee.photoUrl ? (
              <img
                src={currentEmployee.photoUrl}
                alt={currentEmployee.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <User size={24} className="text-brand-500" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                {currentEmployee.name}
              </h1>
              <Badge variant="success">{statusMeta.label}</Badge>
            </div>
            <p className="text-xs font-bold text-slate-500 mt-1 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Briefcase size={13} className="text-brand-500" />
                {currentEmployee.function || currentEmployee.role}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 size={13} className="text-slate-400" />
                {currentEmployee.department || "Geral"}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock size={13} className="text-slate-400" />
                {mySchedule
                  ? `${mySchedule.name} (${mySchedule.startTime}–${mySchedule.endTime})`
                  : "08:00–17:00"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigateTab && (
            <>
              <button
                onClick={() => onNavigateTab("geo_attendance")}
                className="px-3.5 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-brand-600"
              >
                <Clock size={14} /> Registar Ponto GPS
              </button>
              <button
                onClick={() => onNavigateTab("occupational_health")}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200"
              >
                <HeartPulse size={14} /> Saúde Ocupacional
              </button>
              <button
                onClick={() => onNavigateTab("internal_documents")}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200"
              >
                <FileCheck size={14} /> Normas Internas
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-black uppercase text-slate-400">
              Último Líquido
            </span>
            <button
              onClick={() => setShowSalary((v) => !v)}
              className="text-slate-400 hover:text-brand-500"
            >
              {showSalary ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {lastPayroll
              ? showSalary
                ? `${safeFmt(lastPayroll.netSalary)} Kz`
                : "•••••• Kz"
              : "Sem recibo"}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {lastPayroll ? `Referente a ${lastPayroll.month}` : "Aguardar processamento"}
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase text-slate-400">
            Saldo de Férias ({vacationBalance?.year})
          </span>
          <p className="text-lg font-black text-brand-500 mt-1 tabular-nums">
            {vacationBalance?.remainingDays ?? 22} dias úteis
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Gozados: {vacationBalance?.usedDays ?? 0} • Pendentes: {vacationBalance?.pendingDays ?? 0}
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase text-slate-400">
            Comissões Acumuladas
          </span>
          <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {safeFmt(approvedCommTotal)} Kz
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {myCommissions.length} registo(s) de OS
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase text-slate-400">
            Formações & Certificados
          </span>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {myTrainings.filter((t) => t.status === "concluida").length} concluída(s)
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {myDisciplinary.filter((d) => !d.employeeAcknowledged).length} notificação(ões) por confirmar
          </p>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 w-fit">
        {(
          [
            { id: "resumo", label: "Meus Dados & Docs", icon: User },
            { id: "recibos", label: `Meus Recibos (${myPayrolls.length})`, icon: Wallet },
            { id: "assiduidade", label: "Minha Assiduidade", icon: Clock },
            { id: "ferias", label: "Minhas Férias", icon: Palmtree },
            { id: "comissoes", label: "Minhas Comissões", icon: Coins },
            { id: "desenvolvimento", label: "Avaliações, Formação & Avisos", icon: Award },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                activeTab === t.id
                  ? "bg-brand-500 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      {activeTab === "resumo" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Dados Cadastrais & Contratuais">
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">BI / NIF</span>
                <span className="font-bold tabular-nums">{currentEmployee.biNumber || currentEmployee.nif || "-"}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Nº INSS</span>
                <span className="font-bold tabular-nums">{currentEmployee.inssNumber || "-"}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Admissão</span>
                <span className="font-bold tabular-nums">{currentEmployee.admissionDate || "-"}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Tipo de Contrato</span>
                <span className="font-bold uppercase">{currentEmployee.contractType || "Efetivo"}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-400">IBAN</span>
                <span className="font-bold tabular-nums">{currentEmployee.iban || "-"}</span>
              </div>
            </div>
          </Card>

          <Card title="Meus Documentos Arquivados">
            <div className="flex flex-wrap gap-2.5">
              {currentEmployee.biUrl && (
                <PrivateFileLink
                  href={currentEmployee.biUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 hover:text-brand-500"
                >
                  <Download size={14} /> BI / Identificação
                </PrivateFileLink>
              )}
              {currentEmployee.cvUrl && (
                <PrivateFileLink
                  href={currentEmployee.cvUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 hover:text-brand-500"
                >
                  <Download size={14} /> Currículo
                </PrivateFileLink>
              )}
              {currentEmployee.contractUrl && (
                <PrivateFileLink
                  href={currentEmployee.contractUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 hover:text-brand-500"
                >
                  <Download size={14} /> Contrato Assinado
                </PrivateFileLink>
              )}
              {!currentEmployee.biUrl &&
                !currentEmployee.cvUrl &&
                !currentEmployee.contractUrl && (
                  <p className="text-xs text-slate-400">
                    Nenhum documento pessoal anexado ainda.
                  </p>
                )}
            </div>
          </Card>
        </div>
      )}

      {activeTab === "recibos" && (
        <Card title="Meus Recibos de Vencimento">
          {myPayrolls.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Ainda não existem recibos emitidos na sua ficha.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                    <th className="py-2.5 pr-4">Mês</th>
                    <th className="py-2.5 pr-4">Bruto</th>
                    <th className="py-2.5 pr-4">INSS + IRT</th>
                    <th className="py-2.5 pr-4">Líquido</th>
                    <th className="py-2.5 pr-4">Estado</th>
                    <th className="py-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myPayrolls.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-black tabular-nums">{p.month}</td>
                      <td className="py-3 pr-4 tabular-nums">{safeFmt(p.grossSalary)} Kz</td>
                      <td className="py-3 pr-4 text-red-500 tabular-nums">
                        {safeFmt((p.inssEmployee || 0) + (p.irt || 0))} Kz
                      </td>
                      <td className="py-3 pr-4 font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {safeFmt(p.netSalary)} Kz
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={p.status === "pago" || p.status === "paid" ? "success" : "info"}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right space-x-2">
                        {onPreviewPayroll && (
                          <button
                            onClick={() => onPreviewPayroll(p)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold hover:text-brand-500"
                          >
                            Ver Recibo
                          </button>
                        )}
                        {onDownloadPayrollPDF && (
                          <button
                            onClick={() => onDownloadPayrollPDF(p)}
                            className="px-2.5 py-1.5 rounded-lg bg-brand-500/10 text-brand-500 font-bold"
                          >
                            PDF
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === "assiduidade" && (
        <Card title="Minha Assiduidade (Sede & Campo)">
          {myAttendance.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Sem registos consolidados de assiduidade ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                    <th className="py-2.5 pr-4">Data</th>
                    <th className="py-2.5 pr-4">Estado</th>
                    <th className="py-2.5 pr-4">Modo</th>
                    <th className="py-2.5 pr-4">OS / Horário</th>
                    <th className="py-2.5">Notas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myAttendance.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 font-bold tabular-nums">{a.date}</td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            a.status === "present"
                              ? "success"
                              : a.status === "late"
                                ? "warning"
                                : "error"
                          }
                        >
                          {a.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 uppercase font-bold text-slate-500">
                        {a.workMode || "sede"}
                      </td>
                      <td className="py-2.5 pr-4 tabular-nums">
                        {a.osNumber ? `OS ${a.osNumber}` : `${a.checkIn || "-"} → ${a.checkOut || "-"}`}
                      </td>
                      <td className="py-2.5 text-slate-500">{a.notes || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === "ferias" && (
        <MyLeavesView
          leaveRequests={leaveRequests}
          schedules={serviceSchedules}
          serviceOrders={serviceOrders}
          showToast={showToast}
        />
      )}

      {activeTab === "comissoes" && (
        <Card title="Minhas Comissões por Ordem de Serviço">
          {myCommissions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Nenhuma comissão registada ainda.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {myCommissions.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center"
                >
                  <div>
                    <p className="font-bold">
                      OS {c.osNumber || "-"} •{" "}
                      <span className="tabular-nums">{safeFmt(c.commissionAmount)} Kz</span>
                    </p>
                    <p className="text-slate-500">
                      Período: {c.period} • Base: {safeFmt(c.baseAmount)} Kz ({c.participationPercentage}%)
                    </p>
                  </div>
                  <Badge variant={c.status === "paid" ? "success" : "info"}>
                    {c.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === "desenvolvimento" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Minhas Avaliações de Desempenho">
            {myReviews.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Sem avaliações registadas.</p>
            ) : (
              <div className="space-y-3 text-xs">
                {myReviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 space-y-2"
                  >
                    <div className="flex justify-between items-center font-bold">
                      <span className="tabular-nums">{r.period || r.date}</span>
                      <Badge variant="info">{r.rating} / 5</Badge>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{r.comments}</p>
                    {!r.employeeAcknowledged && (
                      <button
                        onClick={() => handleAcknowledgeReview(r)}
                        className="px-3 py-1.5 rounded-lg bg-brand-500 text-white font-bold"
                      >
                        Confirmar Leitura
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Formações, Elogios & Notificações Laborais">
            <div className="space-y-3 text-xs">
              {myTrainings.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center"
                >
                  <div>
                    <p className="font-bold flex items-center gap-1.5">
                      <GraduationCap size={13} className="text-brand-500" />
                      {t.title}
                    </p>
                    <p className="text-slate-500 tabular-nums">
                      {t.hours}h • {t.completionDate || "Planeada"}
                    </p>
                  </div>
                  <Badge variant={t.status === "concluida" ? "success" : "warning"}>
                    {t.status}
                  </Badge>
                </div>
              ))}

              {myDisciplinary.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 space-y-1.5"
                >
                  <div className="flex justify-between items-center font-bold">
                    <span>{d.title}</span>
                    <Badge variant={d.type === "elogio" ? "success" : "warning"}>
                      {d.type.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-slate-500">{d.description}</p>
                  {!d.employeeAcknowledged && (
                    <button
                      onClick={() => handleAcknowledgeDiscipline(d)}
                      className="px-3 py-1 rounded-lg bg-brand-500 text-white font-bold"
                    >
                      Confirmar Ciência
                    </button>
                  )}
                </div>
              ))}

              {myTrainings.length === 0 && myDisciplinary.length === 0 && (
                <p className="text-xs text-slate-400 py-4">
                  Sem formações ou ocorrências registadas.
                </p>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
