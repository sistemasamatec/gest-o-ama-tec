import React from "react";
import { safeFmt } from "../lib/utils";
import { motion } from "motion/react";
import { FileText, X, Trash2 } from "lucide-react";
import { Payroll } from "../types";
import { OFFICIAL_COMPANY_INFO, getCompanyPhoneDisplay } from "../config/company";

export function PayrollPreviewModal({
  payroll,
  onClose,
  onPrint,
  onDelete,
  darkMode,
}: {
  payroll: Payroll;
  onClose: () => void;
  onPrint: (p: Payroll) => void;
  onDelete?: (id: string) => void;
  darkMode: boolean;
}) {
  const [showBreakdown, setShowBreakdown] = React.useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className={`relative w-full max-w-2xl max-h-[90vh] overflow-y-auto p-8 rounded-3xl shadow-2xl border transition-colors duration-300 ${darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}
      >
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-gradient rounded-xl flex items-center justify-center text-white">
              <FileText size={20} />
            </div>
            <div>
              <h2
                className={`text-xl font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}
              >
                Pré-visualização de Recibo
              </h2>
              <p className="text-[10px] font-bold text-brand-accent uppercase">
                Folha de Salário • {payroll.month} • Estado: {payroll.status || "rascunho"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div
          className={`p-8 rounded-2xl border-2 border-dashed ${darkMode ? "bg-slate-900/50 border-slate-700" : "bg-slate-50 border-slate-200"} space-y-6`}
        >
          <div className="flex justify-between items-start border-b pb-6">
            <div className="flex items-start gap-3">
              <img
                src={(OFFICIAL_COMPANY_INFO.logoUrl && !OFFICIAL_COMPANY_INFO.logoUrl.includes("amatec_logo.jpg")) ? OFFICIAL_COMPANY_INFO.logoUrl : "/amatec-logo.png"}
                alt="Ama Tec"
                className="w-14 h-14 object-contain rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm shrink-0 bg-white"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/logo.svg";
                }}
              />
              <div>
                <h3 className="text-sm font-black text-brand-primary dark:text-brand-accent uppercase">
                  {OFFICIAL_COMPANY_INFO.name}
                </h3>
                <p className="text-[10px] font-bold text-slate-400">
                  {OFFICIAL_COMPANY_INFO.brandName} — Serviços & Comércio Geral
                </p>
                <div className="text-[10px] text-slate-500 space-y-0.5 mt-1">
                  <p><span className="font-semibold">NIF:</span> {OFFICIAL_COMPANY_INFO.nif}</p>
                  <p><span className="font-semibold">Tel:</span> {getCompanyPhoneDisplay(OFFICIAL_COMPANY_INFO)}</p>
                  <p><span className="font-semibold">Email:</span> {OFFICIAL_COMPANY_INFO.email} | <span className="font-semibold">Web:</span> {OFFICIAL_COMPANY_INFO.website}</p>
                  <p className="max-w-xs leading-relaxed"><span className="font-semibold">Endereço:</span> {OFFICIAL_COMPANY_INFO.address}</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold text-slate-400 uppercase">
                Recibo Nº
              </p>
              <p className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                {(payroll.id || "preview").substring(0, 8).toUpperCase()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">
                Funcionário
              </p>
              <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                {payroll.employeeName}
              </p>
              {(payroll.employeeNif || payroll.employeeInssNumber) && (
                <p className="text-[10px] text-slate-500 tabular-nums">
                  NIF: {payroll.employeeNif || "-"} • INSS: {payroll.employeeInssNumber || "-"}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">
                Mês de Referência
              </p>
              <p className="text-sm font-black text-slate-700 dark:text-slate-200 tabular-nums">
                {payroll.month}
              </p>
              {payroll.jobTitle && (
                <p className="text-[10px] text-slate-500">{payroll.jobTitle}</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase border-b pb-2">
              <span>Descrição</span>
              <div className="flex gap-12">
                <span>Vencimentos</span>
                <span>Descontos</span>
              </div>
            </div>

            <div className="space-y-2 tabular-nums">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  Salário Base
                </span>
                <div className="flex gap-12">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Kz {safeFmt(payroll.baseSalary)}
                  </span>
                  <span className="w-16 text-right">---</span>
                </div>
              </div>
              {(payroll.foodSubsidy || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Subsídio Alimentação
                  </span>
                  <div className="flex gap-12">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Kz {safeFmt(payroll.foodSubsidy)}
                    </span>
                    <span className="w-16 text-right">---</span>
                  </div>
                </div>
              )}
              {(payroll.transportSubsidy || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Subsídio Transporte
                  </span>
                  <div className="flex gap-12">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Kz {safeFmt(payroll.transportSubsidy)}
                    </span>
                    <span className="w-16 text-right">---</span>
                  </div>
                </div>
              )}
              {(payroll.otherSubsidies || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Outros Subsídios
                  </span>
                  <div className="flex gap-12">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Kz {safeFmt(payroll.otherSubsidies)}
                    </span>
                    <span className="w-16 text-right">---</span>
                  </div>
                </div>
              )}
              {(payroll.overtimeAmount || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Horas Extras ({payroll.overtimeHours || 0}h)
                  </span>
                  <div className="flex gap-12">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Kz {safeFmt(payroll.overtimeAmount)}
                    </span>
                    <span className="w-16 text-right">---</span>
                  </div>
                </div>
              )}
              {(payroll.commissionAmount || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Comissão OS
                  </span>
                  <div className="flex gap-12">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Kz {safeFmt(payroll.commissionAmount)}
                    </span>
                    <span className="w-16 text-right">---</span>
                  </div>
                </div>
              )}
              {payroll.grossSalary -
                (payroll.baseSalary || 0) -
                (payroll.foodSubsidy || 0) -
                (payroll.transportSubsidy || 0) -
                (payroll.otherSubsidies || 0) -
                (payroll.overtimeAmount || 0) -
                (payroll.commissionAmount || 0) >
                1 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Bónus de Performance
                  </span>
                  <div className="flex gap-12">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Kz{" "}
                      {safeFmt(
                        payroll.grossSalary -
                        (payroll.baseSalary || 0) -
                        (payroll.foodSubsidy || 0) -
                        (payroll.transportSubsidy || 0) -
                        (payroll.otherSubsidies || 0) -
                        (payroll.overtimeAmount || 0) -
                        (payroll.commissionAmount || 0)
                      )}
                    </span>
                    <span className="w-16 text-right">---</span>
                  </div>
                </div>
              )}
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  INSS (3%)
                </span>
                <div className="flex gap-12">
                  <span className="w-24 text-right">---</span>
                  <span className="font-bold text-red-500">
                    Kz {safeFmt(payroll.inssEmployee)}
                  </span>
                </div>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">IRT (OGE 2026)</span>
                <div className="flex gap-12">
                  <span className="w-24 text-right">---</span>
                  <span className="font-bold text-red-500">
                    Kz {safeFmt(payroll.irt)}
                  </span>
                </div>
              </div>
              {(payroll.absenceDeduction || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Dedução por Faltas ({payroll.absences} {payroll.absences === 1 ? 'dia' : 'dias'})
                  </span>
                  <div className="flex gap-12">
                    <span className="w-24 text-right">---</span>
                    <span className="font-bold text-red-500">
                      Kz {safeFmt(payroll.absenceDeduction)}
                    </span>
                  </div>
                </div>
              )}
              {(payroll.lateDeduction || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Desconto por Atrasos ({payroll.lateMinutes || 0} min)
                  </span>
                  <div className="flex gap-12">
                    <span className="w-24 text-right">---</span>
                    <span className="font-bold text-red-500">
                      Kz {safeFmt(payroll.lateDeduction)}
                    </span>
                  </div>
                </div>
              )}
              {(payroll.advanceDeduction || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Adiantamentos Salariais
                  </span>
                  <div className="flex gap-12">
                    <span className="w-24 text-right">---</span>
                    <span className="font-bold text-red-500">
                      Kz {safeFmt(payroll.advanceDeduction)}
                    </span>
                  </div>
                </div>
              )}
              {(payroll.otherDiscounts || 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Outros Descontos
                  </span>
                  <div className="flex gap-12">
                    <span className="w-24 text-right">---</span>
                    <span className="font-bold text-red-500">
                      Kz {safeFmt(payroll.otherDiscounts)}
                    </span>
                  </div>
                </div>
              )}
              {(payroll.inssEmployer || 0) > 0 && (
                <div className="flex justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 italic">
                    INSS Patronal (8% - Ref. Empresa)
                  </span>
                  <div className="flex gap-12 text-slate-500 dark:text-slate-400 italic">
                    <span>Kz {safeFmt(payroll.inssEmployer)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {payroll.calculationBreakdown && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowBreakdown((v) => !v)}
                className="text-[11px] font-bold text-brand-accent hover:underline"
              >
                {showBreakdown ? "Ocultar memória de cálculo ▲" : "Ver memória de cálculo (IRT / INSS / Subsídios) ▼"}
              </button>
              {showBreakdown && (
                <div className="mt-2 p-3 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 space-y-1 tabular-nums">
                  <p>Base INSS: Kz {safeFmt(payroll.calculationBreakdown.inssBase)} • Matéria Coletável IRT: Kz {safeFmt(payroll.calculationBreakdown.taxableSalary)}</p>
                  <p>Isenção Alimentação: Kz {safeFmt(payroll.calculationBreakdown.foodSubsidyExempt)} • Isenção Transporte: Kz {safeFmt(payroll.calculationBreakdown.transportSubsidyExempt)}</p>
                  <p>Custo Total Empresa (Bruto + 8% INSS): Kz {safeFmt(payroll.calculationBreakdown.totalEmployerCost)}</p>
                </div>
              )}
            </div>
          )}

          <div
            className={`p-4 rounded-xl flex justify-between items-center ${darkMode ? "bg-slate-800" : "bg-white"} shadow-sm`}
          >
            <span className="text-xs font-black text-brand-primary dark:text-brand-accent uppercase">
              Líquido a Receber
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
              Kz {safeFmt(payroll.netSalary)}
            </span>
          </div>
        </div>

        <div className="mt-8 flex flex-col md:flex-row gap-3">
          <button
            onClick={() => onPrint(payroll)}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-brand-gradient text-white rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-brand-accent/20"
          >
            <FileText size={16} />
            Gerar PDF Oficial
          </button>
          
          {onDelete && (
            <button
              onClick={() => {
                onDelete(payroll.id);
                onClose();
              }}
              className={`flex-1 md:flex-none px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-xs flex items-center gap-2 justify-center border ${darkMode ? "border-red-900/30 text-red-400 bg-red-900/10 hover:bg-red-900/30" : "border-red-200 text-red-600 bg-red-50 hover:bg-red-100"}`}
            >
              <Trash2 size={16} />
              Apagar
            </button>
          )}

          <button
            onClick={onClose}
            className={`flex-1 md:flex-none px-8 py-3 rounded-xl font-bold uppercase tracking-wider text-xs border ${darkMode ? "border-slate-700 text-slate-300 hover:bg-slate-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
}
