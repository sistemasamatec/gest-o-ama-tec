import React, { useState } from "react";
import {
  X,
  Upload,
  FileCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
  DollarSign,
  Building2,
  FileText,
  CreditCard,
  Crown,
  Calendar,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { collection, doc, writeBatch, Timestamp, addDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase";
import {
  ConnectPartner,
  ConnectPartnerPayment,
  ConnectPartnerPaymentMethod,
  ConnectPartnerPaymentPlan,
  CONNECT_PLAN_CONFIGS,
  getPartnerMonthlyFee,
  AppUser,
} from "../../types";
import {
  formatKz,
  formatPeriod,
  syncPartnerPaymentStatusToDatabase,
} from "../../lib/connectPartnerPayments";

interface ConnectPartnerPaymentModalProps {
  partner: ConnectPartner | null;
  existingPayment?: ConnectPartnerPayment | null;
  currentUserData?: AppUser | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function ConnectPartnerPaymentModal({
  partner,
  existingPayment,
  currentUserData,
  isOpen,
  onClose,
  onSuccess,
}: ConnectPartnerPaymentModalProps) {
  const currentMonthPeriod = formatPeriod(new Date());

  const [plano, setPlano] = useState<ConnectPartnerPaymentPlan>(
    existingPayment?.plano || (partner?.planTier as ConnectPartnerPaymentPlan) || "basico"
  );
  const [periodo, setPeriodo] = useState<string>(
    existingPayment?.periodo || currentMonthPeriod
  );
  const [valor, setValor] = useState<number>(
    existingPayment?.valor || (partner ? getPartnerMonthlyFee(partner) : 15000)
  );
  const [method, setMethod] = useState<ConnectPartnerPaymentMethod>(
    existingPayment?.method || "transferencia"
  );
  const [dueDateStr, setDueDateStr] = useState<string>(
    () => {
      if (existingPayment?.dueDate) {
        const d = existingPayment.dueDate?.toDate ? existingPayment.dueDate.toDate() : new Date(existingPayment.dueDate);
        return d.toISOString().split("T")[0];
      }
      // Padrão: 5 dias a partir de hoje ou dia 5 do mês seguinte
      const d = new Date();
      d.setDate(d.getDate() + 7);
      return d.toISOString().split("T")[0];
    }
  );
  const [notes, setNotes] = useState<string>(existingPayment?.notes || "");

  // Estado de Confirmação Imediata de Pagamento
  const [isConfirmingPaid, setIsConfirmingPaid] = useState<boolean>(
    existingPayment?.status === "pendente" || existingPayment?.status === "atrasado"
  );
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !partner) return null;

  const handlePlanChange = (newPlan: ConnectPartnerPaymentPlan) => {
    setPlano(newPlan);
    setValor(CONNECT_PLAN_CONFIGS[newPlan].defaultMonthlyFee);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];

      if (selectedFile.size > 10 * 1024 * 1024) {
        setErrorMessage("O ficheiro de comprovativo deve ter menos de 10 MB.");
        return;
      }

      setFile(selectedFile);

      if (selectedFile.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(selectedFile);
      } else {
        setFilePreview(null);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!periodo.trim() || !/^\d{4}-\d{2}$/.test(periodo.trim())) {
      setErrorMessage("Por favor insira um período válido no formato AAAA-MM (ex: 2026-08).");
      return;
    }

    if (valor <= 0 || isNaN(valor)) {
      setErrorMessage("O valor do pagamento deve ser superior a zero.");
      return;
    }

    if (isConfirmingPaid && !file && !existingPayment?.proofUrl) {
      setErrorMessage("É obrigatório carregar o comprovativo bancário/recibo para confirmar o pagamento como Pago.");
      return;
    }

    setSubmitting(true);

    try {
      let proofDownloadUrl = existingPayment?.proofUrl || "";

      // 1. Upload do comprovativo se fornecido
      if (file) {
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `partner_payments/${partner.id}/${periodo}_${Date.now()}_${sanitizedName}`;
        const storageRef = ref(storage, storagePath);

        const snapshot = await uploadBytes(storageRef, file, {
          contentType: file.type || "application/octet-stream",
        });
        proofDownloadUrl = await getDownloadURL(snapshot.ref);
      }

      const dueTimestamp = Timestamp.fromDate(new Date(`${dueDateStr}T23:59:59`));
      const now = Timestamp.now();
      const staffIdentifier = currentUserData?.name || currentUserData?.email || "Staff Ama Tec";

      if (existingPayment?.id) {
        // Atualização de pagamento existente
        const batch = writeBatch(db);
        const paymentRef = doc(db, "connect_partner_payments", existingPayment.id);

        const newStatus = isConfirmingPaid ? "pago" : existingPayment.status;

        batch.update(paymentRef, {
          plano,
          periodo: periodo.trim(),
          valor: Number(valor),
          method,
          notes: notes.trim(),
          dueDate: dueTimestamp,
          updatedAt: now,
          ...(isConfirmingPaid
            ? {
                status: "pago",
                proofUrl: proofDownloadUrl,
                paidBy: staffIdentifier,
                paidAt: now,
              }
            : {}),
        });

        await batch.commit();

        // Se foi confirmado como pago, atualizar o parceiro para 'em_dia' e reativar suas campanhas/anúncios
        if (isConfirmingPaid) {
          await syncPartnerPaymentStatusToDatabase(db, partner.id, "em_dia", {
            lastPaymentPeriod: periodo.trim(),
            lastPaymentDate: now,
            paymentDueDate: dueTimestamp,
          });
        }

        onSuccess(`Pagamento do período ${periodo} de ${partner.companyName} atualizado com sucesso!`);
      } else {
        // Criação de nova cobrança / pagamento
        const newPaymentStatus = isConfirmingPaid ? "pago" : "pendente";

        const paymentData: any = {
          partnerId: partner.id,
          partnerName: partner.companyName || partner.name,
          plano,
          periodo: periodo.trim(),
          valor: Number(valor),
          method,
          notes: notes.trim(),
          status: newPaymentStatus,
          dueDate: dueTimestamp,
          createdAt: now,
          updatedAt: now,
          companyId: "amatec",
        };

        if (isConfirmingPaid) {
          paymentData.proofUrl = proofDownloadUrl;
          paymentData.paidBy = staffIdentifier;
          paymentData.paidAt = now;
        }

        await addDoc(collection(db, "connect_partner_payments"), paymentData);

        // Se foi registado como pago, sincroniza status 'em_dia'
        if (isConfirmingPaid) {
          await syncPartnerPaymentStatusToDatabase(db, partner.id, "em_dia", {
            lastPaymentPeriod: periodo.trim(),
            lastPaymentDate: now,
            paymentDueDate: dueTimestamp,
          });
        }

        onSuccess(
          isConfirmingPaid
            ? `Pagamento de ${formatKz(valor)} do período ${periodo} liquidado com sucesso!`
            : `Cobrança de ${formatKz(valor)} para o período ${periodo} emitida com sucesso!`
        );
      }

      onClose();
    } catch (err: any) {
      console.error("Erro ao processar pagamento do parceiro:", err);
      setErrorMessage(err.message || "Ocorreu um erro ao guardar o pagamento. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg overflow-hidden my-8"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-cyan-950 via-slate-900 to-indigo-950 p-6 text-white relative">
          <button
            onClick={onClose}
            disabled={submitting}
            className="absolute top-5 right-5 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="p-3 bg-cyan-500/20 rounded-2xl border border-cyan-400/30 text-cyan-300">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
                {existingPayment ? "Editar / Confirmar Mensalidade" : "Registar Cobrança / Mensalidade"}
              </span>
              <h2 className="text-lg font-black text-white">{partner.companyName}</h2>
              <p className="text-xs text-slate-300">NIF: {partner.nif} • Resp: {partner.name}</p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMessage && (
            <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-600 dark:text-red-400 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Plano & Período */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Plano de Adesão
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => handlePlanChange("basico")}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                    plano === "basico"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Básico
                </button>
                <button
                  type="button"
                  onClick={() => handlePlanChange("pro")}
                  className={`py-1.5 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1 ${
                    plano === "pro"
                      ? "bg-gradient-to-r from-amber-500 to-indigo-600 text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Crown className="w-3 h-3" /> PRO
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Período (AAAA-MM)
              </label>
              <input
                type="text"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
                placeholder="2026-08"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
              />
            </div>
          </div>

          {/* Valor & Vencimento */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Valor da Mensalidade (Kz)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  step="100"
                  value={valor}
                  onChange={(e) => setValor(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-mono">{formatKz(valor)}</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Data Limite / Vencimento
              </label>
              <input
                type="date"
                value={dueDateStr}
                onChange={(e) => setDueDateStr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
              />
            </div>
          </div>

          {/* Método de Pagamento */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Método de Liquidação
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as ConnectPartnerPaymentMethod)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              <option value="transferencia">Transferência Bancária (IBAN)</option>
              <option value="multicaixa">Multicaixa Express / ATM</option>
              <option value="dinheiro">Dinheiro (Presencial em Caixa)</option>
              <option value="outro">Outro Método</option>
            </select>
          </div>

          {/* Switch: Confirmar como Pago Agora vs Apenas Lançar Pendente */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Confirmar Recebimento Imediato</p>
                <p className="text-[11px] text-slate-500">Marcar mensalidade como paga e manter parceiro em dia</p>
              </div>
              <input
                type="checkbox"
                checked={isConfirmingPaid}
                onChange={(e) => setIsConfirmingPaid(e.target.checked)}
                className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
              />
            </div>

            {isConfirmingPaid && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Comprovativo de Pagamento (Obrigatório) *
                </label>
                <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center hover:border-cyan-500/50 transition-colors">
                  <input
                    type="file"
                    id="proof-upload"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <label htmlFor="proof-upload" className="cursor-pointer space-y-1 block">
                    <Upload className="w-6 h-6 mx-auto text-slate-400" />
                    <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                      {file ? file.name : "Clique para anexar o comprovativo (PDF, JPG, PNG)"}
                    </p>
                    <p className="text-[10px] text-slate-400">Máximo 10 MB</p>
                  </label>
                </div>

                {filePreview && (
                  <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 max-h-32">
                    <img src={filePreview} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notas Opcionais */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Observações / Notas Internas
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Pagamento referente ao adiantamento do trimestre..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-cyan-500/20 active:scale-95 flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>A processar...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isConfirmingPaid ? "Confirmar Pagamento" : "Registar Cobrança"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
