import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, FileText, AlertCircle, X, ChevronDown, ChevronUp } from 'lucide-react';
import { doc, updateDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '../firebase';
import { Client } from '../types';

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onAccept: () => void;
  clientId: string | undefined;
  currentVersion: string;
}

const termsContent = [
  {
    title: "1. Registo de Equipamento",
    content: "Todo equipamento deve ser registado com cliente associado. É obrigatório registar dados completos do cliente e do equipamento. O estado físico do equipamento deve ser confirmado no ato da entrada. Equipamentos sem acessórios não podem gerar reclamações posteriores."
  },
  {
    title: "2. Diagnóstico Técnico",
    content: "Nenhuma reparação pode iniciar sem aprovação do orçamento. O diagnóstico é obrigatório e pode ser cobrado. Taxas de diagnóstico:\n• Clientes particulares: 5.000 Kz (simples) / 25.000 Kz (complexos ou industriais)\n• Clientes empresariais: 10.000 Kz (simples) / 25.000 Kz a 50.000 Kz (industriais/pesados)\nA recusa do orçamento não isenta automaticamente o pagamento do diagnóstico."
  },
  {
    title: "3. Execução da Reparação",
    content: "A reparação só inicia após aprovação do cliente. Qualquer alteração no orçamento exige nova aprovação. Peças substituídas não são devolvidas, salvo acordo prévio."
  },
  {
    title: "4. Pagamento e Prazos",
    content: "O pagamento é obrigatório no levantamento do equipamento (exceto clientes com crédito aprovado). O cliente tem 30 dias corridos após notificação para levantar o equipamento. Após esse prazo, aplica-se taxa de armazenamento (1.000 Kz a 5.000 Kz)."
  },
  {
    title: "5. Abandono de Equipamento",
    content: "Considera-se abandono após 90 dias sem levantamento. A empresa pode aplicar regras internas para recuperação de custos (armazenamento, reparação ou descarte)."
  },
  {
    title: "6. Serviço ao Domicílio",
    content: "Aplica-se as mesmas regras da oficina. Pode ser cobrada taxa de deslocação. Falta do cliente no local implica retorno à oficina e novas deslocações geram custos adicionais."
  },
  {
    title: "7. Garantia",
    content: "A garantia cobre apenas serviços realizados e peças substituídas. Não cobre: Mau uso, Quedas ou impactos, Humidade ou líquidos, Descargas elétricas, Intervenções de terceiros."
  }
];

export function TermsOfServiceModal({ isOpen, onAccept, clientId, currentVersion }: TermsOfServiceModalProps) {
  const [loading, setLoading] = useState(false);
  const [expandedSection, setExpandedSection] = useState<number | null>(0);
  const [errorMsg, setErrorMsg] = useState<string>("");

  if (!isOpen) return null;

  const handleAccept = async () => {
    if (!clientId) {
      onAccept();
      return;
    }

    setLoading(true);
    setErrorMsg("");
    try {
      // Update client
      await updateDoc(doc(db, "clients", clientId), {
        has_accepted_terms: true,
        last_terms_version: currentVersion
      });

      // Log to terms_acceptances
      let ip = "unknown";
      try {
        const res = await fetch("https://api.ipify.org?format=json");
        const data = await res.json();
        ip = data.ip;
      } catch (e) {}

      await addDoc(collection(db, "terms_acceptances"), {
        clientId,
        version: currentVersion,
        acceptedAt: new Date().toISOString(),
        ipAddress: ip,
        userAgent: navigator.userAgent
      });

      toast.success("Termos de serviço aceites com sucesso.");
      onAccept();
    } catch (error) {
      console.error("Error accepting terms:", error);
      const msg = "Ocorreu um erro ao registar a aceitação dos termos. Tente novamente.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-100 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 rounded-xl">
              <FileText size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Termos de Serviço</h2>
              <p className="text-sm text-slate-500 font-medium tracking-tight">Normas Operacionais - Versão {currentVersion}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 dark:bg-slate-900/50 relative">
          <div className="space-y-3">
            {termsContent.map((section, idx) => (
              <div 
                key={idx} 
                className="bg-white dark:bg-[#161c28] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-all duration-200"
              >
                <button
                  onClick={() => setExpandedSection(expandedSection === idx ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <span className="font-bold text-slate-800 dark:text-slate-200">{section.title}</span>
                  {expandedSection === idx ? (
                    <ChevronUp size={18} className="text-slate-400" />
                  ) : (
                    <ChevronDown size={18} className="text-slate-400" />
                  )}
                </button>
                <AnimatePresence>
                  {expandedSection === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="px-5 pb-5 pt-1 text-sm text-slate-600 dark:text-slate-400 whitespace-pre-line leading-relaxed"
                    >
                      {section.content}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          <div className="mt-8 p-4 bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-900/30 rounded-xl flex gap-3 text-brand-800 dark:text-brand-300 items-start">
            <AlertCircle size={20} className="shrink-0 mt-0.5" />
            <p className="text-sm font-medium">
              A criação da ordem de serviço implica na aceitação automática destas condições. 
              Garantimos um serviço pautado na transparência e profissionalismo.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-6 mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs font-bold text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}

        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-end gap-3 shrink-0">
          <button
            onClick={handleAccept}
            disabled={loading}
            className="flex-1 bg-brand-500 hover:bg-brand-600 text-white font-bold py-4 px-6 rounded-xl transition-colors shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 uppercase tracking-wide text-sm"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-white/30 rounded-full animate-spin" />
            ) : (
              <>
                <ShieldCheck size={20} />
                Li e Aceito os Termos
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
