import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  HeartPulse,
  History,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  User,
  Wallet,
  Wrench,
} from "lucide-react";
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import {
  AppUser,
  Attendance,
  CommissionEntry,
  Department,
  Employee,
  EmployeeContract,
  HRDisciplinaryRecord,
  HRSettings,
  HRTraining,
  JobRole,
  LeaveRequest,
  Payroll,
  PayrollAdvance,
  PerformanceReview,
  ServiceOrder,
  ServiceSchedule,
  WorkSchedule,
} from "../../types";
import { safeFmt } from "../../lib/utils";
import {
  calculateObjectiveEmployeeKPIs,
  calculateVacationBalance,
  getEmployeeStatusMeta,
  normalizeEmployeeStatus,
} from "../../lib/hrManagement";
import { DEFAULT_HR_SETTINGS } from "../../constants/payrollRules";
import { PrivateFileLink } from "../PrivateFileLink";

interface EmployeeDetailViewProps {
  employee: Employee;
  employees?: Employee[];
  users?: AppUser[];
  departments?: Department[];
  jobRoles?: JobRole[];
  workSchedules?: WorkSchedule[];
  contracts?: EmployeeContract[];
  payrolls?: Payroll[];
  advances?: PayrollAdvance[];
  attendance?: Attendance[];
  leaveRequests?: LeaveRequest[];
  performanceReviews?: PerformanceReview[];
  trainings?: HRTraining[];
  disciplinaryRecords?: HRDisciplinaryRecord[];
  commissionEntries?: CommissionEntry[];
  orders?: ServiceOrder[];
  serviceSchedules?: ServiceSchedule[];
  hrSettings?: Partial<HRSettings>;
  onBack: () => void;
  onEdit: (id: string) => void;
  onGeneratePayroll?: (id: string) => void;
  onPreviewPayroll?: (payroll: Payroll) => void;
  onDownloadPayrollPDF?: (payroll: Payroll) => void;
  onOpenAttendance?: (id: string) => void;
  onOpenOccupationalHealth?: () => void;
  onOpenHRSubTab?: (subTab: string) => void;
  onUpdateStatus?: (id: string, updates: Partial<Employee>) => Promise<void>;
}

type DetailTab = "resumo" | "contratos" | "assiduidade" | "financeiro" | "desenvolvimento";

export const EmployeeDetailView: React.FC<EmployeeDetailViewProps> = ({
  employee,
  employees = [],
  users = [],
  departments = [],
  jobRoles = [],
  workSchedules = [],
  contracts = [],
  payrolls = [],
  advances = [],
  attendance = [],
  leaveRequests = [],
  performanceReviews = [],
  trainings = [],
  disciplinaryRecords = [],
  commissionEntries = [],
  orders = [],
  serviceSchedules = [],
  hrSettings = DEFAULT_HR_SETTINGS,
  onBack,
  onEdit,
  onGeneratePayroll,
  onPreviewPayroll,
  onDownloadPayrollPDF,
  onOpenAttendance,
  onOpenOccupationalHealth,
  onOpenHRSubTab,
  onUpdateStatus,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>("resumo");
  const [showSensitiveSalary, setShowSensitiveSalary] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const statusMeta = getEmployeeStatusMeta(employee.status);
  const badgeVariant =
    statusMeta.badgeVariant === "danger" ? "error" : statusMeta.badgeVariant;

  const linkedUser = useMemo(
    () =>
      users.find(
        (u) =>
          (employee.userId && u.uid === employee.userId) ||
          (employee.email &&
            u.email?.toLowerCase() === employee.email.toLowerCase()),
      ),
    [users, employee],
  );

  const departmentObj = useMemo(
    () =>
      departments.find(
        (d) =>
          d.id === employee.departmentId ||
          (employee.department &&
            d.name.toLowerCase() === employee.department.toLowerCase()),
      ),
    [departments, employee],
  );

  const jobRoleObj = useMemo(
    () =>
      jobRoles.find(
        (r) =>
          r.id === employee.jobRoleId ||
          (employee.function &&
            r.title.toLowerCase() === employee.function.toLowerCase()),
      ),
    [jobRoles, employee],
  );

  const workScheduleObj = useMemo(
    () =>
      workSchedules.find((w) => w.id === employee.workScheduleId) ||
      workSchedules.find((w) => w.isDefault),
    [workSchedules, employee],
  );

  const supervisorObj = useMemo(
    () => employees.find((e) => e.id === employee.supervisorId),
    [employees, employee],
  );

  const empIds = useMemo(
    () => new Set([employee.id, employee.userId].filter(Boolean) as string[]),
    [employee],
  );

  const kpis = useMemo(
    () =>
      calculateObjectiveEmployeeKPIs({
        employee,
        orders,
        serviceSchedules,
        attendance,
        performanceReviews,
        trainings,
        disciplinaryRecords,
        commissionEntries,
      }),
    [
      employee,
      orders,
      serviceSchedules,
      attendance,
      performanceReviews,
      trainings,
      disciplinaryRecords,
      commissionEntries,
    ],
  );

  const vacationBalance = useMemo(
    () =>
      calculateVacationBalance(
        employee,
        leaveRequests,
        new Date().getFullYear(),
        hrSettings,
      ),
    [employee, leaveRequests, hrSettings],
  );

  const empPayrolls = useMemo(
    () =>
      payrolls
        .filter((p) => empIds.has(p.employeeId))
        .sort((a, b) => (b.month || "").localeCompare(a.month || "")),
    [payrolls, empIds],
  );

  const empAdvances = useMemo(
    () =>
      advances
        .filter((a) => empIds.has(a.employeeId))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
    [advances, empIds],
  );

  const empContracts = useMemo(
    () =>
      contracts
        .filter((c) => empIds.has(c.employeeId))
        .sort((a, b) => (b.startDate || "").localeCompare(a.startDate || "")),
    [contracts, empIds],
  );

  const empAttendance = useMemo(
    () =>
      attendance
        .filter((a) => empIds.has(a.employeeId))
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
        .slice(0, 30),
    [attendance, empIds],
  );

  const empLeaves = useMemo(
    () =>
      leaveRequests
        .filter((l) => empIds.has(l.employeeId))
        .sort((a, b) => (b.startDate || "").localeCompare(a.startDate || "")),
    [leaveRequests, empIds],
  );

  const empReviews = useMemo(
    () =>
      performanceReviews
        .filter((r) => empIds.has(r.employeeId))
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [performanceReviews, empIds],
  );

  const empTrainings = useMemo(
    () =>
      trainings
        .filter((t) => empIds.has(t.employeeId))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
    [trainings, empIds],
  );

  const empDisciplinary = useMemo(
    () =>
      disciplinaryRecords
        .filter((d) => empIds.has(d.employeeId))
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [disciplinaryRecords, empIds],
  );

  const empCommissions = useMemo(
    () =>
      commissionEntries
        .filter(
          (c) =>
            empIds.has(c.technicianId) ||
            c.technicianName?.trim().toLowerCase() ===
              employee.name.trim().toLowerCase(),
        )
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
    [commissionEntries, empIds, employee.name],
  );

  const totalCompensation =
    (Number(employee.baseSalary) || 0) +
    (Number(employee.foodSubsidy) || 0) +
    (Number(employee.transportSubsidy) || 0) +
    (Number(employee.housingSubsidy) || 0) +
    (Number(employee.otherSubsidies ?? employee.allowances) || 0);

  const handleQuickStatusChange = async (newStatus: Employee["status"]) => {
    if (!onUpdateStatus) return;
    setUpdatingStatus(true);
    try {
      const normalized = normalizeEmployeeStatus(newStatus);
      const event = {
        date: new Date().toISOString(),
        type:
          normalized === "desligado"
            ? ("desligamento" as const)
            : normalized === "suspenso"
              ? ("suspensao" as const)
              : ("outro" as const),
        title: `Alteração de estado para ${getEmployeeStatusMeta(newStatus).label}`,
        details: `Atualizado no Dossiê 360° do Colaborador`,
      };
      await onUpdateStatus(employee.id, {
        status: newStatus,
        ...(normalized === "desligado" && !employee.terminationDate
          ? { terminationDate: new Date().toISOString().slice(0, 10) }
          : {}),
        employmentHistory: [...(employee.employmentHistory || []), event],
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12 animate-in fade-in duration-300">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60 rounded-2xl p-5 shadow-sm">
        <div className="flex items-start sm:items-center gap-4">
          <button
            onClick={onBack}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/60 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shrink-0"
            title="Voltar ao módulo de RH"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 overflow-hidden flex items-center justify-center shrink-0">
            {employee.photoUrl ? (
              <img
                src={employee.photoUrl}
                alt={employee.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xl font-black text-brand-500">
                {employee.name
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")
                  .toUpperCase()}
              </span>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                {employee.name}
              </h1>
              <Badge variant={badgeVariant}>{statusMeta.label}</Badge>
              {linkedUser && (
                <Badge variant="info">
                  <BadgeCheck size={11} /> Conta: {linkedUser.role}
                </Badge>
              )}
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Briefcase size={13} className="text-brand-500" />
                {jobRoleObj?.title || employee.function || employee.role}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 size={13} className="text-slate-400" />
                {departmentObj?.name || employee.department || "Geral"}
              </span>
              {employee.admissionDate && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar size={13} className="text-slate-400" />
                  Admissão: {employee.admissionDate}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onUpdateStatus && (
            <select
              value={statusMeta.normalized}
              disabled={updatingStatus}
              onChange={(e) => handleQuickStatusChange(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none"
              title="Alterar estado laboral"
            >
              <option value="activo">Estado: Ativo</option>
              <option value="ferias">Estado: Em Férias</option>
              <option value="licenca">Estado: Em Licença</option>
              <option value="suspenso">Estado: Suspenso</option>
              <option value="desligado">Estado: Desligado</option>
            </select>
          )}
          {onOpenAttendance && (
            <button
              onClick={() => onOpenAttendance(employee.id)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900/60 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <Clock size={14} /> Assiduidade
            </button>
          )}
          {onGeneratePayroll && (
            <button
              onClick={() => onGeneratePayroll(employee.id)}
              disabled={employee.status === "desligado" || employee.status === "suspenso"}
              title={
                employee.status === "desligado" || employee.status === "suspenso"
                  ? "Não é possível processar folha para colaborador desligado ou suspenso"
                  : "Processar folha salarial"
              }
              className="px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Wallet size={14} /> Processar Folha
            </button>
          )}
          <button
            onClick={() => onEdit(employee.id)}
            className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Edit3 size={14} /> Editar Ficha
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Pacote Salarial
            </span>
            <button
              onClick={() => setShowSensitiveSalary((v) => !v)}
              className="text-slate-400 hover:text-brand-500 transition-colors"
              title={showSensitiveSalary ? "Ocultar valores" : "Mostrar valores"}
            >
              {showSensitiveSalary ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {showSensitiveSalary
              ? `${safeFmt(totalCompensation)} Kz`
              : "•••••• Kz"}
          </p>
          <p className="text-[11px] font-bold text-slate-500 mt-0.5 tabular-nums">
            Base:{" "}
            {showSensitiveSalary
              ? `${safeFmt(employee.baseSalary || 0)} Kz`
              : "••••••"}
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Saldo de Férias ({vacationBalance.year})
          </span>
          <p className="text-lg font-black text-brand-500 mt-1.5 tabular-nums">
            {vacationBalance.remainingDays} dias úteis
          </p>
          <p className="text-[11px] font-bold text-slate-500 mt-0.5 tabular-nums">
            Gozados: {vacationBalance.usedDays} / {vacationBalance.annualEntitlementDays} dias
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Produção Técnica (OS)
          </span>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {kpis.osCompleted} / {kpis.osAssigned} OS
          </p>
          <p className="text-[11px] font-bold text-slate-500 mt-0.5 tabular-nums">
            1ª Visita: {kpis.firstTimeFixRatePct}% • Nota:{" "}
            {kpis.avgClientRating !== null ? `${kpis.avgClientRating}/5` : "S/D"}
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Assiduidade & Pontualidade
          </span>
          <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
            {kpis.attendanceRatePct !== null ? `${kpis.attendanceRatePct}%` : "Sem registos"}
          </p>
          <p className="text-[11px] font-bold text-slate-500 mt-0.5 tabular-nums">
            Presenças: {kpis.attendanceDaysPresent} • Atrasos: {kpis.attendanceDaysLate} • Faltas: {kpis.attendanceDaysAbsent}
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Comissões & Formação
          </span>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {safeFmt(kpis.approvedCommissionsTotal)} Kz
          </p>
          <p className="text-[11px] font-bold text-slate-500 mt-0.5 tabular-nums">
            Pendente: {safeFmt(kpis.pendingCommissionsTotal)} Kz • {kpis.totalTrainingHours}h form.
          </p>
        </Card>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-800/80 p-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 w-fit">
        {(
          [
            { id: "resumo", label: "Ficha & Histórico", icon: User },
            { id: "contratos", label: `Contratos (${empContracts.length})`, icon: FileText },
            { id: "assiduidade", label: `Assiduidade (${empAttendance.length})`, icon: Clock },
            { id: "financeiro", label: `Salários & Comissões (${empPayrolls.length})`, icon: CreditCard },
            { id: "desenvolvimento", label: "Férias, Desempenho & Disciplina", icon: Award },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                active
                  ? "bg-brand-500 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "resumo" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card title="Identificação & Contactos" className="lg:col-span-1">
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold">BI / Passaporte</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {employee.biNumber || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold">NIF</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {employee.nif || employee.biNumber || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold">Nº INSS</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {employee.inssNumber || "Por registar"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold flex items-center gap-1">
                  <Phone size={12} /> Telefone
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {employee.phone || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold flex items-center gap-1">
                  <Mail size={12} /> E-mail
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[190px]">
                  {employee.email || "-"}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold flex items-center gap-1 shrink-0">
                  <MapPin size={12} /> Morada
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-right">
                  {employee.address || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50">
                <span className="text-slate-400 font-bold">Banco / IBAN</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-right tabular-nums">
                  {employee.bankName ? `${employee.bankName} • ` : ""}
                  {employee.iban || employee.bankAccount || "Não definido"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-400 font-bold">Supervisor Direto</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {supervisorObj?.name || employee.supervisorName || "Direção / Sem supervisor"}
                </span>
              </div>
            </div>
          </Card>

          <div className="lg:col-span-2 space-y-6">
            <Card
              title="Enquadramento Contratual, Escala & Saúde Ocupacional"
              subtitle="Informação organizacional e documentos anexados"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mb-5">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                  <p className="text-[10px] font-black uppercase text-slate-400">
                    Vínculo & Validade
                  </p>
                  <p className="font-bold text-slate-800 dark:text-white mt-1 uppercase">
                    {employee.contractType || "Efetivo"}
                  </p>
                  <p className="text-slate-500 mt-0.5 tabular-nums">
                    Fim previsto:{" "}
                    {employee.contractExpirationDate || "Tempo Indeterminado"}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                  <p className="text-[10px] font-black uppercase text-slate-400">
                    Horário / Escala Atribuída
                  </p>
                  <p className="font-bold text-slate-800 dark:text-white mt-1">
                    {workScheduleObj?.name || "Horário Padrão (08:00 - 17:00)"}
                  </p>
                  <p className="text-slate-500 mt-0.5 tabular-nums">
                    {workScheduleObj
                      ? `${workScheduleObj.startTime} às ${workScheduleObj.endTime} • ${workScheduleObj.dailyHours}h/dia`
                      : "8h/dia • Tolerância 15 min"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {employee.biUrl && (
                  <PrivateFileLink
                    href={employee.biUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900/60 hover:bg-brand-500/10 hover:text-brand-500 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Download size={14} /> Cópia do BI
                  </PrivateFileLink>
                )}
                {employee.cvUrl && (
                  <PrivateFileLink
                    href={employee.cvUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900/60 hover:bg-brand-500/10 hover:text-brand-500 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Download size={14} /> Curriculum Vitae
                  </PrivateFileLink>
                )}
                {employee.contractUrl && (
                  <PrivateFileLink
                    href={employee.contractUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900/60 hover:bg-brand-500/10 hover:text-brand-500 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Download size={14} /> Contrato Assinado
                  </PrivateFileLink>
                )}
                {onOpenOccupationalHealth && (
                  <button
                    onClick={onOpenOccupationalHealth}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-500/20 transition-colors"
                  >
                    <HeartPulse size={14} /> Exames Médicos & SST
                  </button>
                )}
              </div>
            </Card>

            <Card
              title="Histórico Salarial & Eventos Laborais"
              subtitle="Rastreabilidade de alterações salariais, promoções e alterações de estado"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-[11px] font-black uppercase text-slate-400 mb-2 flex items-center gap-1.5">
                    <History size={13} /> Alterações Salariais
                  </h4>
                  {(employee.salaryHistory || []).length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-3">
                      Sem alterações salariais registadas após admissão.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {[...(employee.salaryHistory || [])]
                        .reverse()
                        .map((s, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/50 text-xs"
                          >
                            <div className="flex justify-between font-bold">
                              <span className="tabular-nums">
                                {safeFmt(s.previousBaseSalary)} →{" "}
                                {safeFmt(s.newBaseSalary)} Kz
                              </span>
                              <span className="text-slate-400 tabular-nums">
                                {s.date.slice(0, 10)}
                              </span>
                            </div>
                            {s.reason && (
                              <p className="text-slate-500 mt-1">{s.reason}</p>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-[11px] font-black uppercase text-slate-400 mb-2 flex items-center gap-1.5">
                    <Sparkles size={13} /> Eventos de Carreira
                  </h4>
                  {(employee.employmentHistory || []).length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-3">
                      Admissão em {employee.admissionDate || employee.createdAt.slice(0, 10)}.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {[...(employee.employmentHistory || [])]
                        .reverse()
                        .map((ev, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/50 text-xs"
                          >
                            <div className="flex justify-between font-bold">
                              <span className="text-slate-800 dark:text-slate-100">
                                {ev.title}
                              </span>
                              <span className="text-slate-400 tabular-nums">
                                {ev.date.slice(0, 10)}
                              </span>
                            </div>
                            {ev.details && (
                              <p className="text-slate-500 mt-1">{ev.details}</p>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "contratos" && (
        <Card
          title="Histórico de Contratos do Colaborador"
          subtitle="Registo de vínculos iniciais, renovações e termos"
          footer={
            onOpenHRSubTab ? (
              <button
                onClick={() => onOpenHRSubTab("contracts")}
                className="text-xs font-bold text-brand-500 hover:underline"
              >
                Gerir todos os contratos em RH →
              </button>
            ) : undefined
          }
        >
          {empContracts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              <p>
                Contrato base registado na ficha:{" "}
                <strong className="text-slate-700 dark:text-slate-200 uppercase">
                  {employee.contractType || "Efetivo"}
                </strong>{" "}
                ({employee.admissionDate || "-"} até{" "}
                {employee.contractExpirationDate || "Tempo Indeterminado"}).
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {empContracts.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black uppercase text-slate-800 dark:text-white">
                        {c.contractType}
                      </span>
                      <Badge
                        variant={
                          c.status === "vigente"
                            ? "success"
                            : c.status === "renovado"
                              ? "info"
                              : "warning"
                        }
                      >
                        {c.status}
                      </Badge>
                    </div>
                    <p className="text-slate-500 mt-1 tabular-nums">
                      Início: {c.startDate} • Fim: {c.endDate || "Indeterminado"} • Base:{" "}
                      {showSensitiveSalary ? `${safeFmt(c.baseSalary)} Kz` : "•••••• Kz"}
                    </p>
                    {c.notes && <p className="text-slate-400 mt-1">{c.notes}</p>}
                  </div>
                  {c.documentUrl && (
                    <PrivateFileLink
                      href={c.documentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold flex items-center gap-1.5 w-fit"
                    >
                      <Download size={13} /> PDF
                    </PrivateFileLink>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === "assiduidade" && (
        <Card
          title="Registos Recentes de Assiduidade & Campo (OS)"
          subtitle="Últimos 30 registos combinando sede e trabalho externo"
        >
          {empAttendance.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Nenhum registo diário encontrado para este colaborador.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                    <th className="py-2.5 pr-4">Data</th>
                    <th className="py-2.5 pr-4">Estado</th>
                    <th className="py-2.5 pr-4">Modo</th>
                    <th className="py-2.5 pr-4">Entrada / Saída</th>
                    <th className="py-2.5 pr-4">OS / Referência</th>
                    <th className="py-2.5">Observações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {empAttendance.map((att) => (
                    <tr key={att.id}>
                      <td className="py-2.5 pr-4 font-bold tabular-nums">{att.date}</td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            att.status === "present"
                              ? "success"
                              : att.status === "late"
                                ? "warning"
                                : "error"
                          }
                        >
                          {att.status === "present"
                            ? "Presente"
                            : att.status === "late"
                              ? "Atraso"
                              : att.status === "half_day"
                                ? "Meio Dia"
                                : "Falta"}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 uppercase font-bold text-slate-500">
                        {att.workMode || "sede"}
                      </td>
                      <td className="py-2.5 pr-4 tabular-nums">
                        {att.checkIn || "-"} → {att.checkOut || "-"}
                      </td>
                      <td className="py-2.5 pr-4 font-bold text-brand-500">
                        {att.osNumber || "-"}
                      </td>
                      <td className="py-2.5 text-slate-500">{att.notes || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === "financeiro" && (
        <div className="space-y-6">
          <Card
            title="Recibos de Vencimento"
            subtitle="Histórico salarial processado (OGE 2026 / INSS)"
          >
            {empPayrolls.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Ainda não existem folhas salariais processadas para este colaborador.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                      <th className="py-2.5 pr-4">Mês</th>
                      <th className="py-2.5 pr-4">Bruto</th>
                      <th className="py-2.5 pr-4">INSS (3%)</th>
                      <th className="py-2.5 pr-4">IRT</th>
                      <th className="py-2.5 pr-4">Líquido</th>
                      <th className="py-2.5 pr-4">Estado</th>
                      <th className="py-2.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {empPayrolls.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-black tabular-nums">{p.month}</td>
                        <td className="py-3 pr-4 tabular-nums">{safeFmt(p.grossSalary)} Kz</td>
                        <td className="py-3 pr-4 tabular-nums">{safeFmt(p.inssEmployee)} Kz</td>
                        <td className="py-3 pr-4 tabular-nums">{safeFmt(p.irt)} Kz</td>
                        <td className="py-3 pr-4 font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {safeFmt(p.netSalary)} Kz
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              p.status === "pago" || p.status === "paid"
                                ? "success"
                                : p.status === "aprovado"
                                  ? "info"
                                  : "warning"
                            }
                          >
                            {p.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right space-x-2">
                          {onPreviewPayroll && (
                            <button
                              onClick={() => onPreviewPayroll(p)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold hover:bg-brand-500/10 hover:text-brand-500"
                            >
                              Ver Recibo
                            </button>
                          )}
                          {onDownloadPayrollPDF && (
                            <button
                              onClick={() => onDownloadPayrollPDF(p)}
                              className="px-2.5 py-1.5 rounded-lg bg-brand-500/10 text-brand-500 font-bold hover:bg-brand-500/20"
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card title={`Adiantamentos Salariais (${empAdvances.length})`}>
              {empAdvances.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">Sem adiantamentos registados.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {empAdvances.map((adv) => (
                    <div
                      key={adv.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center"
                    >
                      <div>
                        <p className="font-bold tabular-nums">
                          {adv.month} • {safeFmt(adv.amount)} Kz
                        </p>
                        <p className="text-slate-500">{adv.reason || "Adiantamento salarial"}</p>
                      </div>
                      <Badge
                        variant={
                          adv.status === "descontado"
                            ? "success"
                            : adv.status === "aprovado"
                              ? "info"
                              : adv.status === "rejeitado"
                                ? "error"
                                : "warning"
                        }
                      >
                        {adv.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title={`Comissões de Serviço / OS (${empCommissions.length})`}>
              {empCommissions.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">Sem lançamentos de comissão.</p>
              ) : (
                <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
                  {empCommissions.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center"
                    >
                      <div>
                        <p className="font-bold">
                          OS {c.osNumber || "-"} •{" "}
                          <span className="tabular-nums">
                            {safeFmt(c.commissionAmount)} Kz
                          </span>
                        </p>
                        <p className="text-slate-500">
                          {c.period} • Base: {safeFmt(c.baseAmount)} Kz ({c.participationPercentage}%)
                        </p>
                      </div>
                      <Badge
                        variant={
                          c.status === "paid"
                            ? "success"
                            : c.status === "approved"
                              ? "info"
                              : "warning"
                        }
                      >
                        {c.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {activeTab === "desenvolvimento" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title={`Férias & Licenças (${empLeaves.length})`}>
            {empLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Sem pedidos de férias ou licenças.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {empLeaves.map((l) => (
                  <div
                    key={l.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center"
                  >
                    <div>
                      <p className="font-bold uppercase">{l.type}</p>
                      <p className="text-slate-500 tabular-nums">
                        {l.startDate} → {l.endDate}
                      </p>
                    </div>
                    <Badge
                      variant={
                        l.status === "approved"
                          ? "success"
                          : l.status === "rejected"
                            ? "error"
                            : "warning"
                      }
                    >
                      {l.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title={`Avaliações de Desempenho (${empReviews.length})`}>
            {empReviews.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Sem avaliações registadas.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {empReviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 space-y-1"
                  >
                    <div className="flex justify-between font-bold">
                      <span className="tabular-nums">{r.period || r.date}</span>
                      <Badge variant="info">{r.rating} / 5</Badge>
                    </div>
                    <p className="text-slate-500">{r.comments}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title={`Formações & Certificações (${empTrainings.length})`}>
            {empTrainings.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Sem formações registadas.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {empTrainings.map((t) => (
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
                        {t.hours}h • {t.provider || "Interna"} •{" "}
                        {t.expiryDate ? `Validade: ${t.expiryDate}` : "Sem validade"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        t.status === "concluida"
                          ? "success"
                          : t.status === "expirada"
                            ? "error"
                            : "warning"
                      }
                    >
                      {t.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title={`Disciplina, Ocorrências & Elogios (${empDisciplinary.length})`}>
            {empDisciplinary.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                Sem registos disciplinares ou ocorrências.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {empDisciplinary.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 space-y-1"
                  >
                    <div className="flex justify-between items-center font-bold">
                      <span className="flex items-center gap-1.5">
                        <ShieldAlert
                          size={13}
                          className={
                            d.type === "elogio" ? "text-emerald-500" : "text-amber-500"
                          }
                        />
                        {d.title}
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
                        {d.type.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="text-slate-500">{d.description}</p>
                    <p className="text-[10px] text-slate-400 tabular-nums">
                      Data: {d.date} •{" "}
                      {d.employeeAcknowledged
                        ? "Confirmado pelo colaborador"
                        : "Aguarda ciência"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
