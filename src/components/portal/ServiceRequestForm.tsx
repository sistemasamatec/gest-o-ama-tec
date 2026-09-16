import React, { useState } from "react";
import { Wrench, Upload, MapPin, CheckCircle2, ArrowLeft, Loader2, X, Camera, AlertCircle } from "lucide-react";
import { db, storage, auth } from "../../firebase";
import { collection, addDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { ClientRequestServiceData } from "../../types";
import { REPAIRED_EQUIPMENT_CATEGORIES, ALL_REPAIRED_EQUIPMENT_ITEMS } from "../../data/equipmentCategories";
import { getConnectAttribution } from "../../lib/connectAnalytics";

interface ServiceRequestFormProps {
  clientId?: string | null;
  clientName?: string;
  clientPhone?: string;
  onBack?: () => void;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ServiceRequestForm({
  clientId,
  clientName = "",
  clientPhone = "",
  onBack,
  onSuccess,
}: ServiceRequestFormProps) {
  const [tipoServico, setTipoServico] = useState("Manutenção Preventiva");
  const [categoria, setCategoria] = useState("Eletrodomésticos Domésticos");
  const [tipoEquipamento, setTipoEquipamento] = useState("");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [numeroSerie, setNumeroSerie] = useState("");
  const [descricaoProblema, setDescricaoProblema] = useState("");
  const [localizacao, setLocalizacao] = useState("");
  
  const [nome, setNome] = useState(clientName);
  const [telefone, setTelefone] = useState(clientPhone);
  const [email, setEmail] = useState("");

  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...selected].slice(0, 5)); // max 5 files
    }
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descricaoProblema.trim()) {
      setError("Por favor descreva o problema do equipamento.");
      return;
    }
    if (!nome.trim() || !telefone.trim()) {
      setError("Por favor indique o seu nome e contacto de telefone.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      // 1. Upload files to Firebase Storage if any
      const fileUrls: string[] = [];
      for (const file of files) {
        try {
          const fileRef = ref(storage, `client_requests/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`);
          const snapshot = await uploadBytes(fileRef, file);
          const downloadUrl = await getDownloadURL(snapshot.ref);
          fileUrls.push(downloadUrl);
        } catch (storageErr) {
          console.warn("[ServiceRequestForm] Storage upload error, falling back:", storageErr);
        }
      }

      const activeClientId = auth.currentUser?.uid || clientId || null;

      const dadosServico: ClientRequestServiceData = {
        tipoServico,
        equipamento: {
          categoria,
          tipo: tipoEquipamento.trim() || undefined,
          marca: marca.trim() || "Genérico",
          modelo: modelo.trim() || "Não especificado",
          numeroSerie: numeroSerie.trim() || undefined,
        },
        descricaoProblema: descricaoProblema.trim(),
        fotos: fileUrls.filter((u) => !u.endsWith(".mp4") && !u.endsWith(".mov")),
        video: fileUrls.find((u) => u.endsWith(".mp4") || u.endsWith(".mov")) || undefined,
        localizacao: localizacao.trim() || undefined,
      };

      const now = new Date().toISOString();

      // 2. Save in client_requests
      const sourceCampaignId = getConnectAttribution();
      const reqRef = await addDoc(collection(db, "client_requests"), {
        type: "servico",
        clientId: activeClientId,
        contactInfo: {
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim() || undefined,
        },
        status: "novo",
        origin: "portal",
        sourceCampaignId: sourceCampaignId || null,
        dadosServico,
        history: [
          {
            data: now,
            estadoAnterior: "nenhum",
            estadoNovo: "novo",
            responsavel: nome.trim() || "Cliente",
          },
        ],
        createdAt: now,
        updatedAt: now,
      });

      // 3. Create staff notification
      try {
        await addDoc(collection(db, "notifications"), {
          title: "Novo Pedido de Serviço",
          message: `O cliente ${nome.trim()} solicitou assistência técnica para ${categoria} (${tipoServico}).`,
          type: "info",
          targetRoles: ["admin", "gerente", "tecnico"],
          targetId: reqRef.id,
          read: false,
          createdAt: now,
        });
      } catch (notifErr) {
        console.warn("[ServiceRequestForm] Notification create error:", notifErr);
      }

      setSuccess(true);
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch (err: any) {
      console.error("[ServiceRequestForm] Error submitting service request:", err);
      setError("Ocorreu um erro ao submeter o pedido: " + (err.message || "Tente novamente."));
    } finally {
      setUploading(false);
    }
  };

  if (success) {
    return (
      <div className="p-8 text-center flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mb-4 animate-bounce">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
          Pedido Submetido com Sucesso!
        </h3>
        <p className="text-slate-600 dark:text-slate-300 text-sm max-w-md mb-6">
          O seu pedido de assistência técnica foi registado. A nossa equipa irá analisar e entrar em contacto muito em breve.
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
        <ArrowLeft className="w-4 h-4" /> Voltar ao Painel
      </button>

      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="p-3 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 rounded-xl">
          <Wrench className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Solicitar Assistência Técnica
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Preencha os dados do seu equipamento e a anomalia verificada.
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
            Tipo de Serviço Pretendido
          </label>
          <select
            value={tipoServico}
            onChange={(e) => setTipoServico(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
          >
            <option value="Manutenção Preventiva">Manutenção Preventiva / Limpeza</option>
            <option value="Reparação de Hardware">Reparação de Hardware / Substituição de Peças</option>
            <option value="Instalação / Configuração">Instalação / Configuração de Software</option>
            <option value="Diagnóstico Técnico">Diagnóstico Técnico Completo</option>
            <option value="Outro">Outro Serviço Especializado</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Categoria do Equipamento
            </label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            >
              <optgroup label="🏠 DOMÉSTICO">
                {REPAIRED_EQUIPMENT_CATEGORIES.filter((c) => c.macroCategory === "domestico").map((cat) => (
                  <option key={cat.id} value={cat.title}>
                    {cat.icon} {cat.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label="🏭 INDUSTRIAL E PROFISSIONAL">
                {REPAIRED_EQUIPMENT_CATEGORIES.filter((c) => c.macroCategory === "industrial").map((cat) => (
                  <option key={cat.id} value={cat.title}>
                    {cat.icon} {cat.title}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Equipamento Específico
            </label>
            <input
              type="text"
              list="repairedEquipmentItemsList"
              placeholder="Ex: TV Smart, Máquina de Lavar, Air Fryer, Forno, Micro-ondas, Café, Exaustor..."
              value={tipoEquipamento}
              onChange={(e) => setTipoEquipamento(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
            <datalist id="repairedEquipmentItemsList">
              {ALL_REPAIRED_EQUIPMENT_ITEMS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Marca
            </label>
            <input
              type="text"
              placeholder="Ex: Samsung, LG, Dell, HP, Bosch"
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Modelo
            </label>
            <input
              type="text"
              placeholder="Ex: Inverter 12000 BTU, XPS 15"
              value={modelo}
              onChange={(e) => setModelo(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Nº de Série (Opcional)
            </label>
            <input
              type="text"
              placeholder="S/N ou Service Tag"
              value={numeroSerie}
              onChange={(e) => setNumeroSerie(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Descrição do Problema / Anomalia <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={4}
            placeholder="Descreva o que acontece com o equipamento (ex: não liga, aquece demasiado, ecrã azul...)"
            value={descricaoProblema}
            onChange={(e) => setDescricaoProblema(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Fotos / Vídeo do Problema (Opcional)
          </label>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors">
              <Camera className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Anexar Ficheiros</span>
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-slate-400">Máx. 5 ficheiros (fotos ou vídeos curtos)</span>
          </div>

          {files.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div
                  key={i}
                  className="px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-300 text-xs flex items-center gap-2"
                >
                  <span className="truncate max-w-[150px]">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(i)}
                    className="text-cyan-600 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Localização para Recolha / Intervenção
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Endereço, Bairro, Cidade ou Ponto de Referência em Luanda"
              value={localizacao}
              onChange={(e) => setLocalizacao(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
          </div>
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
            disabled={uploading}
            className="w-full py-3.5 px-6 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Submetendo Pedido...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" /> Enviar Pedido de Assistência
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
