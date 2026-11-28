import React, { useState, useEffect } from "react";
import {
  Globe,
  Copy,
  Check,
  RefreshCw,
  Play,
  Sliders,
  Key,
  CheckCircle2,
  XCircle,
  Terminal,
  FileCode,
  ArrowRight,
  Zap,
  Trash2,
  AlertTriangle
} from "lucide-react";
import { CompanyInfo } from "../types";
import { db } from "../firebase";
import { collection, query, getDocs, limit, orderBy, doc, setDoc } from "firebase/firestore";
import { cleanForFirestore } from "../firebaseUtils";
import { purgeAllTestData } from "../lib/testDataPurge";

interface WebIntegrationSettingsProps {
  companyInfo: CompanyInfo;
  setCompanyInfo: (info: CompanyInfo) => void;
  darkMode: boolean;
  showToast: (message: string, type?: "success" | "error") => void;
}

export function WebIntegrationSettings({
  companyInfo,
  setCompanyInfo,
  darkMode,
  showToast,
}: WebIntegrationSettingsProps) {
  // Ensure webIntegration section is initialized
  const config = companyInfo.webIntegration || {
    enabled: false,
    secretToken: "",
    syncPurchases: true,
    syncBookings: true,
    syncClients: true,
    syncTransactions: true,
  };

  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Simulator State
  const [selectedTemplate, setSelectedTemplate] = useState<"woocommerce" | "booking" | "contact">("woocommerce");
  const [simulatorPayload, setSimulatorPayload] = useState("");
  const [simulating, setSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState<{
    status: number;
    ok: boolean;
    data: any;
  } | null>(null);

  const [savingSettings, setSavingSettings] = useState(false);
  const [purgingTestData, setPurgingTestData] = useState(false);
  const [purgeConfirmOpen, setPurgeConfirmOpen] = useState(false);

  const handleExecuteGlobalPurge = async () => {
    setPurgingTestData(true);
    try {
      const res = await purgeAllTestData();
      showToast(
        `Limpeza concluída! ${res.totalDeleted} registos de teste eliminados com sucesso de ${res.collectionsCleaned} coleções.`,
        "success"
      );
      setPurgeConfirmOpen(false);
      fetchLogs();
    } catch (err: any) {
      console.error("[GlobalPurge] Erro:", err);
      showToast(`Erro na limpeza de dados: ${err.message || err}`, "error");
    } finally {
      setPurgingTestData(false);
    }
  };

  const saveSettings = async (infoToSave: CompanyInfo) => {
    setSavingSettings(true);
    try {
      const cleanInfo = cleanForFirestore(infoToSave);
      await setDoc(doc(db, "companies", "amatec"), cleanInfo, { merge: true });
    } catch (err) {
      console.error("Error autosaving web integration settings:", err);
    } finally {
      setSavingSettings(false);
    }
  };

  // Generate random token helper
  const generateRandomToken = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let token = "amatec_sec_";
    for (let i = 0; i < 32; i++) {
      token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const updated = {
      ...companyInfo,
      webIntegration: {
        ...config,
        secretToken: token,
      },
    };
    setCompanyInfo(updated);
    saveSettings(updated);
    showToast("Novo Token Secreto gerado e guardado com sucesso!", "success");
  };

  const updateConfig = (key: keyof typeof config, value: any) => {
    const updated = {
      ...companyInfo,
      webIntegration: {
        ...config,
        [key]: value,
      },
    };
    setCompanyInfo(updated);
    saveSettings(updated);
  };

  // Webhook URL
  const webhookUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/webhooks/orders`
    : "https://gest-o-ama-tec.vercel.app/api/webhooks/orders";

  // Preset payload templates
  const templates = {
    woocommerce: {
      event: "order.created",
      orderId: "WC-2026-9843",
      storeName: "Ama Tec Webstore",
      customerName: "Carlos André de Melo",
      customerEmail: "carlos.melo@gmail.com",
      customerPhone: "+244 923 456 789",
      customerNif: "5001399837",
      customerAddress: "Rua Direita do Luanda Sul, Nº 45, Viana",
      customerNeighborhood: "Luanda Sul",
      totalAmount: 185000,
      paymentMethod: "Transferência bancária",
      date: new Date().toISOString().split("T")[0],
      isTestData: true,
      isSimulated: true,
    },
    booking: {
      event: "booking.created",
      customerName: "Joana Rita de Sousa",
      customerEmail: "joana.sousa@hotmail.com",
      customerPhone: "+244 912 789 123",
      serviceType: "Reparação e Limpeza Completa de AC",
      description: "Equipamento split da marca Samsung 12000BTUs não arrefece bem e faz ruído.",
      scheduledDate: new Date(Date.now() + 86400000 * 2).toISOString().replace("Z", ""), // 2 days in the future
      price: 25000,
      isTestData: true,
      isSimulated: true,
    },
    contact: {
      event: "contact.submitted",
      name: "Manuel da Costa Martins",
      email: "manuel.martins@outlook.com",
      phone: "+244 951 888 222",
      message: "Solicito um orçamento para manutenção preventiva de 10 impressoras laser da nossa empresa.",
      isTestData: true,
      isSimulated: true,
    },
  };

  // Initialize payload on template change or load
  useEffect(() => {
    setSimulatorPayload(JSON.stringify(templates[selectedTemplate], null, 2));
  }, [selectedTemplate]);

  // Load secret token if empty on mount
  useEffect(() => {
    if (!config.secretToken) {
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
      let token = "amatec_sec_";
      for (let i = 0; i < 32; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      const updated = {
        ...companyInfo,
        webIntegration: {
          ...config,
          secretToken: token,
        },
      };
      setCompanyInfo(updated);
      saveSettings(updated);
    }
  }, []);

  const copyToClipboard = (text: string, isUrl: boolean) => {
    navigator.clipboard.writeText(text);
    if (isUrl) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
    showToast("Copiado para a área de transferência!", "success");
  };

  // Fetch Webhook logs from Firestore
  const fetchLogs = async () => {
    setLoadingLogs(true);
    try {
      const q = query(
        collection(db, "webhook_logs"),
        orderBy("timestamp", "desc"),
        limit(10)
      );
      const snap = await getDocs(q);
      const data = snap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setLogs(data);
    } catch (e: any) {
      console.warn("Could not load webhook logs:", e?.message || e);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Run Real Webhook Simulation
  const handleSimulate = async () => {
    setSimulating(true);
    setSimulationResult(null);
    try {
      let parsedPayload;
      try {
        parsedPayload = JSON.parse(simulatorPayload);
      } catch (err: any) {
        showToast("Payload JSON inválido. Verifique a sintaxe.", "error");
        setSimulating(false);
        return;
      }

      // Auto-save the current configuration before invoking the simulated webhook
      // to ensure the backend receives the exact credentials we have locally.
      await saveSettings(companyInfo);

      const res = await fetch("/api/webhooks/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${config.secretToken || ""}`
        },
        body: JSON.stringify(parsedPayload)
      });

      const resData = await res.json();
      setSimulationResult({
        status: res.status,
        ok: res.ok,
        data: resData
      });

      if (res.ok) {
        showToast("Sincronização simulada com sucesso!", "success");
        fetchLogs(); // Reload logs to show our test event!
      } else {
        showToast(`Erro na sincronização: ${resData.error || "Desconhecido"}`, "error");
      }
    } catch (err: any) {
      console.error(err);
      setSimulationResult({
        status: 500,
        ok: false,
        data: { error: err.message || "Não foi possível conectar com o servidor local." }
      });
      showToast("Erro ao conectar com o serviço do ERP.", "error");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Header and Enable Toggle */}
      <div className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6`}>
        <div className="flex gap-4 items-start">
          <div className="p-3 bg-brand-500/10 text-brand-500 rounded-2xl shrink-0">
            <Globe size={28} />
          </div>
          <div>
            <h3 className={`text-lg font-black uppercase tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
              Ligação com o Website (E-commerce / Agendamentos)
            </h3>
            <p className="text-sm font-medium text-slate-500 max-w-xl">
              Habilite a recepção de pedidos, formulários de contacto e reservas diretamente da sua loja online (WooCommerce, Shopify) ou site institucional em tempo real para o ERP.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-2xl border border-slate-100 dark:border-slate-800/80 shrink-0 self-end md:self-center">
          <span className="text-xs font-black uppercase tracking-wider text-slate-500">
            {config.enabled ? "Sincronização Ativa" : "Desativada"}
          </span>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={config.enabled || false}
              onChange={(e) => updateConfig("enabled", e.target.checked)}
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-brand-500"></div>
          </label>
        </div>
      </div>

      {config.enabled && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left panel: configurations, settings, keys */}
          <div className="lg:col-span-5 space-y-6">
            {/* Connection Credentials */}
            <div className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm space-y-5`}>
              <h4 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${darkMode ? "text-slate-200" : "text-slate-800"}`}>
                <Key size={16} className="text-indigo-500" />
                Dados de Conexão
              </h4>
              <p className="text-xs text-slate-500 font-medium">
                Insira estas credenciais na configuração de webhook ou plugin do seu website para permitir que ele envie dados com segurança para o ERP.
              </p>

              {/* Webhook URL */}
              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">
                  URL de Destino do Webhook
                </label>
                <div className="flex rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/30">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-transparent outline-none dark:text-slate-300"
                  />
                  <button
                    onClick={() => copyToClipboard(webhookUrl, true)}
                    className="px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    {copiedUrl ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>

              {/* Secret Token */}
              <div className="space-y-1">
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Token Secreto de Segurança (Bearer Token)
                </label>
                <div className="flex rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/30">
                  <input
                    type="text"
                    readOnly
                    value={config.secretToken || ""}
                    placeholder="Gerar novo token..."
                    className="flex-1 px-3 py-2 text-xs font-mono bg-transparent outline-none dark:text-slate-300"
                  />
                  <button
                    onClick={() => copyToClipboard(config.secretToken || "", false)}
                    className="px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    {copiedToken ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  </button>
                </div>
                <button
                  onClick={generateRandomToken}
                  className="mt-2 text-[10px] font-black text-brand-500 uppercase hover:underline flex items-center gap-1"
                >
                  <RefreshCw size={10} /> Regenerar Token de Segurança
                </button>
              </div>

              {/* AI Studio Environment Context Info */}
              <div className="mt-4 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-slate-700 dark:text-slate-300 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                  </span>
                  <h5 className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Ambiente AI Studio Ativo
                  </h5>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Como está a desenvolver o seu website no <strong>AI Studio</strong> (sem domínio próprio ainda), pode usar a <strong>URL do Webhook</strong> gerada dinamicamente acima! 
                </p>
                <p className="text-[11px] leading-relaxed">
                  O nosso ERP irá receber perfeitamente todas as chamadas provenientes do outro applet. Basta configurar a URL e o Token no código ou painel do seu site para ligá-los em tempo real.
                </p>
              </div>
            </div>

            {/* Sync Mapping Rules */}
            <div className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm space-y-4`}>
              <h4 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${darkMode ? "text-slate-200" : "text-slate-800"}`}>
                <Sliders size={16} className="text-indigo-500" />
                Regras de Mapeamento
              </h4>
              <p className="text-xs text-slate-500 font-medium">
                Escolha o que deve acontecer no ERP automaticamente quando uma transação ou evento ocorre no website:
              </p>

              <div className="space-y-3 pt-2">
                {/* Rule: Create Purchases */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/80">
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Criar Compras Online</h5>
                    <p className="text-[10px] text-slate-500">Lança uma Compra Diversa com estado "Pendente" para controlo.</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={config.syncPurchases !== false}
                      onChange={(e) => updateConfig("syncPurchases", e.target.checked)}
                    />
                    <div className="w-9 h-5 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-brand-500"></div>
                  </label>
                </div>

                {/* Rule: Create Bookings */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/80">
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Criar Reservas & Agendamentos</h5>
                    <p className="text-[10px] text-slate-500">Regista agendamentos de serviços diretamente no calendário/bookings.</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={config.syncBookings !== false}
                      onChange={(e) => updateConfig("syncBookings", e.target.checked)}
                    />
                    <div className="w-9 h-5 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-brand-500"></div>
                  </label>
                </div>

                {/* Rule: Create Clients */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/80">
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Adicionar Clientes ao CRM</h5>
                    <p className="text-[10px] text-slate-500">Se o cliente não existir, regista-o automaticamente no CRM (com NIF/Contacto).</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={config.syncClients !== false}
                      onChange={(e) => updateConfig("syncClients", e.target.checked)}
                    />
                    <div className="w-9 h-5 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-brand-500"></div>
                  </label>
                </div>

                {/* Rule: Sync Financials */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-800/80">
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">Lançar no Fluxo de Caixa</h5>
                    <p className="text-[10px] text-slate-500">Lança receitas automáticas como receitas "Online" na Tesouraria (Financeiro).</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={config.syncTransactions !== false}
                      onChange={(e) => updateConfig("syncTransactions", e.target.checked)}
                    />
                    <div className="w-9 h-5 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-brand-500"></div>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Right panel: Simulator and Logs */}
          <div className="lg:col-span-7 space-y-6">
            {/* Interactive Webhook Simulator */}
            <div className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm space-y-4`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${darkMode ? "text-slate-200" : "text-slate-800"}`}>
                  <Terminal size={16} className="text-indigo-500 animate-pulse" />
                  Simulador de Integração Web (Teste Webhooks)
                </h4>
                <div className="flex gap-1">
                  {(["woocommerce", "booking", "contact"] as const).map((tmpl) => (
                    <button
                      key={tmpl}
                      onClick={() => setSelectedTemplate(tmpl)}
                      className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border transition-all ${
                        selectedTemplate === tmpl
                          ? "bg-brand-gradient text-white border-transparent"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {tmpl === "woocommerce" ? "Loja / Venda" : tmpl === "booking" ? "Agendamento" : "Contacto CRM"}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-500 font-medium">
                Teste e verifique como o ERP processa e grava os dados localmente e na nuvem. Clique em "Simular" para enviar a requisição de teste para o backend real do ERP.
              </p>

              {/* Payload Code Editor */}
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 p-4">
                <div className="flex items-center justify-between mb-2 text-slate-400 text-[10px] font-mono border-b border-slate-800 pb-2">
                  <span className="flex items-center gap-1"><FileCode size={12} /> Payload Webhook (Editable JSON)</span>
                  <span className="text-emerald-500">POST /api/webhooks/orders</span>
                </div>
                <textarea
                  value={simulatorPayload}
                  onChange={(e) => setSimulatorPayload(e.target.value)}
                  className="w-full h-44 bg-transparent text-slate-300 text-xs font-mono outline-none resize-none scrollbar-thin"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-4">
                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                  <Zap size={10} className="text-amber-500" />
                  Autenticação: Bearer Token configurado acima
                </span>
                <button
                  onClick={handleSimulate}
                  disabled={simulating}
                  className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-indigo-600/10 disabled:opacity-50"
                >
                  {simulating ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Play size={14} />
                  )}
                  <span>{simulating ? "A Processar..." : "Simular Sincronização"}</span>
                </button>
              </div>

              {/* Simulation Result Details */}
              {simulationResult && (
                <div className={`p-4 rounded-2xl border ${simulationResult.ok ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"} space-y-3`}>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                      Status da Resposta:
                      <span className={`font-mono font-bold ${simulationResult.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                        {simulationResult.status} {simulationResult.ok ? "OK" : "ERROR"}
                      </span>
                    </span>
                    {simulationResult.ok ? (
                      <span className="text-[10px] font-black uppercase text-emerald-500 flex items-center gap-1">
                        <CheckCircle2 size={12} /> Sincronizado com Sucesso
                      </span>
                    ) : (
                      <span className="text-[10px] font-black uppercase text-red-500 flex items-center gap-1">
                        <XCircle size={12} /> Falha na Validação
                      </span>
                    )}
                  </div>
                  <pre className="text-[10px] font-mono text-slate-600 dark:text-slate-300 overflow-x-auto bg-slate-50 dark:bg-slate-900/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                    {JSON.stringify(simulationResult.data, null, 2)}
                  </pre>
                  {simulationResult.ok && simulationResult.data?.createdIds && (
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500">Dados gerados no ERP:</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(simulationResult.data.createdIds).map(([key, value]: any) => (
                          <span
                            key={key}
                            className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40 text-[9px] font-black rounded-lg"
                          >
                            {key === "onlinePurchaseId"
                              ? "Compra Online criada"
                              : key === "clientId"
                                ? "Cliente / Lead CRM"
                                : key === "transactionId"
                                  ? "Lançamento de Caixa"
                                  : key === "booking" || key === "bookingId"
                                    ? "Agendamento criado"
                                    : key}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Integration Logs */}
            <div className={`p-6 rounded-3xl border ${darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"} shadow-sm space-y-4`}>
              <div className="flex items-center justify-between">
                <h4 className={`text-sm font-black uppercase tracking-wider flex items-center gap-2 ${darkMode ? "text-slate-200" : "text-slate-800"}`}>
                  Logs Recentes de Integração (Website para ERP)
                </h4>
                <button
                  onClick={fetchLogs}
                  disabled={loadingLogs}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg transition-colors"
                >
                  <RefreshCw size={14} className={loadingLogs ? "animate-spin" : ""} />
                </button>
              </div>

              <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-thin pr-1">
                {logs.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-slate-100 dark:border-slate-800 rounded-2xl text-slate-400 dark:text-slate-500 text-xs font-bold">
                    Nenhum webhook recebido recentemente. Utilize o simulador acima para gerar os primeiros eventos!
                  </div>
                ) : (
                  logs.map((log) => (
                    <WebhookLogItem key={log.id} log={log} darkMode={darkMode} />
                  ))
                )}
              </div>
            </div>
          </div>

          {/* GLOBAL TEST DATA CLEANUP CARD */}
          <div className="bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-black text-rose-800 dark:text-rose-300 uppercase tracking-tight flex items-center gap-2">
                  <Trash2 size={16} className="text-rose-600 dark:text-rose-400" />
                  Limpeza Global de Dados de Teste & Simulação
                </h4>
                <p className="text-xs text-rose-700/80 dark:text-rose-300/80 font-medium max-w-2xl">
                  Elimina de forma irreversível todos os registos gerados por simuladores (Ordens de Serviço, Clientes, Transações, Saúde Ocupacional, Compras Web, etc.) identificados com <code className="bg-rose-100 dark:bg-rose-900/50 px-1.5 py-0.5 rounded text-[10px] font-mono">isTestData: true</code> ou <code className="bg-rose-100 dark:bg-rose-900/50 px-1.5 py-0.5 rounded text-[10px] font-mono">isSimulated: true</code>.
                </p>
              </div>

              <button
                onClick={() => setPurgeConfirmOpen(true)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-black px-4 py-2.5 rounded-2xl text-[11px] uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all whitespace-nowrap"
              >
                <Trash2 size={14} /> Eliminar Todos os Dados de Teste
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL FOR GLOBAL PURGE */}
      {purgeConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-rose-100 dark:border-rose-900/50 space-y-5">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/50 rounded-2xl">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tight">
                  Confirmar Limpeza Global
                </h3>
                <p className="text-xs font-bold text-slate-400">Ação irreversível no sistema</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
              <p>
                Tem a certeza de que pretende eliminar <strong>TODOS os registos de teste e simulação</strong> de todas as coleções do sistema?
              </p>
              <ul className="list-disc list-inside space-y-1 font-semibold text-slate-500 dark:text-slate-400 pt-1">
                <li>OS simuladas de zonas de mercado</li>
                <li>Clientes simulados de teste</li>
                <li>Telemetria biométrica simulada</li>
                <li>Vendas e agendamentos simulados por webhooks</li>
              </ul>
            </div>

            <div className="flex gap-3 justify-end pt-2">
              <button
                onClick={() => setPurgeConfirmOpen(false)}
                disabled={purgingTestData}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>

              <button
                onClick={handleExecuteGlobalPurge}
                disabled={purgingTestData}
                className="px-5 py-2.5 rounded-2xl text-xs font-black text-white bg-rose-600 hover:bg-rose-700 flex items-center gap-2 shadow-lg shadow-rose-600/20 transition-all"
              >
                {purgingTestData ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>A eliminar...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Sim, Eliminar Tudo</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function WebhookLogItem({ log, darkMode }: { log: any; darkMode: boolean }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`rounded-xl border ${darkMode ? "bg-slate-900/50 border-slate-800/80" : "bg-slate-50/50 border-slate-100"} p-3 space-y-2`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${log.status === "success" ? "bg-emerald-500" : "bg-red-500"}`} />
          <span className="text-xs font-black text-slate-800 dark:text-slate-200 font-mono uppercase tracking-wider">
            {log.event}
          </span>
          <span className="text-[9px] font-bold text-slate-400">
            {new Date(log.timestamp).toLocaleTimeString()}
          </span>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-[9px] font-black text-indigo-500 uppercase hover:underline"
        >
          {expanded ? "Esconder Payload" : "Ver Payload JSON"}
        </button>
      </div>
      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
        {log.details || `Sincronização processada com estado: ${log.status}`}
      </p>
      {expanded && (
        <pre className="text-[9px] font-mono text-slate-400 dark:text-slate-300 overflow-x-auto bg-slate-950 p-2.5 rounded-lg">
          {JSON.stringify(log.payload, null, 2)}
        </pre>
      )}
    </div>
  );
}
