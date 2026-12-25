import React, { useState } from "react";
import { ShoppingBag, CheckCircle2, ArrowLeft, Loader2, AlertCircle, DollarSign, Tag, MapPin } from "lucide-react";
import { db, auth } from "../../firebase";
import { collection, addDoc } from "firebase/firestore";
import { ClientRequestPurchaseData } from "../../types";
import { getConnectAttribution } from "../../lib/connectAnalytics";

interface EquipmentPurchaseFormProps {
  clientId?: string | null;
  clientName?: string;
  clientPhone?: string;
  onBack?: () => void;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function EquipmentPurchaseForm({
  clientId,
  clientName = "",
  clientPhone = "",
  onBack,
  onSuccess,
}: EquipmentPurchaseFormProps) {
  const [produtoDesejado, setProdutoDesejado] = useState("");
  const [orcamento, setOrcamento] = useState("");
  const [marca, setMarca] = useState("");
  const [novoOuUsado, setNovoOuUsado] = useState<"novo" | "usado" | "indiferente">("novo");
  const [finalidade, setFinalidade] = useState("");
  const [localizacao, setLocalizacao] = useState("");

  const [nome, setNome] = useState(clientName);
  const [telefone, setTelefone] = useState(clientPhone);
  const [email, setEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produtoDesejado.trim()) {
      setError("Por favor indique o produto ou equipamento pretendido.");
      return;
    }
    if (!nome.trim() || !telefone.trim()) {
      setError("Por favor preencha o seu nome e contacto de telefone.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const activeClientId = auth.currentUser?.uid || clientId || null;

      const dadosCompra: ClientRequestPurchaseData = {
        produtoDesejado: produtoDesejado.trim(),
        orcamento: orcamento ? parseFloat(orcamento) : undefined,
        marca: marca.trim() || undefined,
        novoOuUsado,
        finalidade: finalidade.trim() || undefined,
        localizacao: localizacao.trim() || undefined,
      };

      const now = new Date().toISOString();

      // Save to client_requests (Rule allow create with status 'novo' and type 'compra')
      const sourceCampaignId = getConnectAttribution();
      const reqRef = await addDoc(collection(db, "client_requests"), {
        type: "compra",
        clientId: activeClientId,
        contactInfo: {
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim() || undefined,
        },
        status: "novo",
        origin: activeClientId ? "portal" : "site_publico",
        sourceCampaignId: sourceCampaignId || null,
        dadosCompra,
        history: [
          {
            data: now,
            estadoAnterior: "nenhum",
            estadoNovo: "novo",
            responsavel: nome.trim() || "Visitante",
          },
        ],
        createdAt: now,
        updatedAt: now,
      });

      // Staff notification
      try {
        await addDoc(collection(db, "notifications"), {
          title: "Novo Pedido de Cotação / Compra",
          message: `${nome.trim()} solicitou orçamento para a compra de: ${produtoDesejado.trim()}.`,
          type: "equipment_purchase",
          targetRoles: ["admin", "gerente", "vendedor"],
          targetId: reqRef.id,
          read: false,
          createdAt: now,
        });
      } catch (notifErr) {
        console.warn("[EquipmentPurchaseForm] Notification create error:", notifErr);
      }

      setSuccess(true);
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch (err: any) {
      console.error("[EquipmentPurchaseForm] Error submitting purchase request:", err);
      setError("Ocorreu um erro ao submeter o pedido: " + (err.message || "Tente novamente."));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="p-8 text-center flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mb-4 animate-bounce">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
          Pedido de Cotação Submetido!
        </h3>
        <p className="text-slate-600 dark:text-slate-300 text-sm max-w-md mb-6">
          Recebemos o seu pedido de cotação para <strong>{produtoDesejado}</strong>. A nossa equipa comercial entrará em contacto com as melhores opções do mercado.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Voltar
      </button>

      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="p-3 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 rounded-xl">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Solicitar Compra ou Cotação de Equipamento
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Diga-nos o que procura (Laptops, Servidores, Impressoras...) e fornecemos a melhor proposta.
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Equipamento / Produto Desejado <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder="Ex: Laptop HP Core i7 16GB RAM, Switch Cisco 24 portas..."
            value={produtoDesejado}
            onChange={(e) => setProdutoDesejado(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Marca de Preferência
            </label>
            <input
              type="text"
              placeholder="Ex: Dell, HP, Lenovo, Cisco, Indiferente"
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Estado do Equipamento
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setNovoOuUsado("novo")}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  novoOuUsado === "novo"
                    ? "bg-cyan-600 text-white border-cyan-600"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                Novo
              </button>
              <button
                type="button"
                onClick={() => setNovoOuUsado("usado")}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  novoOuUsado === "usado"
                    ? "bg-cyan-600 text-white border-cyan-600"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                Recondicionado
              </button>
              <button
                type="button"
                onClick={() => setNovoOuUsado("indiferente")}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  novoOuUsado === "indiferente"
                    ? "bg-cyan-600 text-white border-cyan-600"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                Qualquer
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Orçamento Estimado (Kz, Opcional)
            </label>
            <div className="relative">
              <DollarSign className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="number"
                placeholder="Ex: 500000"
                value={orcamento}
                onChange={(e) => setOrcamento(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Localização para Entrega
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Ex: Luanda, Talatona"
                value={localizacao}
                onChange={(e) => setLocalizacao(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Finalidade / Detalhes Adicionais
          </label>
          <textarea
            rows={3}
            placeholder="Ex: Utilização para edição gráfica, uso empresarial em rede..."
            value={finalidade}
            onChange={(e) => setFinalidade(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
          />
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Seu Nome <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Telemóvel / WhatsApp <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> A Processar...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" /> Submeter Pedido de Cotação
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
