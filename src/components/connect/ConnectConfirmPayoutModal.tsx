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
  Eye,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { doc, writeBatch, Timestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase";
import { ConnectPayout, AppUser } from "../../types";

interface ConnectConfirmPayoutModalProps {
  payout: ConnectPayout | null;
  currentUserData?: AppUser | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const formatKz = (val: number) => {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: "AOA",
    maximumFractionDigits: 0,
  })
    .format(val)
    .replace("AOA", "Kz");
};

export function ConnectConfirmPayoutModal({
  payout,
  currentUserData,
  isOpen,
  onClose,
  onSuccess,
}: ConnectConfirmPayoutModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !payout) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];

      // Validate size (< 10MB)
      if (selectedFile.size > 10 * 1024 * 1024) {
        setErrorMessage("O ficheiro deve ter menos de 10 MB.");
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

  const handleConfirmPayment = async () => {
    if (!payout.id) return;
    if (!file) {
      setErrorMessage("É obrigatório carregar o comprovativo de pagamento para confirmar a liquidação.");
      return;
    }

    setUploading(true);
    setErrorMessage(null);

    try {
      // 1. Upload comprovativo para o Firebase Storage
      const fileExt = file.name.split(".").pop() || "pdf";
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `payouts/${payout.id}/${Date.now()}_${sanitizedName}`;
      const storageRef = ref(storage, storagePath);

      const snapshot = await uploadBytes(storageRef, file, {
        contentType: file.type || "application/octet-stream",
      });
      const downloadUrl = await getDownloadURL(snapshot.ref);

      if (!downloadUrl) {
        throw new Error("Não foi possível obter a URL pública do comprovativo.");
      }

      // 2. Transação Atómica via writeBatch
      const batch = writeBatch(db);
      const now = Timestamp.now();
      const staffIdentifier =
        currentUserData?.name ||
        currentUserData?.email ||
        currentUserData?.uid ||
        "Staff Ama Tec";

      // Atualiza o documento de payout
      const payoutRef = doc(db, "connect_payouts", payout.id);
      batch.update(payoutRef, {
        status: "pago",
        proofUrl: downloadUrl,
        paidBy: staffIdentifier,
        paidAt: now,
        updatedAt: now,
      });

      // Atualiza todas as comissões incluídas
      if (payout.commissionIds && payout.commissionIds.length > 0) {
        for (const commId of payout.commissionIds) {
          const commRef = doc(db, "connect_commissions", commId);
          batch.update(commRef, {
            status: "pago",
            payoutId: payout.id,
            paidAt: now,
            updatedAt: now,
          });
        }
      }

      await batch.commit();

      onSuccess(
        `Pagamento de ${formatKz(payout.amount)} ao parceiro ${payout.partnerName} confirmado com sucesso!`
      );
      setFile(null);
      setFilePreview(null);
      onClose();
    } catch (err: any) {
      console.error("Erro ao confirmar pagamento de payout:", err);
      setErrorMessage(
        err.message || "Ocorreu um erro ao processar o pagamento. Verifique as permissões e tente novamente."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={uploading ? undefined : onClose}
          className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10"
        >
          {/* Header */}
          <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
                <FileCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base">Liquidar & Confirmar Payout</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Registo de pagamento e upload de comprovativo auditável
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              disabled={uploading}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-5">
            {/* Payout Summary Card */}
            <div className="bg-slate-50 dark:bg-slate-950/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {payout.partnerName}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  {payout.status}
                </span>
              </div>

              <div className="flex items-baseline justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Total a Liquidar ({payout.commissionIds?.length || 0} comissões)
                  </p>
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {formatKz(payout.amount)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Método
                  </p>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize mt-0.5">
                    {payout.method}
                  </p>
                </div>
              </div>

              {payout.notes && (
                <p className="text-xs text-slate-500 italic pt-1 border-t border-slate-200/40 dark:border-slate-800/40">
                  "{payout.notes}"
                </p>
              )}
            </div>

            {/* Upload Comprovativo */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Comprovativo de Pagamento (Obrigatório) <span className="text-red-500">*</span>
              </label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl hover:border-cyan-500 transition-colors bg-slate-50/50 dark:bg-slate-950/40">
                <div className="space-y-2 text-center">
                  {filePreview ? (
                    <div className="relative inline-block">
                      <img
                        src={filePreview}
                        alt="Comprovativo Preview"
                        className="max-h-36 rounded-xl shadow-md mx-auto object-contain border border-slate-200 dark:border-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFile(null);
                          setFilePreview(null);
                        }}
                        className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full shadow hover:bg-red-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : file ? (
                    <div className="flex items-center gap-2 justify-center bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 px-3 py-2 rounded-xl">
                      <FileText className="w-5 h-5" />
                      <span className="text-xs font-bold truncate max-w-xs">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        className="p-1 text-slate-400 hover:text-red-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="mx-auto h-8 w-8 text-slate-400 stroke-1" />
                      <div className="flex text-xs text-slate-600 dark:text-slate-400">
                        <label
                          htmlFor="proof-upload"
                          className="relative cursor-pointer rounded-md font-bold text-cyan-600 dark:text-cyan-400 hover:underline focus-within:outline-none"
                        >
                          <span>Carregar ficheiro</span>
                          <input
                            id="proof-upload"
                            name="proof-upload"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={handleFileChange}
                            className="sr-only"
                          />
                        </label>
                        <p className="pl-1">ou arrastar e soltar</p>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        PNG, JPG, WEBP ou PDF até 10 MB
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="bg-slate-50 dark:bg-slate-950 px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-all disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleConfirmPayment}
              disabled={uploading || !file}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50 active:scale-95"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>A processar liquidação...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Pagamento ({formatKz(payout.amount)})</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
