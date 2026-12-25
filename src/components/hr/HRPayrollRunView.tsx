import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Coins,
  Download,
  Eye,
  FileText,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { collection, doc, writeBatch } from "firebase/firestore";
import * as XLSX from "../../lib/xlsxCompat";
import {
  syncAddDoc as addDoc,
  syncDeleteDoc as deleteDoc,
  syncUpdateDoc as updateDoc,
} from "../../lib/syncOperations";
import { db } from "../../firebase";
import { Card } from "../../ui/Card";
import { Badge } from "../../ui/Badge";
import {
  Attendance,
  CommissionEntry,
  CompanyInfo,
  Employee,
  HRSettings,
  Payroll,
  PayrollAdvance,
  PayrollStatus,
  ServiceOrder,
} from "../../types";
import { exportPayrollToExcel, safeFmt } from "../../lib/utils";
import {
  calculatePayrollDetailed,
  computeMonthlyFiscalSummary,
  gatherEmployeeMonthInputs,
} from "../../lib/payrollEngine";
import { isEmployeeActiveStatus } from "../../lib/hrManagement";
import { DEFAULT_HR_SETTINGS, IRT_2026_BRACKETS } from "../../constants/payrollRules";

interface HRPayrollRunViewProps {
  employees: Employee[];
  payrolls: Payroll[];
  attendance?: Attendance[];
  orders?: ServiceOrder[];
  commissionEntries?: CommissionEntry[];
  advances?: PayrollAdvance[];
  hrSettings?: Partial<HRSettings>;
  companyInfo?: CompanyInfo;
  currentUserName?: string;
  onGenerateIndividual?: (employeeId: string) => void;
  onPreviewPayroll?: (payroll: Payroll) => void;
  onDownloadPayrollPDF?: (payroll: Payroll) => void;
  showToast?: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
}

const STATUS_BADGE: Record<
  PayrollStatus,
  { label: string; variant: "warning" | "info" | "success" | "neutral" }
> = {
  rascunho: { label: "Rascunho", variant: "warning" },
  revisao: { label: "Em Revisão", variant: "neutral" },
  aprovado: { label: "Aprovado", variant: "info" },
  pago: { label: "Pago", variant: "success" },
  paid: { label: "Pago", variant: "success" },
};

export const HRPayrollRunView: React.FC<HRPayrollRunViewProps> = ({
  employees,
  payrolls,
  attendance = [],
  orders = [],
  commissionEntries = [],
  advances = [],
  hrSettings = DEFAULT_HR_SETTINGS,
  currentUserName,
  onGenerateIndividual,
  onPreviewPayroll,
  onDownloadPayrollPDF,
  showToast,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [processing, setProcessing] = useState(false);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advForm, setAdvForm] = useState({
    employeeId: "",
    month: new Date().toISOString().slice(0, 7),
    amount: "",
    reason: "",
  });

  const mergedSettings = useMemo(
    () => ({ ...DEFAULT_HR_SETTINGS, ...(hrSettings || {}) }),
    [hrSettings],
  );

  const monthPayrolls = useMemo(
    () => payrolls.filter((p) => p.month === selectedMonth),
    [payrolls, selectedMonth],
  );

  const monthAdvances = useMemo(
    () => advances.filter((a) => a.month === selectedMonth),
    [advances, selectedMonth],
  );

  const fiscalSummary = useMemo(
    () => computeMonthlyFiscalSummary(payrolls, selectedMonth),
    [payrolls, selectedMonth],
  );

  const pendingApprovedCommissionsCount = useMemo(
    () =>
      commissionEntries.filter(
        (c) =>
          c.period === selectedMonth &&
          c.status === "approved" &&
          !c.payrollId,
      ).length,
    [commissionEntries, selectedMonth],
  );

  const handleProcessMonthPayroll = async () => {
    if (processing) return;
    const activeEmployees = employees.filter((e) =>
      isEmployeeActiveStatus(e.status),
    );
    if (activeEmployees.length === 0) {
      showToast?.("Não existem colaboradores ativos para processar.", "warning");
      return;
    }

    setProcessing(true);
    try {
      let created = 0;
      let currentBatch = writeBatch(db);
      let opsInBatch = 0;
      const batches = [currentBatch];
      const pushOp = () => {
        opsInBatch += 1;
        if (opsInBatch >= 450) {
          currentBatch = writeBatch(db);
          batches.push(currentBatch);
          opsInBatch = 0;
        }
      };
      const nowIso = new Date().toISOString();

      for (const emp of activeEmployees) {
        const alreadyExists = monthPayrolls.some((p) => p.employeeId === emp.id);
        if (alreadyExists) continue;

        const completedOSs = orders.filter(
          (os) =>
            (os.technician === emp.name ||
              os.secondaryTechnician === emp.name) &&
            (os.status === "concluido" || os.status === "entrega") &&
            typeof os.createdAt === "string" &&
            os.createdAt.startsWith(selectedMonth),
        );
        const laborRevenue = completedOSs.reduce((acc, os) => {
          const partsCost = (os.partsUsed || []).reduce(
            (sum: number, p: any) => sum + (p.price || 0) * (p.quantity || 1),
            0,
          );
          const manualLabor = (os.priceCharged || os.total || 0) - partsCost;
          const share = os.technician && os.secondaryTechnician ? 0.5 : 1;
          return acc + Math.max(0, manualLabor * share);
        }, 0);
        const fallbackCommission = emp.commissionRate
          ? Math.round(laborRevenue * (emp.commissionRate / 100) * 100) / 100
          : 0;

        const gathered = gatherEmployeeMonthInputs({
          employee: emp,
          monthStr: selectedMonth,
          attendance,
          commissionEntries,
          advances,
          fallbackRevenue: laborRevenue,
          fallbackCommission,
        });

        const detailed = calculatePayrollDetailed(
          {
            employee: emp,
            revenueGenerated: gathered.revenueGenerated,
            absences: gathered.absences,
            isPunctual: gathered.isPunctual,
            isParticipative: gathered.isParticipative,
            reportQuality: 0,
            commissionAmount: gathered.commissionAmount,
            overtimeHours: gathered.overtimeHours,
            lateMinutes: gathered.lateMinutes,
            advanceDeduction: gathered.advanceDeduction,
            otherDiscounts: 0,
            otherBonuses: 0,
          },
          mergedSettings,
          IRT_2026_BRACKETS,
        );

        const payrollRef = doc(collection(db, "payrolls"));
        currentBatch.set(payrollRef, {
          month: selectedMonth,
          employeeId: emp.id,
          employeeUserId: emp.userId || "",
          employeeName: emp.name,
          employeeNif: emp.nif || emp.biNumber || "",
          employeeInssNumber: emp.inssNumber || "",
          employeeIban: emp.iban || emp.bankAccount || "",
          department: emp.department || "",
          jobTitle: emp.function || emp.role || "",
          baseSalary: emp.baseSalary || 0,
          foodSubsidy: emp.foodSubsidy || 0,
          transportSubsidy: emp.transportSubsidy || 0,
          housingSubsidy: emp.housingSubsidy || 0,
          otherSubsidies: emp.otherSubsidies ?? emp.allowances ?? 0,
          revenueGenerated: gathered.revenueGenerated,
          absences: gathered.absences,
          lateMinutes: gathered.lateMinutes,
          overtimeHours: gathered.overtimeHours,
          overtimeAmount: detailed.breakdown.overtimeAmount,
          isPunctual: gathered.isPunctual,
          isParticipative: gathered.isParticipative,
          reportQuality: 0,
          bonusPercentage: detailed.bonusPercentage,
          grossSalary: detailed.grossSalary,
          commissionAmount: gathered.commissionAmount,
          commissionEntryIds: gathered.commissionEntryIds,
          inssEmployee: detailed.inssEmployee,
          taxableSalary: detailed.taxableSalary,
          irt: detailed.irt,
          netSalary: detailed.netSalary,
          carryOverDebt: detailed.carryOverDebt || 0,
          inssEmployer: detailed.inssEmployer,
          absenceDeduction: detailed.absenceDeduction,
          lateDeduction: detailed.breakdown.lateDeduction,
          advanceDeduction: detailed.breakdown.advanceDeduction,
          advanceIds: gathered.advanceIds,
          otherDiscounts: detailed.otherDiscounts,
          calculationBreakdown: detailed.breakdown,
          status: "rascunho",
          createdAt: nowIso,
        });
        pushOp();

        // Link commission entries and advances to this payroll draft
        for (const cid of gathered.commissionEntryIds) {
          currentBatch.update(doc(db, "commission_entries", cid), {
            payrollId: payrollRef.id,
          });
          pushOp();
        }
        for (const aid of gathered.advanceIds) {
          currentBatch.update(doc(db, "payroll_advances", aid), {
            payrollId: payrollRef.id,
          });
          pushOp();
        }

        created += 1;
      }

      if (created > 0) {
        for (const b of batches) {
          await b.commit();
        }
        showToast?.(
          `${created} folha(s) gerada(s) em Rascunho para ${selectedMonth}.`,
          "success",
        );
      } else {
        showToast?.(
          `Todos os colaboradores ativos já têm folha em ${selectedMonth}.`,
          "info",
        );
      }
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao processar folha mensal.", "error");
    } finally {
      setProcessing(false);
    }
  };

  const handleUpdatePayrollStatus = async (
    payroll: Payroll,
    nextStatus: PayrollStatus,
  ) => {
    try {
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, "payrolls", payroll.id), {
        status: nextStatus,
        ...(nextStatus === "aprovado"
          ? { approvedBy: currentUserName || "RH/Admin", approvedAt: nowIso }
          : {}),
        ...(nextStatus === "pago"
          ? { paidAt: nowIso, paymentDate: nowIso.slice(0, 10) }
          : {}),
      });

      if (nextStatus === "pago") {
        // Mark linked commission entries as paid & advances as descontado (surfacing partial failures)
        const syncErrors: string[] = [];
        if (Array.isArray(payroll.commissionEntryIds)) {
          for (const cid of payroll.commissionEntryIds) {
            try {
              await updateDoc(doc(db, "commission_entries", cid), {
                status: "paid",
                paidAt: nowIso,
              });
            } catch (e: any) {
              syncErrors.push(`comissão ${cid}: ${e?.message || "falhou"}`);
            }
          }
        }
        const linkedAdvances = advances.filter(
          (a) => a.payrollId === payroll.id && a.status === "aprovado",
        );
        for (const adv of linkedAdvances) {
          try {
            await updateDoc(doc(db, "payroll_advances", adv.id), {
              status: "descontado",
              updatedAt: nowIso,
            });
          } catch (e: any) {
            syncErrors.push(`adiantamento ${adv.id}: ${e?.message || "falhou"}`);
          }
        }
        if (syncErrors.length > 0) {
          showToast?.(
            `Folha paga, mas houve erro ao atualizar registos associados: ${syncErrors.join("; ")}`,
            "warning",
          );
        }
      }

      showToast?.(
        `Folha de ${payroll.employeeName} atualizada para "${nextStatus}".`,
        "success",
      );
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao atualizar estado da folha.", "error");
    }
  };

  const handleDeletePayroll = async (p: Payroll) => {
    if (p.status === "pago" || p.status === "paid") {
      showToast?.(
        "Folhas marcadas como Pagas não podem ser apagadas diretamente.",
        "error",
      );
      return;
    }
    try {
      const cleanupBatch = writeBatch(db);
      cleanupBatch.delete(doc(db, "payrolls", p.id));
      if (Array.isArray(p.commissionEntryIds)) {
        for (const cid of p.commissionEntryIds) {
          cleanupBatch.update(doc(db, "commission_entries", cid), { payrollId: null });
        }
      }
      const linkedAdvs = advances.filter((a) => a.payrollId === p.id);
      for (const adv of linkedAdvs) {
        cleanupBatch.update(doc(db, "payroll_advances", adv.id), { payrollId: null });
      }
      await cleanupBatch.commit();
      showToast?.(`Recibo de ${p.employeeName} removido e vínculos libertados.`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao remover recibo.", "error");
    }
  };

  const handleExportINSSAndIRTMap = () => {
    const rows = monthPayrolls.map((p) => {
      const emp = employees.find((e) => e.id === p.employeeId);
      return {
        Mes: p.month,
        Colaborador: p.employeeName,
        NIF: p.employeeNif || emp?.nif || emp?.biNumber || "-",
        N_INSS: p.employeeInssNumber || emp?.inssNumber || "-",
        IBAN: p.employeeIban || emp?.iban || "-",
        Salario_Base: p.baseSalary,
        Subsidios_Isentos:
          (p.calculationBreakdown?.foodSubsidyExempt || 0) +
          (p.calculationBreakdown?.transportSubsidyExempt || 0),
        Horas_Extras: p.overtimeAmount || 0,
        Comissoes: p.commissionAmount || 0,
        Bruto: p.grossSalary,
        Base_INSS: p.calculationBreakdown?.inssBase ?? p.grossSalary,
        INSS_Trabalhador_3pct: p.inssEmployee,
        INSS_Patronal_8pct: p.inssEmployer,
        Total_INSS_11pct: p.inssEmployee + p.inssEmployer,
        Materia_Coletavel_IRT: p.taxableSalary,
        IRT_Retido: p.irt,
        Adiantamentos_Descontados: p.advanceDeduction || 0,
        Faltas_Atrasos: (p.absenceDeduction || 0) + (p.lateDeduction || 0),
        Liquido_a_Pagar: p.netSalary,
        Estado: p.status,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `INSS_IRT_${selectedMonth}`);
    XLSX.writeFile(wb, `Mapa_INSS_IRT_${selectedMonth}.xlsx`);
  };

  const handleSaveAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === advForm.employeeId);
    const amount = Number(advForm.amount) || 0;
    if (!emp || amount <= 0) {
      showToast?.("Selecione o colaborador e um valor válido.", "error");
      return;
    }
    try {
      await addDoc(collection(db, "payroll_advances"), {
        employeeId: emp.id,
        employeeName: emp.name,
        month: advForm.month,
        amount,
        reason: advForm.reason.trim() || "Adiantamento salarial",
        status: "aprovado",
        approvedBy: currentUserName || "RH/Admin",
        createdAt: new Date().toISOString(),
      });
      showToast?.(
        `Adiantamento de ${safeFmt(amount)} Kz registado para ${emp.name}.`,
        "success",
      );
      setShowAdvanceModal(false);
      setAdvForm({
        employeeId: "",
        month: selectedMonth,
        amount: "",
        reason: "",
      });
    } catch (err: any) {
      showToast?.(err?.message || "Erro ao registar adiantamento.", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
            Processamento Salarial (Angola — IRT Lei 14/25 & INSS 3% / 8%)
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Integra salário base, subsídios, horas extras, comissões aprovadas de OS, faltas e adiantamentos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none tabular-nums"
          />
          <button
            onClick={() => setShowAdvanceModal(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-500/20"
          >
            <Coins size={14} /> Novo Adiantamento
          </button>
          <button
            onClick={handleExportINSSAndIRTMap}
            disabled={monthPayrolls.length === 0}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200 disabled:opacity-40"
          >
            <Download size={14} /> Mapa INSS & IRT
          </button>
          <button
            onClick={() => exportPayrollToExcel(monthPayrolls)}
            disabled={monthPayrolls.length === 0}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-600 disabled:opacity-40"
          >
            <Download size={14} /> Excel Folha
          </button>
          <button
            onClick={handleProcessMonthPayroll}
            disabled={processing}
            className="px-4 py-2 rounded-xl bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-brand-600 disabled:opacity-50 shadow-sm"
          >
            <BrainCircuit size={14} />{" "}
            {processing ? "A Processar..." : `Gerar Folha (${selectedMonth})`}
          </button>
        </div>
      </div>

      {/* Fiscal Disclaimer */}
      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <div className="flex-1">
          <strong>Parâmetros Fiscais Configuráveis:</strong>{" "}
          {mergedSettings.fiscalDisclaimerNote}
          {pendingApprovedCommissionsCount > 0 && (
            <span className="ml-2 font-black text-brand-600 dark:text-brand-400">
              • {pendingApprovedCommissionsCount} comissão(ões) aprovada(s) pronta(s) para incluir na folha de {selectedMonth}.
            </span>
          )}
        </div>
      </div>

      {/* Monthly KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Folhas ({selectedMonth})</p>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {fiscalSummary.count}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Total Bruto</p>
          <p className="text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {safeFmt(fiscalSummary.totalGross)} Kz
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">INSS Retido (3%)</p>
          <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {safeFmt(fiscalSummary.totalInssEmployee)} Kz
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">INSS Patronal (8%)</p>
          <p className="text-lg font-black text-slate-700 dark:text-slate-300 mt-1 tabular-nums">
            {safeFmt(fiscalSummary.totalInssEmployer)} Kz
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">IRT Retido (AGT)</p>
          <p className="text-lg font-black text-red-600 dark:text-red-400 mt-1 tabular-nums">
            {safeFmt(fiscalSummary.totalIrt)} Kz
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-black uppercase text-slate-400">Líquido a Pagar</p>
          <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {safeFmt(fiscalSummary.totalNet)} Kz
          </p>
        </Card>
      </div>

      {/* Payroll List */}
      <Card
        title={`Recibos & Processamentos — ${selectedMonth}`}
        subtitle="Fluxo: Rascunho → Aprovado → Pago (liquidação sincronizada com comissões e adiantamentos)"
      >
        {monthPayrolls.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 space-y-2">
            <Wallet size={28} className="mx-auto text-slate-300" />
            <p>Nenhuma folha processada para {selectedMonth}.</p>
            <p>Clique em "Gerar Folha ({selectedMonth})" para calcular automaticamente para todos os colaboradores ativos.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700/60 text-slate-400 uppercase text-[10px] font-black">
                  <th className="py-2.5 pr-4">Colaborador</th>
                  <th className="py-2.5 pr-4">Base + Subs.</th>
                  <th className="py-2.5 pr-4">Comissões / Extra</th>
                  <th className="py-2.5 pr-4">Bruto</th>
                  <th className="py-2.5 pr-4">INSS 3% / IRT</th>
                  <th className="py-2.5 pr-4">Descontos / Adiant.</th>
                  <th className="py-2.5 pr-4">Líquido</th>
                  <th className="py-2.5 pr-4">Estado</th>
                  <th className="py-2.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthPayrolls.map((p) => {
                  const st = STATUS_BADGE[p.status] || {
                    label: p.status,
                    variant: "neutral" as const,
                  };
                  const subsidies =
                    (p.foodSubsidy || 0) +
                    (p.transportSubsidy || 0) +
                    (p.housingSubsidy || 0) +
                    (p.otherSubsidies || 0);
                  const variablePay =
                    (p.commissionAmount || 0) + (p.overtimeAmount || 0);
                  const extraDiscounts =
                    (p.absenceDeduction || 0) +
                    (p.lateDeduction || 0) +
                    (p.advanceDeduction || 0) +
                    (p.otherDiscounts || 0);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                    >
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {p.employeeName}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {p.jobTitle || p.department || p.month}
                        </p>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        <p className="font-bold">{safeFmt(p.baseSalary)} Kz</p>
                        <p className="text-[10px] text-slate-400">
                          +{safeFmt(subsidies)} subs.
                        </p>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
                        <span className="font-bold text-brand-500">
                          +{safeFmt(variablePay)} Kz
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-bold tabular-nums">
                        {safeFmt(p.grossSalary)} Kz
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-red-500">
                        <p>INSS: {safeFmt(p.inssEmployee)}</p>
                        <p>IRT: {safeFmt(p.irt)}</p>
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-amber-600">
                        {safeFmt(extraDiscounts)} Kz
                      </td>
                      <td className="py-3 pr-4 font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {safeFmt(p.netSalary)} Kz
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="py-3 text-right space-x-1 whitespace-nowrap">
                        {p.status !== "aprovado" &&
                          p.status !== "pago" &&
                          p.status !== "paid" && (
                            <button
                              onClick={() => handleUpdatePayrollStatus(p, "aprovado")}
                              className="px-2 py-1 rounded-lg bg-brand-500/10 text-brand-500 font-bold hover:bg-brand-500/20"
                              title="Aprovar folha"
                            >
                              Aprovar
                            </button>
                          )}
                        {p.status === "aprovado" && (
                          <button
                            onClick={() => handleUpdatePayrollStatus(p, "pago")}
                            className="px-2 py-1 rounded-lg bg-emerald-500 text-white font-bold hover:bg-emerald-600"
                            title="Confirmar pagamento"
                          >
                            Marcar Pago
                          </button>
                        )}
                        {onPreviewPayroll && (
                          <button
                            onClick={() => onPreviewPayroll(p)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-brand-500 inline-flex"
                            title="Pré-visualizar recibo"
                          >
                            <Eye size={13} />
                          </button>
                        )}
                        {onDownloadPayrollPDF && (
                          <button
                            onClick={() => onDownloadPayrollPDF(p)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-500 inline-flex"
                            title="Baixar PDF"
                          >
                            <FileText size={13} />
                          </button>
                        )}
                        {p.status !== "pago" && p.status !== "paid" && (
                          <button
                            onClick={() => handleDeletePayroll(p)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-red-500 inline-flex"
                            title="Remover rascunho"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Advances Table */}
      <Card
        title={`Adiantamentos Salariais (${selectedMonth})`}
        subtitle="Valores aprovados são deduzidos automaticamente no processamento salarial do mês"
      >
        {monthAdvances.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            Sem adiantamentos registados para {selectedMonth}.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {monthAdvances.map((adv) => (
              <div
                key={adv.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {adv.employeeName}
                  </p>
                  <p className="text-slate-500 tabular-nums">
                    {safeFmt(adv.amount)} Kz • {adv.reason || "Adiantamento"}
                  </p>
                </div>
                <Badge
                  variant={
                    adv.status === "descontado"
                      ? "success"
                      : adv.status === "aprovado"
                        ? "info"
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

      {/* New Advance Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-slate-900 dark:text-white">
                Registar Adiantamento Salarial
              </h3>
              <button
                onClick={() => setShowAdvanceModal(false)}
                className="text-slate-400"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveAdvance} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Colaborador *
                </label>
                <select
                  required
                  value={advForm.employeeId}
                  onChange={(e) =>
                    setAdvForm((p) => ({ ...p, employeeId: e.target.value }))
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Mês Desconto *
                  </label>
                  <input
                    type="month"
                    required
                    value={advForm.month}
                    onChange={(e) =>
                      setAdvForm((p) => ({ ...p, month: e.target.value }))
                    }
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase text-[10px]">
                    Valor (Kz) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={advForm.amount}
                    onChange={(e) =>
                      setAdvForm((p) => ({ ...p, amount: e.target.value }))
                    }
                    placeholder="50000"
                    className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Motivo / Observação
                </label>
                <input
                  value={advForm.reason}
                  onChange={(e) =>
                    setAdvForm((p) => ({ ...p, reason: e.target.value }))
                  }
                  placeholder="Ex: Adiantamento de emergência"
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-500 text-white font-bold hover:bg-brand-600"
                >
                  Registar Adiantamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
